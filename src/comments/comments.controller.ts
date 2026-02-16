import {
    Controller,
    Post,
    Get,
    Patch,
    Delete,
    Body,
    Param,
    Query,
    Headers,
    HttpCode,
    HttpStatus,
    BadRequestException,
} from '@nestjs/common';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';

@Controller('comments')
export class CommentsController {
    constructor(private readonly commentsService: CommentsService) { }

    /**
     * Create a new comment
     * POST /comments
     */
    @Post()
    @HttpCode(HttpStatus.CREATED)
    async create(
        @Body() createCommentDto: CreateCommentDto,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            throw new BadRequestException('User ID is required in x-user-id header');
        }
        const comment = await this.commentsService.create(userId, createCommentDto);
        return { success: true, data: comment };
    }

    /**
     * Get all comments for a blog
     * GET /comments/blog/:blogId
     */
    @Get('blog/:blogId')
    async findByBlogId(
        @Param('blogId') blogId: string,
        @Query('flat') flat?: string,
    ) {
        const includeReplies = flat !== 'true';
        const comments = await this.commentsService.findByBlogId(blogId, includeReplies);
        return { success: true, data: comments };
    }

    /**
     * Get a single comment
     * GET /comments/:id
     */
    @Get(':id')
    async findOne(@Param('id') id: string) {
        const comment = await this.commentsService.findOne(id);
        return { success: true, data: comment };
    }

    /**
     * Update a comment
     * PATCH /comments/:id
     */
    @Patch(':id')
    async update(
        @Param('id') id: string,
        @Body() updateCommentDto: UpdateCommentDto,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            throw new BadRequestException('User ID is required in x-user-id header');
        }
        const comment = await this.commentsService.update(id, userId, updateCommentDto);
        return { success: true, data: comment };
    }

    /**
     * Delete a comment
     * DELETE /comments/:id
     */
    @Delete(':id')
    @HttpCode(HttpStatus.OK)
    async delete(
        @Param('id') id: string,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            throw new BadRequestException('User ID is required in x-user-id header');
        }
        const result = await this.commentsService.delete(id, userId);
        return { success: true, data: result };
    }

    /**
     * Get comment count for a blog
     * GET /comments/blog/:blogId/count
     */
    @Get('blog/:blogId/count')
    async getCommentCount(@Param('blogId') blogId: string) {
        const count = await this.commentsService.getCommentCount(blogId);
        return { success: true, data: { count } };
    }

    /**
     * Get comment counts for multiple blogs (batch)
     * GET /comments/batch?blogIds=id1,id2,id3
     */
    @Get('batch')
    async getBatchCommentCounts(@Query('blogIds') blogIdsStr: string) {
        if (!blogIdsStr) {
            return { success: true, data: {} };
        }
        const blogIds = blogIdsStr.split(',').filter(Boolean);
        const counts = await this.commentsService.getBatchCommentCounts(blogIds);
        return { success: true, data: counts };
    }

    /**
     * Get comments by user
     * GET /comments/user/:userId
     */
    @Get('user/:userId')
    async findByUserId(
        @Param('userId') userId: string,
        @Query('limit') limit?: string,
        @Query('offset') offset?: string,
    ) {
        const result = await this.commentsService.findByUserId(
            userId,
            Number(limit) || 20,
            Number(offset) || 0,
        );
        return { success: true, data: result };
    }
}
