import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AggregationRepository } from './aggregation.repository';
import { LikesRepository } from '../likes/likes.repository';
import { CommentsRepository } from '../comments/comments.repository';
import { BookmarksRepository } from '../bookmarks/bookmarks.repository';
import { InteractionsRepository } from '../interactions/interactions.repository';
import { UserPreferencesRepository } from '../recommendation/user-preferences.repository';
import { BlogEngagementStats } from './entities/aggregation.entity';
import { Prisma } from '@prisma/client';

interface EngagementMetrics {
  views: number;
  likes: number;
  comments: number;
  shares: number;
  bookmarks: number;
  readTimeMinutes: number;
  avgScrollDepth: number;
}

interface TrendingMetrics {
  viewsLast24h: number;
  viewsLast7d: number;
  likesLast24h: number;
  likesLast7d: number;
}

export interface QualityMetrics {
  avgScrollDepth: number;
  avgReadTimeMinutes: number;
  commentsPerView: number;
  bookmarksPerView: number;
}

export interface BlogStats extends BlogEngagementStats {
  engagement_score: number;
  trending_score: number;
  quality_score: number;
}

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
    private readonly aggregationRepository: AggregationRepository,
    private readonly likesRepository: LikesRepository,
    private readonly commentsRepository: CommentsRepository,
    private readonly bookmarksRepository: BookmarksRepository,
    private readonly interactionsRepository: InteractionsRepository,
    @Inject(forwardRef(() => UserPreferencesRepository))
    private readonly userPreferencesRepository: UserPreferencesRepository,
  ) {}

  /**
   * Cron job: Update blog engagement stats every 5 minutes
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async updateBlogEngagementStats(): Promise<void> {
    this.logger.log('Starting blog engagement stats update...');
    const startTime = Date.now();

    try {
      const blogIds = await this.interactionsRepository.getUniqueBlogIds();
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
      const userIds = await this.interactionsRepository.getRecentActiveUserIds(
        30 * 24 * 3600,
      ); // 30 days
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
   * Compute and save engagement stats for a single blog
   */
  async computeAndSaveBlogStats(blogId: string): Promise<BlogEngagementStats> {
    const now = new Date();

    const [
      totalLikes,
      totalComments,
      totalBookmarks,
      totalViews,
      totalShares,
      uniqueReaders,
      totalReadTime,
      avgScrollDepth,
      likesLast24h,
      likesLast7d,
      viewsLast24h,
      viewsLast7d,
    ] = await Promise.all([
      this.likesRepository.countByBlogId(blogId),
      this.commentsRepository.countByBlogId(blogId),
      this.bookmarksRepository.countByBlogId(blogId),
      this.interactionsRepository.countByBlogIdAndType(blogId, 'view'),
      this.interactionsRepository.countByBlogIdAndType(blogId, 'share'),
      this.interactionsRepository.countUniqueReadersByBlogId(blogId),
      this.interactionsRepository.sumReadTimeByBlogId(blogId),
      this.interactionsRepository.avgScrollDepthByBlogId(blogId),
      this.interactionsRepository.countRecentByBlogIdAndType(
        blogId,
        'like',
        86400,
      ),
      this.interactionsRepository.countRecentByBlogIdAndType(
        blogId,
        'like',
        86400 * 7,
      ),
      this.interactionsRepository.countRecentByBlogIdAndType(
        blogId,
        'view',
        86400,
      ),
      this.interactionsRepository.countRecentByBlogIdAndType(
        blogId,
        'view',
        86400 * 7,
      ),
    ]);

    const engagementScore = this.calculateEngagementScore({
      views: totalViews,
      likes: totalLikes,
      comments: totalComments,
      shares: totalShares,
      bookmarks: totalBookmarks,
      readTimeMinutes: Number(totalReadTime) / 60,
      avgScrollDepth: Number(avgScrollDepth),
    });

    const trendingScore = this.calculateTrendingScore({
      viewsLast24h,
      viewsLast7d,
      likesLast24h,
      likesLast7d,
    });

    const qualityScore = this.calculateQualityScore({
      avgScrollDepth: Number(avgScrollDepth),
      avgReadTimeMinutes:
        uniqueReaders > 0 ? Number(totalReadTime) / 60 / uniqueReaders : 0,
      commentsPerView: totalViews > 0 ? totalComments / totalViews : 0,
      bookmarksPerView: totalViews > 0 ? totalBookmarks / totalViews : 0,
    });

    const stats = await this.aggregationRepository.upsertStats(blogId, {
      total_views: totalViews,
      total_likes: totalLikes,
      total_comments: totalComments,
      total_shares: totalShares,
      total_bookmarks: totalBookmarks,
      total_read_time_seconds: BigInt(Math.round(Number(totalReadTime))),
      avg_scroll_depth: new Prisma.Decimal(Number(avgScrollDepth)),
      unique_readers: uniqueReaders,
      engagement_score: new Prisma.Decimal(engagementScore),
      trending_score: new Prisma.Decimal(trendingScore),
      quality_score: new Prisma.Decimal(qualityScore),
      views_last_24h: viewsLast24h,
      views_last_7d: viewsLast7d,
      likes_last_24h: likesLast24h,
      likes_last_7d: likesLast7d,
      last_updated: now,
    });

    return stats as unknown as BlogEngagementStats;
  }

  /**
   * Compute and save preferences for a single user
   */
  async computeAndSaveUserPreferences(userId: string) {
    const [likesCount, commentsCount, bookmarksCount, interactions] =
      await Promise.all([
        this.likesRepository.countByUserId(userId),
        this.commentsRepository.countByUserId(userId),
        this.bookmarksRepository.countByUserId(userId),
        this.interactionsRepository.findByUserId(userId, 100),
      ]);

    const totalReads = interactions.filter(
      (i) => String(i.interaction_type) === 'read',
    ).length;
    const totalDuration = interactions.reduce(
      (acc, i) => acc + (Number(i.duration_seconds) || 0),
      0,
    );
    const avgReadTime = totalReads > 0 ? totalDuration / totalReads : 0;
    const avgScroll =
      interactions.length > 0
        ? interactions.reduce(
            (acc, i) => acc + (Number(i.scroll_depth) || 0),
            0,
          ) / interactions.length
        : 0;

    let preferredLength: 'short' | 'medium' | 'long' = 'medium';
    if (avgReadTime < 120) preferredLength = 'short';
    else if (avgReadTime > 300) preferredLength = 'long';

    const categoryWeights: Record<string, number> = {};
    for (const inter of interactions) {
      let category = 'general';
      const metadata = (inter.metadata as Record<string, unknown>) || {};
      if (metadata && typeof metadata.category === 'string') {
        category = metadata.category;
      }
      categoryWeights[category] = (categoryWeights[category] || 0) + 1;
    }

    return this.userPreferencesRepository.upsert(userId, {
      tag_weights: categoryWeights,
      avg_read_time_seconds: Math.round(avgReadTime),
      avg_scroll_depth: new Prisma.Decimal(avgScroll),
      total_blogs_read: totalReads,
      total_likes_given: likesCount,
      total_comments_made: commentsCount,
      total_bookmarks: bookmarksCount,
      preferred_content_length: preferredLength,
      last_active: new Date(),
      updated_at: new Date(),
    });
  }

  private calculateEngagementScore(metrics: EngagementMetrics): number {
    const {
      views,
      likes,
      comments,
      shares,
      bookmarks,
      readTimeMinutes,
      avgScrollDepth,
    } = metrics;
    const w = this.WEIGHTS;
    let score =
      views * w.view +
      likes * w.like +
      comments * w.comment +
      shares * w.share +
      bookmarks * w.bookmark;
    score += readTimeMinutes * w.read_time_per_minute;
    score += (avgScrollDepth / 100) * w.scroll_depth_bonus * views;
    return Math.round(score * 100) / 100;
  }

  private calculateTrendingScore(metrics: TrendingMetrics): number {
    const { viewsLast24h, viewsLast7d, likesLast24h, likesLast7d } = metrics;
    const score =
      viewsLast24h * 10 + viewsLast7d * 2 + likesLast24h * 30 + likesLast7d * 5;
    return Math.round(score * 100) / 100;
  }

  private calculateQualityScore(metrics: QualityMetrics): number {
    const {
      avgScrollDepth,
      avgReadTimeMinutes,
      commentsPerView,
      bookmarksPerView,
    } = metrics;
    const scrollScore = (avgScrollDepth / 100) * 30;
    const readTimeScore = Math.min(avgReadTimeMinutes / 5, 1) * 30;
    const commentScore = Math.min(commentsPerView * 100, 20);
    const bookmarkScore = Math.min(bookmarksPerView * 100, 20);
    return (
      Math.round(
        (scrollScore + readTimeScore + commentScore + bookmarkScore) * 100,
      ) / 100
    );
  }

  async getTrendingBlogs(limit = 10): Promise<BlogStats[]> {
    const blogs = await this.aggregationRepository.findTopTrending(limit);
    return blogs.map((b) => this.mapToStats(b));
  }

  async getBlogStats(blogId: string): Promise<BlogStats | null> {
    const stats = await this.aggregationRepository.findStats(blogId);
    return stats ? this.mapToStats(stats) : null;
  }

  private mapToStats(data: unknown): BlogStats {
    const d = data as Record<string, unknown>;
    return {
      blog_id: typeof d['blog_id'] === 'string' ? d['blog_id'] : '',
      total_views: Number(d['total_views'] ?? 0),
      total_likes: Number(d['total_likes'] ?? 0),
      total_comments: Number(d['total_comments'] ?? 0),
      total_shares: Number(d['total_shares'] ?? 0),
      total_bookmarks: Number(d['total_bookmarks'] ?? 0),
      total_read_time_seconds: Number(d['total_read_time_seconds'] ?? 0),
      avg_scroll_depth: Number(d['avg_scroll_depth'] ?? 0),
      unique_readers: Number(d['unique_readers'] ?? 0),
      engagement_score: Number(d['engagement_score'] ?? 0),
      trending_score: Number(d['trending_score'] ?? 0),
      quality_score: Number(d['quality_score'] ?? 0),
      views_last_24h: Number(d['views_last_24h'] ?? 0),
      views_last_7d: Number(d['views_last_7d'] ?? 0),
      likes_last_24h: Number(d['likes_last_24h'] ?? 0),
      likes_last_7d: Number(d['likes_last_7d'] ?? 0),
      last_updated:
        d['last_updated'] instanceof Date
          ? d['last_updated'].toISOString()
          : new Date().toISOString(),
      created_at:
        d['created_at'] instanceof Date
          ? d['created_at'].toISOString()
          : new Date().toISOString(),
    };
  }

  async refreshBlogStats(blogId: string) {
    return this.computeAndSaveBlogStats(blogId);
  }

  async refreshUserPreferences(userId: string) {
    return this.computeAndSaveUserPreferences(userId);
  }

  async getUserPreferences(userId: string) {
    return this.userPreferencesRepository.findByUserId(userId);
  }
}
