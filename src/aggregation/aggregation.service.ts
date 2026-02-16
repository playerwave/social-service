import { Injectable, Inject, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Knex } from 'knex';
import { BlogEngagementStats, UserPreferences } from './entities/aggregation.entity';

@Injectable()
export class AggregationService {
    private readonly logger = new Logger(AggregationService.name);

    // Weights for engagement score calculation
    private readonly WEIGHTS = {
        view: 1,
        like: 3,
        comment: 5,
        share: 8,
        bookmark: 4,
        read_time_per_minute: 0.5,
        scroll_depth_bonus: 2,
    };

    constructor(
        @Inject('KNEX_CONNECTION') private readonly knex: Knex,
    ) { }

    /**
     * Cron job: Update blog engagement stats every 5 minutes
     */
    @Cron(CronExpression.EVERY_5_MINUTES)
    async updateBlogEngagementStats(): Promise<void> {
        this.logger.log('Starting blog engagement stats update...');
        const startTime = Date.now();

        try {
            // Get all unique blog IDs from interactions
            const blogIds = await this.getAllBlogIds();
            this.logger.log(`Found ${blogIds.length} blogs to process`);

            let processed = 0;
            for (const blogId of blogIds) {
                await this.computeAndSaveBlogStats(blogId);
                processed++;
            }

            const duration = Date.now() - startTime;
            this.logger.log(`Updated ${processed} blog stats in ${duration}ms`);
        } catch (error) {
            this.logger.error('Failed to update blog stats', error);
        }
    }

    /**
     * Cron job: Update user preferences every 10 minutes
     */
    @Cron(CronExpression.EVERY_10_MINUTES)
    async updateUserPreferences(): Promise<void> {
        this.logger.log('Starting user preferences update...');
        const startTime = Date.now();

        try {
            const userIds = await this.getActiveUserIds();
            this.logger.log(`Found ${userIds.length} active users to process`);

            let processed = 0;
            for (const userId of userIds) {
                await this.computeAndSaveUserPreferences(userId);
                processed++;
            }

            const duration = Date.now() - startTime;
            this.logger.log(`Updated ${processed} user preferences in ${duration}ms`);
        } catch (error) {
            this.logger.error('Failed to update user preferences', error);
        }
    }

    /**
     * Get all unique blog IDs from all social tables
     */
    private async getAllBlogIds(): Promise<string[]> {
        const results = await this.knex.raw(`
      SELECT DISTINCT blog_id FROM (
        SELECT blog_id FROM likes
        UNION
        SELECT blog_id FROM comments
        UNION
        SELECT blog_id FROM user_interactions
        UNION
        SELECT blog_id FROM bookmarks
      ) combined
    `);
        return results.rows.map((r: { blog_id: string }) => r.blog_id);
    }

    /**
     * Get active user IDs (active in last 30 days)
     */
    private async getActiveUserIds(): Promise<string[]> {
        const results = await this.knex.raw(`
      SELECT DISTINCT user_id FROM (
        SELECT user_id FROM likes WHERE created_at > NOW() - INTERVAL '30 days'
        UNION
        SELECT user_id FROM comments WHERE created_at > NOW() - INTERVAL '30 days'
        UNION
        SELECT user_id FROM user_interactions WHERE created_at > NOW() - INTERVAL '30 days'
        UNION
        SELECT user_id FROM bookmarks WHERE created_at > NOW() - INTERVAL '30 days'
      ) combined
    `);
        return results.rows.map((r: { user_id: string }) => r.user_id);
    }

    /**
     * Compute and save engagement stats for a single blog
     */
    async computeAndSaveBlogStats(blogId: string): Promise<BlogEngagementStats> {
        const now = new Date();
        const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

        // Fetch all metrics in parallel
        const [
            likesResult,
            commentsResult,
            bookmarksResult,
            interactionStats,
            likesLast24h,
            likesLast7d,
            viewsLast24h,
            viewsLast7d,
        ] = await Promise.all([
            this.knex('likes').where({ blog_id: blogId }).count('id as count').first(),
            this.knex('comments').where({ blog_id: blogId }).count('id as count').first(),
            this.knex('bookmarks').where({ blog_id: blogId }).count('id as count').first(),
            this.knex('user_interactions')
                .where({ blog_id: blogId })
                .select(
                    this.knex.raw("COUNT(*) FILTER (WHERE interaction_type = 'view') as views"),
                    this.knex.raw("COUNT(*) FILTER (WHERE interaction_type = 'share') as shares"),
                    this.knex.raw("COUNT(DISTINCT user_id) FILTER (WHERE interaction_type = 'read') as unique_readers"),
                    this.knex.raw("COALESCE(SUM(duration_seconds), 0) as total_read_time"),
                    this.knex.raw("COALESCE(AVG(scroll_depth), 0) as avg_scroll"),
                )
                .first(),
            this.knex('likes').where({ blog_id: blogId }).where('created_at', '>', oneDayAgo).count('id as count').first(),
            this.knex('likes').where({ blog_id: blogId }).where('created_at', '>', sevenDaysAgo).count('id as count').first(),
            this.knex('user_interactions').where({ blog_id: blogId, interaction_type: 'view' }).where('created_at', '>', oneDayAgo).count('id as count').first(),
            this.knex('user_interactions').where({ blog_id: blogId, interaction_type: 'view' }).where('created_at', '>', sevenDaysAgo).count('id as count').first(),
        ]);

        const totalViews = Number(interactionStats?.views || 0);
        const totalLikes = Number(likesResult?.count || 0);
        const totalComments = Number(commentsResult?.count || 0);
        const totalShares = Number(interactionStats?.shares || 0);
        const totalBookmarks = Number(bookmarksResult?.count || 0);
        const totalReadTime = Number(interactionStats?.total_read_time || 0);
        const avgScrollDepth = Number(interactionStats?.avg_scroll || 0);
        const uniqueReaders = Number(interactionStats?.unique_readers || 0);

        // Calculate engagement score
        const engagementScore = this.calculateEngagementScore({
            views: totalViews,
            likes: totalLikes,
            comments: totalComments,
            shares: totalShares,
            bookmarks: totalBookmarks,
            readTimeMinutes: totalReadTime / 60,
            avgScrollDepth,
        });

        // Calculate trending score (recency-weighted)
        const trendingScore = this.calculateTrendingScore({
            viewsLast24h: Number(viewsLast24h?.count || 0),
            viewsLast7d: Number(viewsLast7d?.count || 0),
            likesLast24h: Number(likesLast24h?.count || 0),
            likesLast7d: Number(likesLast7d?.count || 0),
        });

        // Calculate quality score (based on engagement depth)
        const qualityScore = this.calculateQualityScore({
            avgScrollDepth,
            avgReadTimeMinutes: uniqueReaders > 0 ? totalReadTime / 60 / uniqueReaders : 0,
            commentsPerView: totalViews > 0 ? totalComments / totalViews : 0,
            bookmarksPerView: totalViews > 0 ? totalBookmarks / totalViews : 0,
        });

        const stats: Partial<BlogEngagementStats> = {
            blog_id: blogId,
            total_views: totalViews,
            total_likes: totalLikes,
            total_comments: totalComments,
            total_shares: totalShares,
            total_bookmarks: totalBookmarks,
            total_read_time_seconds: totalReadTime,
            avg_scroll_depth: avgScrollDepth,
            unique_readers: uniqueReaders,
            engagement_score: engagementScore,
            trending_score: trendingScore,
            quality_score: qualityScore,
            views_last_24h: Number(viewsLast24h?.count || 0),
            views_last_7d: Number(viewsLast7d?.count || 0),
            likes_last_24h: Number(likesLast24h?.count || 0),
            likes_last_7d: Number(likesLast7d?.count || 0),
            last_updated: now.toISOString(),
        };

        // Upsert stats
        await this.knex('blog_engagement_stats')
            .insert(stats)
            .onConflict('blog_id')
            .merge();

        return stats as BlogEngagementStats;
    }

    /**
     * Compute and save preferences for a single user
     */
    async computeAndSaveUserPreferences(userId: string): Promise<UserPreferences> {
        const now = new Date();

        // Fetch user activity stats
        const [
            likesCount,
            commentsCount,
            bookmarksCount,
            readStats,
        ] = await Promise.all([
            this.knex('likes').where({ user_id: userId }).count('id as count').first(),
            this.knex('comments').where({ user_id: userId }).count('id as count').first(),
            this.knex('bookmarks').where({ user_id: userId }).count('id as count').first(),
            this.knex('user_interactions')
                .where({ user_id: userId, interaction_type: 'read' })
                .select(
                    this.knex.raw('COUNT(*) as total_reads'),
                    this.knex.raw('COALESCE(AVG(duration_seconds), 0) as avg_read_time'),
                    this.knex.raw('COALESCE(AVG(scroll_depth), 0) as avg_scroll'),
                )
                .first(),
        ]);

        // Get most recent activity
        const lastActivity = await this.knex('user_interactions')
            .where({ user_id: userId })
            .orderBy('created_at', 'desc')
            .first();

        // Determine preferred content length based on avg read time
        const avgReadTime = Number(readStats?.avg_read_time || 0);
        let preferredLength: 'short' | 'medium' | 'long' = 'medium';
        if (avgReadTime < 120) preferredLength = 'short';
        else if (avgReadTime > 300) preferredLength = 'long';

        const prefs: Partial<UserPreferences> = {
            user_id: userId,
            tag_weights: {}, // TODO: Compute from blog tags user interacted with
            author_weights: {}, // TODO: Compute from authors user follows/likes
            avg_read_time_seconds: Math.round(avgReadTime),
            avg_scroll_depth: Number(readStats?.avg_scroll || 0),
            total_blogs_read: Number(readStats?.total_reads || 0),
            total_likes_given: Number(likesCount?.count || 0),
            total_comments_made: Number(commentsCount?.count || 0),
            total_bookmarks: Number(bookmarksCount?.count || 0),
            preferred_content_length: preferredLength,
            last_active: lastActivity?.created_at || now.toISOString(),
            active_hours: {}, // TODO: Compute from interaction timestamps
        };

        // Upsert preferences
        await this.knex('user_preferences')
            .insert({
                ...prefs,
                tag_weights: JSON.stringify(prefs.tag_weights),
                author_weights: JSON.stringify(prefs.author_weights),
                active_hours: JSON.stringify(prefs.active_hours),
                updated_at: now.toISOString(),
            })
            .onConflict('user_id')
            .merge();

        return prefs as UserPreferences;
    }

    /**
     * Calculate engagement score
     */
    private calculateEngagementScore(metrics: {
        views: number;
        likes: number;
        comments: number;
        shares: number;
        bookmarks: number;
        readTimeMinutes: number;
        avgScrollDepth: number;
    }): number {
        const { views, likes, comments, shares, bookmarks, readTimeMinutes, avgScrollDepth } = metrics;
        const w = this.WEIGHTS;

        let score = 0;
        score += views * w.view;
        score += likes * w.like;
        score += comments * w.comment;
        score += shares * w.share;
        score += bookmarks * w.bookmark;
        score += readTimeMinutes * w.read_time_per_minute;
        score += (avgScrollDepth / 100) * w.scroll_depth_bonus * views;

        return Math.round(score * 100) / 100;
    }

    /**
     * Calculate trending score (recency-weighted)
     */
    private calculateTrendingScore(metrics: {
        viewsLast24h: number;
        viewsLast7d: number;
        likesLast24h: number;
        likesLast7d: number;
    }): number {
        const { viewsLast24h, viewsLast7d, likesLast24h, likesLast7d } = metrics;

        // Recent activity weighted more
        const score = (
            viewsLast24h * 10 +
            viewsLast7d * 2 +
            likesLast24h * 30 +
            likesLast7d * 5
        );

        return Math.round(score * 100) / 100;
    }

    /**
     * Calculate quality score (engagement depth)
     */
    private calculateQualityScore(metrics: {
        avgScrollDepth: number;
        avgReadTimeMinutes: number;
        commentsPerView: number;
        bookmarksPerView: number;
    }): number {
        const { avgScrollDepth, avgReadTimeMinutes, commentsPerView, bookmarksPerView } = metrics;

        // Quality indicators
        const scrollScore = avgScrollDepth / 100 * 30; // Max 30 points
        const readTimeScore = Math.min(avgReadTimeMinutes / 5, 1) * 30; // Max 30 points (5 min = full score)
        const commentScore = Math.min(commentsPerView * 100, 20); // Max 20 points
        const bookmarkScore = Math.min(bookmarksPerView * 100, 20); // Max 20 points

        return Math.round((scrollScore + readTimeScore + commentScore + bookmarkScore) * 100) / 100;
    }

    /**
     * Get blog stats (for API)
     */
    async getBlogStats(blogId: string): Promise<BlogEngagementStats | null> {
        return await this.knex('blog_engagement_stats')
            .where({ blog_id: blogId })
            .first();
    }

    /**
     * Get user preferences (for API)
     */
    async getUserPreferences(userId: string): Promise<UserPreferences | null> {
        const row = await this.knex('user_preferences')
            .where({ user_id: userId })
            .first();

        if (!row) return null;

        return {
            ...row,
            tag_weights: typeof row.tag_weights === 'string' ? JSON.parse(row.tag_weights) : row.tag_weights,
            author_weights: typeof row.author_weights === 'string' ? JSON.parse(row.author_weights) : row.author_weights,
            active_hours: typeof row.active_hours === 'string' ? JSON.parse(row.active_hours) : row.active_hours,
        };
    }

    /**
     * Manually trigger stats update for a blog
     */
    async refreshBlogStats(blogId: string): Promise<BlogEngagementStats> {
        return await this.computeAndSaveBlogStats(blogId);
    }

    /**
     * Manually trigger preferences update for a user
     */
    async refreshUserPreferences(userId: string): Promise<UserPreferences> {
        return await this.computeAndSaveUserPreferences(userId);
    }
}
