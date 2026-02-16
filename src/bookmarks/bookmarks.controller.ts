import {
    Controller,
    Post,
    Delete,
    Get,
    Patch,
    Body,
    Param,
    Query,
    Headers,
    HttpCode,
    HttpStatus,
    BadRequestException,
} from '@nestjs/common';
import { BookmarksService } from './bookmarks.service';
import { CreateBookmarkDto, MoveBookmarkDto } from './dto/create-bookmark.dto';

@Controller('bookmarks')
export class BookmarksController {
    constructor(private readonly bookmarksService: BookmarksService) { }

    /**
     * Add a bookmark
     * POST /bookmarks
     */
    @Post()
    @HttpCode(HttpStatus.CREATED)
    async addBookmark(
        @Body() createBookmarkDto: CreateBookmarkDto,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            throw new BadRequestException('User ID is required');
        }
        const bookmark = await this.bookmarksService.addBookmark(userId, createBookmarkDto);
        return { success: true, data: bookmark };
    }

    /**
     * Toggle bookmark
     * POST /bookmarks/toggle
     */
    @Post('toggle')
    @HttpCode(HttpStatus.OK)
    async toggleBookmark(
        @Body() dto: CreateBookmarkDto,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            throw new BadRequestException('User ID is required');
        }
        const result = await this.bookmarksService.toggleBookmark(userId, dto.blog_id, dto.collection_name);
        return { success: true, data: result };
    }

    /**
     * Remove a bookmark
     * DELETE /bookmarks/:blogId
     */
    @Delete(':blogId')
    @HttpCode(HttpStatus.OK)
    async removeBookmark(
        @Param('blogId') blogId: string,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            throw new BadRequestException('User ID is required');
        }
        const result = await this.bookmarksService.removeBookmark(userId, blogId);
        return { success: true, data: result };
    }

    /**
     * Check if user bookmarked a blog
     * GET /bookmarks/check/:blogId
     */
    @Get('check/:blogId')
    async hasBookmarked(
        @Param('blogId') blogId: string,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            return { success: true, data: { bookmarked: false } };
        }
        const bookmarked = await this.bookmarksService.hasBookmarked(userId, blogId);
        return { success: true, data: { bookmarked } };
    }

    /**
     * Get user's bookmarks
     * GET /bookmarks/user/:userId
     */
    @Get('user/:userId')
    async getUserBookmarks(
        @Param('userId') userId: string,
        @Query('collection') collection?: string,
        @Query('limit') limit?: string,
        @Query('offset') offset?: string,
    ) {
        const result = await this.bookmarksService.getUserBookmarks(
            userId,
            collection,
            Number(limit) || 20,
            Number(offset) || 0,
        );
        return { success: true, data: result };
    }

    /**
     * Get user's collections
     * GET /bookmarks/user/:userId/collections
     */
    @Get('user/:userId/collections')
    async getUserCollections(@Param('userId') userId: string) {
        const collections = await this.bookmarksService.getUserCollections(userId);
        return { success: true, data: collections };
    }

    /**
     * Move bookmark to collection
     * PATCH /bookmarks/:blogId/collection
     */
    @Patch(':blogId/collection')
    async moveToCollection(
        @Param('blogId') blogId: string,
        @Body() dto: MoveBookmarkDto,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            throw new BadRequestException('User ID is required');
        }
        const bookmark = await this.bookmarksService.moveToCollection(userId, blogId, dto);
        return { success: true, data: bookmark };
    }

    /**
     * Get bookmark count for a blog
     * GET /bookmarks/blog/:blogId/count
     */
    @Get('blog/:blogId/count')
    async getBookmarkCount(@Param('blogId') blogId: string) {
        const count = await this.bookmarksService.getBookmarkCount(blogId);
        return { success: true, data: { count } };
    }

    @Get('batch')
    async getBatchCounts(@Query('blogIds') blogIdsStr: string) {
        if (!blogIdsStr) {
            return { success: true, data: {} };
        }
        const blogIds = blogIdsStr.split(',').filter(Boolean);
        const counts = await this.bookmarksService.getBatchBookmarkCounts(blogIds);
        return { success: true, data: counts };
    }

    /**
     * Check bookmark status for multiple blogs (batch)
     * GET /bookmarks/batch/check?blogIds=id1,id2,id3
     */
    @Get('batch/check')
    async getBatchUserBookmarked(
        @Query('blogIds') blogIdsStr: string,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId || !blogIdsStr) {
            return { success: true, data: {} };
        }
        const blogIds = blogIdsStr.split(',').filter(Boolean);
        const result = await this.bookmarksService.getBatchUserBookmarked(userId, blogIds);
        return { success: true, data: result };
    }
}
