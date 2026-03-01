import {
  Controller,
  Get,
  Post,
  Param,
  HttpCode,
  HttpStatus,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { AggregationService } from './aggregation.service';

@Controller('aggregation')
export class AggregationController implements OnModuleInit {
  private readonly logger = new Logger(AggregationController.name);

  constructor(private readonly aggregationService: AggregationService) {}

  onModuleInit() {
    this.logger.log('AggregationController is ready');
  }

  /**
   * Get blog engagement stats
   * GET /aggregation/blog/:blogId/stats
   */
  @Get('blog/:blogId/stats')
  async getBlogStats(@Param('blogId') blogId: string) {
    const stats = await this.aggregationService.getBlogStats(blogId);
    return { success: true, data: stats };
  }

  /**
   * Get user preferences
   * GET /aggregation/user/:userId/preferences
   */
  @Get('user/:userId/preferences')
  async getUserPreferences(@Param('userId') userId: string) {
    const prefs = await this.aggregationService.getUserPreferences(userId);
    return { success: true, data: prefs };
  }

  /**
   * Manually refresh blog stats
   * POST /aggregation/blog/:blogId/refresh
   */
  @Post('blog/:blogId/refresh')
  @HttpCode(HttpStatus.OK)
  async refreshBlogStats(@Param('blogId') blogId: string) {
    const stats = await this.aggregationService.refreshBlogStats(blogId);
    return { success: true, data: stats };
  }

  /**
   * Manually refresh user preferences
   * POST /aggregation/user/:userId/refresh
   */
  @Post('user/:userId/refresh')
  @HttpCode(HttpStatus.OK)
  async refreshUserPreferences(@Param('userId') userId: string) {
    const prefs = await this.aggregationService.refreshUserPreferences(userId);
    return { success: true, data: prefs };
  }

  /**
   * Trigger full stats update (admin)
   * POST /aggregation/refresh-all
   */
  @Post('refresh-all')
  @HttpCode(HttpStatus.OK)
  async refreshAll() {
    await Promise.all([
      this.aggregationService.updateBlogEngagementStats(),
      this.aggregationService.updateUserPreferences(),
    ]);
    return { success: true, message: 'All stats refreshed' };
  }
}
