import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { UserPreferencesRepository } from './user-preferences.repository';
import {
  AggregationService,
  BlogStats,
} from '../aggregation/aggregation.service';

export interface RecommendedBlog extends BlogStats {
  recommendation_score: number;
}

@Injectable()
export class RecommendationService {
  private readonly logger = new Logger(RecommendationService.name);

  constructor(
    private readonly userPreferencesRepository: UserPreferencesRepository,
    @Inject(forwardRef(() => AggregationService))
    private readonly aggregationService: AggregationService,
  ) {}

  /**
   * Get personalized blog recommendations for a user
   */
  async getRecommendations(
    userId: string,
    limit = 10,
  ): Promise<RecommendedBlog[]> {
    this.logger.log(`Fetching recommendations for user ${userId}`);

    // Fetch user preferences
    const preferences =
      await this.userPreferencesRepository.findByUserId(userId);

    if (!preferences) {
      this.logger.log(
        `No preferences found for user ${userId}, returning trending blogs`,
      );
      const trending = await this.aggregationService.getTrendingBlogs(limit);
      return trending.map((blog) => ({
        ...blog,
        recommendation_score: Number(blog.trending_score) || 0,
      }));
    }

    // In a real system, we'd use preferences to filter and rank blogs
    // For now, we'll combine trending with some basic preference boost
    const trending = await this.aggregationService.getTrendingBlogs(limit * 2);

    const ranked: RecommendedBlog[] = trending.map((blog) => {
      const score = Number(blog.trending_score) || 0;

      // Basic personalization placeholder
      return {
        ...blog,
        recommendation_score: score,
      };
    });

    return ranked
      .sort(
        (a, b) => (b.recommendation_score || 0) - (a.recommendation_score || 0),
      )
      .slice(0, limit);
  }

  /**
   * Get various categorized feeds
   */
  async getForYouFeed(userId: string, limit = 10) {
    return this.getRecommendations(userId, limit);
  }

  async getTrending(options: { limit?: number } = {}) {
    return this.aggregationService.getTrendingBlogs(options.limit || 10);
  }

  async getPopular(limit = 10) {
    return this.aggregationService.getTrendingBlogs(limit);
  }

  async getHighQuality(limit = 10): Promise<BlogStats[]> {
    // Logic for high quality based on quality_score
    const trending = await this.aggregationService.getTrendingBlogs(limit * 5);
    return trending
      .sort(
        (a, b) =>
          (Number(b.quality_score) || 0) - (Number(a.quality_score) || 0),
      )
      .slice(0, limit);
  }

  async getSimilar(blogId: string, limit = 10) {
    // Placeholder for similarity logic, using trending for now
    return this.aggregationService.getTrendingBlogs(limit);
  }

  async getFromFollowing(userId: string, limit = 10) {
    // Placeholder for following feed, using trending for now
    return this.aggregationService.getTrendingBlogs(limit);
  }

  async getColdStartFeed(limit = 10) {
    return this.aggregationService.getTrendingBlogs(limit);
  }

  /**
   * Get user preferences profile
   */
  async getUserPreferences(userId: string) {
    return this.userPreferencesRepository.findByUserId(userId);
  }
}
