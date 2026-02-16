import {
    Controller,
    Post,
    Get,
    Body,
    Param,
    Query,
    Headers,
    HttpCode,
    HttpStatus,
} from '@nestjs/common';
import { InteractionsService } from './interactions.service';
import { CreateInteractionDto, TrackReadDto, TrackViewDto } from './dto/create-interaction.dto';

@Controller('interactions')
export class InteractionsController {
    constructor(private readonly interactionsService: InteractionsService) { }

    /**
     * Track a generic interaction
     * POST /interactions
     */
    @Post()
    @HttpCode(HttpStatus.CREATED)
    async trackInteraction(
        @Body() createInteractionDto: CreateInteractionDto,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            return { success: false, message: 'User ID required for tracking' };
        }
        const interaction = await this.interactionsService.trackInteraction(userId, createInteractionDto);
        return { success: true, data: interaction };
    }

    /**
     * Track a view
     * POST /interactions/view
     */
    @Post('view')
    @HttpCode(HttpStatus.CREATED)
    async trackView(
        @Body() trackViewDto: TrackViewDto,
        @Headers('x-user-id') userId: string,
    ) {
        const interaction = await this.interactionsService.trackView(userId || null, trackViewDto);
        return { success: true, data: interaction };
    }

    /**
     * Track reading engagement
     * POST /interactions/read
     */
    @Post('read')
    @HttpCode(HttpStatus.CREATED)
    async trackRead(
        @Body() trackReadDto: TrackReadDto,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            return { success: false, message: 'User ID required for tracking reads' };
        }
        const interaction = await this.interactionsService.trackRead(userId, trackReadDto);
        return { success: true, data: interaction };
    }

    /**
     * Track share
     * POST /interactions/share/:blogId
     */
    @Post('share/:blogId')
    @HttpCode(HttpStatus.CREATED)
    async trackShare(
        @Param('blogId') blogId: string,
        @Headers('x-user-id') userId: string,
        @Query('platform') platform?: string,
    ) {
        if (!userId) {
            return { success: false, message: 'User ID required for tracking shares' };
        }
        const interaction = await this.interactionsService.trackShare(userId, blogId, platform);
        return { success: true, data: interaction };
    }

    /**
     * Get stats for a blog
     * GET /interactions/blog/:blogId/stats
     */
    @Get('blog/:blogId/stats')
    async getBlogStats(@Param('blogId') blogId: string) {
        const stats = await this.interactionsService.getBlogStats(blogId);
        return { success: true, data: stats };
    }

    /**
     * Get batch stats for multiple blogs
     * GET /interactions/batch/stats?blogIds=id1,id2,id3
     */
    @Get('batch/stats')
    async getBatchStats(@Query('blogIds') blogIdsStr: string) {
        if (!blogIdsStr) {
            return { success: true, data: {} };
        }
        const blogIds = blogIdsStr.split(',').filter(Boolean);
        const stats = await this.interactionsService.getBatchBlogStats(blogIds);
        return { success: true, data: stats };
    }

    /**
     * Get view count for a blog
     * GET /interactions/blog/:blogId/views
     */
    @Get('blog/:blogId/views')
    async getViewCount(@Param('blogId') blogId: string) {
        const count = await this.interactionsService.getViewCount(blogId);
        return { success: true, data: { count } };
    }

    /**
     * Get user's recent interactions
     * GET /interactions/user/:userId
     */
    @Get('user/:userId')
    async getUserInteractions(
        @Param('userId') userId: string,
        @Query('limit') limit?: string,
    ) {
        const interactions = await this.interactionsService.getUserInteractions(
            userId,
            Number(limit) || 50,
        );
        return { success: true, data: interactions };
    }

    /**
     * Get blogs user has interacted with
     * GET /interactions/user/:userId/blogs
     */
    @Get('user/:userId/blogs')
    async getUserInteractedBlogs(
        @Param('userId') userId: string,
        @Query('limit') limit?: string,
    ) {
        const blogIds = await this.interactionsService.getUserInteractedBlogs(
            userId,
            Number(limit) || 100,
        );
        return { success: true, data: blogIds };
    }
}
