import {
  Controller,
  Get,
  Param,
  Query,
  Headers,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { RecommendationService } from './recommendation.service';

@Controller('recommendations')
export class RecommendationController implements OnModuleInit {
  private readonly logger = new Logger(RecommendationController.name);

  constructor(private readonly recommendationService: RecommendationService) {}

  onModuleInit() {
    this.logger.log('RecommendationController is ready');
  }

  /**
   * Get "For You" personalized feed
   * GET /recommendations/for-you
   */
  @Get('for-you')
  async getForYou(
    @Headers('x-user-id') userId: string,
    @Query('limit') limit?: string,
  ) {
    const feed = await this.recommendationService.getForYouFeed(
      userId || '',
      Number(limit) || 20,
    );
    return { success: true, data: feed };
  }

  /**
   * Get trending blogs
   * GET /recommendations/trending
   */
  @Get('trending')
  async getTrending(@Query('limit') limit?: string) {
    const trending = await this.recommendationService.getTrending({
      limit: Number(limit) || 20,
    });
    return { success: true, data: trending };
  }

  /**
   * Get popular blogs
   * GET /recommendations/popular
   */
  @Get('popular')
  async getPopular(@Query('limit') limit?: string) {
    const popular = await this.recommendationService.getPopular(
      Number(limit) || 20,
    );
    return { success: true, data: popular };
  }

  /**
   * Get high quality blogs
   * GET /recommendations/quality
   */
  @Get('quality')
  async getHighQuality(@Query('limit') limit?: string) {
    const quality = await this.recommendationService.getHighQuality(
      Number(limit) || 20,
    );
    return { success: true, data: quality };
  }

  /**
   * Get similar blogs
   * GET /recommendations/similar/:blogId
   */
  @Get('similar/:blogId')
  async getSimilar(
    @Param('blogId') blogId: string,
    @Query('limit') limit?: string,
  ) {
    const similar = await this.recommendationService.getSimilar(
      blogId,
      Number(limit) || 10,
    );
    return { success: true, data: similar };
  }

  /**
   * Get blogs from followed authors
   * GET /recommendations/following
   */
  @Get('following')
  async getFromFollowing(
    @Headers('x-user-id') userId: string,
    @Query('limit') limit?: string,
  ) {
    if (!userId) {
      return { success: true, data: [] };
    }
    const fromFollowing = await this.recommendationService.getFromFollowing(
      userId,
      Number(limit) || 20,
    );
    return { success: true, data: fromFollowing };
  }

  /**
   * Get cold start feed (for new/anonymous users)
   * GET /recommendations/discover
   */
  @Get('discover')
  async getDiscover(@Query('limit') limit?: string) {
    const discover = await this.recommendationService.getColdStartFeed(
      Number(limit) || 20,
    );
    return { success: true, data: discover };
  }
}
