import { Injectable, Inject, Logger } from '@nestjs/common';
import { Knex } from 'knex';
import { RecommendedBlog, TrendingQuery, PersonalizedFeedQuery } from './entities/recommendation.entity';

@Injectable()
export class RecommendationService {
    private readonly logger = new Logger(RecommendationService.name);

    constructor(
        @Inject('KNEX_CONNECTION') private readonly knex: Knex,
    ) { }

    /**
     * Get trending blogs
     */
    async getTrending(query: TrendingQuery): Promise<RecommendedBlog[]> {
        const { period, limit = 20 } = query;

        let orderBy: string;
        switch (period) {
            case '24h':
                orderBy = 'views_last_24h';
                break;
            case '7d':
                orderBy = 'views_last_7d';
                break;
            default:
                orderBy = 'trending_score';
        }

        const results = await this.knex('blog_engagement_stats')
            .select('blog_id', 'trending_score', 'engagement_score')
            .orderBy(orderBy, 'desc')
            .limit(limit);

        return results.map(r => ({
            blog_id: r.blog_id,
            score: Number(r.trending_score),
            reason: 'trending',
        }));
    }

    /**
     * Get popular blogs (by engagement score)
     */
    async getPopular(limit = 20): Promise<RecommendedBlog[]> {
        const results = await this.knex('blog_engagement_stats')
            .select('blog_id', 'engagement_score')
            .orderBy('engagement_score', 'desc')
            .limit(limit);

        return results.map(r => ({
            blog_id: r.blog_id,
            score: Number(r.engagement_score),
            reason: 'popular',
        }));
    }

    /**
     * Get high quality blogs
     */
    async getHighQuality(limit = 20): Promise<RecommendedBlog[]> {
        const results = await this.knex('blog_engagement_stats')
            .select('blog_id', 'quality_score', 'engagement_score')
            .where('total_views', '>', 10) // Minimum views threshold
            .orderBy('quality_score', 'desc')
            .limit(limit);

        return results.map(r => ({
            blog_id: r.blog_id,
            score: Number(r.quality_score),
            reason: 'high_quality',
        }));
    }

    /**
     * Get blogs from followed authors
     */
    async getFromFollowing(userId: string, limit = 20): Promise<RecommendedBlog[]> {
        // Get followed author IDs
        const following = await this.knex('follows')
            .where({ follower_id: userId })
            .select('following_id');

        if (!following.length) {
            return [];
        }

        const followingIds = following.map(f => f.following_id);

        // This would need to call content-service to get blogs by author
        // For now, return empty as we don't have direct access to blog authors
        // In production, use HTTP call or message queue
        this.logger.debug(`User ${userId} follows ${followingIds.length} authors`);

        return [];
    }

    /**
     * Get similar blogs based on user interaction history
     */
    async getSimilar(blogId: string, limit = 10): Promise<RecommendedBlog[]> {
        // Find users who interacted with this blog
        const users = await this.knex('user_interactions')
            .where({ blog_id: blogId })
            .select('user_id')
            .groupBy('user_id')
            .limit(100);

        if (!users.length) {
            return [];
        }

        const userIds = users.map(u => u.user_id);

        // Find other blogs these users interacted with (collaborative filtering)
        const results = await this.knex('user_interactions')
            .select('blog_id')
            .count('* as interaction_count')
            .whereIn('user_id', userIds)
            .whereNot('blog_id', blogId)
            .groupBy('blog_id')
            .orderBy('interaction_count', 'desc')
            .limit(limit);

        return results.map(r => ({
            blog_id: String(r.blog_id),
            score: Number(r.interaction_count),
            reason: 'similar',
        }));
    }

    /**
     * Get personalized feed for user  
     */
    async getPersonalizedFeed(userId: string, query: PersonalizedFeedQuery): Promise<RecommendedBlog[]> {
        const {
            limit = 20,
            offset = 0,
            include_following = true,
            include_trending = true,
            include_similar = true,
        } = query;

        const recommendations: RecommendedBlog[] = [];
        const seenBlogIds = new Set<string>();

        // Get user's recently interacted blogs (to find similar)
        const recentBlogs = await this.knex('user_interactions')
            .where({ user_id: userId })
            .select('blog_id')
            .orderBy('created_at', 'desc')
            .limit(5);

        // Exclude blogs user already interacted with
        const excludeBlogs = await this.knex('user_interactions')
            .where({ user_id: userId })
            .select('blog_id')
            .groupBy('blog_id');

        const excludeIds = new Set(excludeBlogs.map(b => b.blog_id));

        // 1. From following (40% of feed)
        if (include_following) {
            const fromFollowing = await this.getFromFollowing(userId, Math.ceil(limit * 0.4));
            for (const rec of fromFollowing) {
                if (!seenBlogIds.has(rec.blog_id) && !excludeIds.has(rec.blog_id)) {
                    recommendations.push({ ...rec, score: rec.score * 1.5 }); // Boost following
                    seenBlogIds.add(rec.blog_id);
                }
            }
        }

        // 2. Similar to what user read (30% of feed)
        if (include_similar && recentBlogs.length > 0) {
            for (const blog of recentBlogs.slice(0, 3)) {
                const similar = await this.getSimilar(blog.blog_id, Math.ceil(limit * 0.1));
                for (const rec of similar) {
                    if (!seenBlogIds.has(rec.blog_id) && !excludeIds.has(rec.blog_id)) {
                        recommendations.push(rec);
                        seenBlogIds.add(rec.blog_id);
                    }
                }
            }
        }

        // 3. Trending (30% of feed)
        if (include_trending) {
            const trending = await this.getTrending({ period: '7d', limit: Math.ceil(limit * 0.3) });
            for (const rec of trending) {
                if (!seenBlogIds.has(rec.blog_id) && !excludeIds.has(rec.blog_id)) {
                    recommendations.push(rec);
                    seenBlogIds.add(rec.blog_id);
                }
            }
        }

        // 4. Fill with popular if needed
        if (recommendations.length < limit) {
            const popular = await this.getPopular(limit - recommendations.length + 10);
            for (const rec of popular) {
                if (!seenBlogIds.has(rec.blog_id) && !excludeIds.has(rec.blog_id)) {
                    recommendations.push({ ...rec, score: rec.score * 0.8 }); // Slightly lower score
                    seenBlogIds.add(rec.blog_id);
                }
                if (recommendations.length >= limit) break;
            }
        }

        // Sort by score and paginate
        recommendations.sort((a, b) => b.score - a.score);
        return recommendations.slice(offset, offset + limit);
    }

    /**
     * Get cold start recommendations (for new users)
     */
    async getColdStartFeed(limit = 20): Promise<RecommendedBlog[]> {
        // Mix of trending, popular, and high quality
        const [trending, popular, quality] = await Promise.all([
            this.getTrending({ period: '7d', limit: Math.ceil(limit * 0.4) }),
            this.getPopular(Math.ceil(limit * 0.3)),
            this.getHighQuality(Math.ceil(limit * 0.3)),
        ]);

        const seenIds = new Set<string>();
        const result: RecommendedBlog[] = [];

        // Interleave results
        const all = [...trending, ...popular, ...quality];
        for (const rec of all) {
            if (!seenIds.has(rec.blog_id)) {
                result.push(rec);
                seenIds.add(rec.blog_id);
            }
            if (result.length >= limit) break;
        }

        return result;
    }

    /**
     * Get "For You" feed (main entry point)
     */
    async getForYouFeed(userId: string | null, limit = 20, offset = 0): Promise<RecommendedBlog[]> {
        if (!userId) {
            // Cold start for anonymous users
            return this.getColdStartFeed(limit);
        }

        // Check if user has enough interaction history
        const interactionCount = await this.knex('user_interactions')
            .where({ user_id: userId })
            .count('id as count')
            .first();

        const count = Number(interactionCount?.count || 0);

        if (count < 5) {
            // Not enough data, use cold start with some personalization
            return this.getColdStartFeed(limit);
        }

        // Full personalized feed
        return this.getPersonalizedFeed(userId, { limit, offset });
    }
}
