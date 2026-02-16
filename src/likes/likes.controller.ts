import {
    Controller,
    Post,
    Delete,
    Get,
    Body,
    Param,
    Query,
    Headers,
    HttpCode,
    HttpStatus,
    BadRequestException,
} from '@nestjs/common';
import { LikesService } from './likes.service';
import { CreateLikeDto, ToggleLikeDto } from './dto/create-like.dto';

@Controller('likes')
export class LikesController {
    constructor(private readonly likesService: LikesService) { }

    /**
     * Like a blog
     * POST /likes
     */
    @Post()
    @HttpCode(HttpStatus.CREATED)
    async likeBlog(
        @Body() createLikeDto: CreateLikeDto,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            throw new BadRequestException('User ID is required in x-user-id header');
        }
        const like = await this.likesService.likeBlog(userId, createLikeDto.blog_id);
        return { success: true, data: like };
    }

    /**
     * Toggle like status
     * POST /likes/toggle
     */
    @Post('toggle')
    @HttpCode(HttpStatus.OK)
    async toggleLike(
        @Body() toggleLikeDto: ToggleLikeDto,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            throw new BadRequestException('User ID is required in x-user-id header');
        }
        const result = await this.likesService.toggleLike(userId, toggleLikeDto.blog_id);
        return { success: true, data: result };
    }

    /**
     * Unlike a blog
     * DELETE /likes/:blogId
     */
    @Delete(':blogId')
    @HttpCode(HttpStatus.OK)
    async unlikeBlog(
        @Param('blogId') blogId: string,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            throw new BadRequestException('User ID is required in x-user-id header');
        }
        const result = await this.likesService.unlikeBlog(userId, blogId);
        return { success: true, data: result };
    }

    /**
     * Get like count for a blog
     * GET /likes/blog/:blogId/count
     */
    @Get('blog/:blogId/count')
    async getLikeCount(@Param('blogId') blogId: string) {
        const count = await this.likesService.getLikeCount(blogId);
        return { success: true, data: { count } };
    }

    /**
     * Check if user has liked a blog
     * GET /likes/blog/:blogId/check
     */
    @Get('blog/:blogId/check')
    async checkUserLiked(
        @Param('blogId') blogId: string,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            return { success: true, data: { liked: false } };
        }
        const liked = await this.likesService.hasUserLiked(userId, blogId);
        return { success: true, data: { liked } };
    }

    /**
     * Get all blogs liked by a user
     * GET /likes/user/:userId
     */
    @Get('user/:userId')
    async getUserLikedBlogs(
        @Param('userId') userId: string,
        @Query('limit') limit?: string,
        @Query('offset') offset?: string,
    ) {
        const result = await this.likesService.getUserLikedBlogs(
            userId,
            Number(limit) || 20,
            Number(offset) || 0,
        );
        return { success: true, data: result };
    }

    /**
     * Get users who liked a blog
     * GET /likes/blog/:blogId/users
     */
    @Get('blog/:blogId/users')
    async getBlogLikers(
        @Param('blogId') blogId: string,
        @Query('limit') limit?: string,
        @Query('offset') offset?: string,
    ) {
        const result = await this.likesService.getBlogLikers(
            blogId,
            Number(limit) || 20,
            Number(offset) || 0,
        );
        return { success: true, data: result };
    }

    /**
     * Get like counts for multiple blogs (batch)
     * GET /likes/batch?blogIds=id1,id2,id3
     */
    @Get('batch')
    async getBatchLikeCounts(@Query('blogIds') blogIdsStr: string) {
        if (!blogIdsStr) {
            return { success: true, data: {} };
        }
        const blogIds = blogIdsStr.split(',').filter(Boolean);
        const counts = await this.likesService.getBatchLikeCounts(blogIds);
        return { success: true, data: counts };
    }

    /**
     * Check like status for multiple blogs (batch)
     * GET /likes/batch/check?blogIds=id1,id2,id3
     */
    @Get('batch/check')
    async getBatchUserLiked(
        @Query('blogIds') blogIdsStr: string,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId || !blogIdsStr) {
            return { success: true, data: {} };
        }
        const blogIds = blogIdsStr.split(',').filter(Boolean);
        const result = await this.likesService.getBatchUserLiked(userId, blogIds);
        return { success: true, data: result };
    }
}
