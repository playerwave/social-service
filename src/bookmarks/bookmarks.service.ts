import { Injectable, Inject, Logger, ConflictException, NotFoundException } from '@nestjs/common';
import { Knex } from 'knex';
import { Bookmark } from './entities/bookmark.entity';
import { CreateBookmarkDto, MoveBookmarkDto } from './dto/create-bookmark.dto';

@Injectable()
export class BookmarksService {
    private readonly logger = new Logger(BookmarksService.name);

    constructor(
        @Inject('KNEX_CONNECTION') private readonly knex: Knex,
    ) { }

    /**
     * Add a bookmark
     */
    async addBookmark(userId: string, dto: CreateBookmarkDto): Promise<Bookmark> {
        try {
            const [bookmark] = await this.knex('bookmarks')
                .insert({
                    user_id: userId,
                    blog_id: dto.blog_id,
                    collection_name: dto.collection_name || 'default',
                })
                .returning('*');

            this.logger.log(`User ${userId} bookmarked blog ${dto.blog_id}`);
            return bookmark;
        } catch (error: any) {
            if (error.code === '23505') {
                throw new ConflictException('Blog already bookmarked');
            }
            throw error;
        }
    }

    /**
     * Remove a bookmark
     */
    async removeBookmark(userId: string, blogId: string): Promise<{ deleted: boolean }> {
        const deletedCount = await this.knex('bookmarks')
            .where({ user_id: userId, blog_id: blogId })
            .del();

        this.logger.log(`User ${userId} removed bookmark for blog ${blogId}`);
        return { deleted: deletedCount > 0 };
    }

    /**
     * Toggle bookmark
     */
    async toggleBookmark(userId: string, blogId: string, collectionName?: string): Promise<{ bookmarked: boolean }> {
        const existing = await this.knex('bookmarks')
            .where({ user_id: userId, blog_id: blogId })
            .first();

        if (existing) {
            await this.removeBookmark(userId, blogId);
            return { bookmarked: false };
        } else {
            await this.addBookmark(userId, { blog_id: blogId, collection_name: collectionName });
            return { bookmarked: true };
        }
    }

    /**
     * Check if user has bookmarked a blog
     */
    async hasBookmarked(userId: string, blogId: string): Promise<boolean> {
        const bookmark = await this.knex('bookmarks')
            .where({ user_id: userId, blog_id: blogId })
            .first();

        return !!bookmark;
    }

    /**
     * Get user's bookmarks
     */
    async getUserBookmarks(
        userId: string,
        collectionName?: string,
        limit = 20,
        offset = 0,
    ): Promise<{ bookmarks: Bookmark[]; total: number }> {
        const query = this.knex('bookmarks').where({ user_id: userId });

        if (collectionName) {
            query.andWhere({ collection_name: collectionName });
        }

        const [bookmarks, countResult] = await Promise.all([
            query.clone().orderBy('created_at', 'desc').limit(limit).offset(offset),
            query.clone().count('id as count').first(),
        ]);

        return {
            bookmarks,
            total: Number(countResult?.count || 0),
        };
    }

    /**
     * Get user's bookmark collections
     */
    async getUserCollections(userId: string): Promise<{ name: string; count: number }[]> {
        const results = await this.knex('bookmarks')
            .where({ user_id: userId })
            .select('collection_name as name')
            .count('id as count')
            .groupBy('collection_name')
            .orderBy('collection_name');

        return results.map(r => ({
            name: String(r.name),
            count: Number(r.count),
        }));
    }

    /**
     * Move bookmark to different collection
     */
    async moveToCollection(userId: string, blogId: string, dto: MoveBookmarkDto): Promise<Bookmark> {
        const bookmark = await this.knex('bookmarks')
            .where({ user_id: userId, blog_id: blogId })
            .first();

        if (!bookmark) {
            throw new NotFoundException('Bookmark not found');
        }

        const [updated] = await this.knex('bookmarks')
            .where({ user_id: userId, blog_id: blogId })
            .update({ collection_name: dto.collection_name })
            .returning('*');

        return updated;
    }

    /**
     * Get bookmark count for a blog
     */
    async getBookmarkCount(blogId: string): Promise<number> {
        const result = await this.knex('bookmarks')
            .where({ blog_id: blogId })
            .count('id as count')
            .first();

        return Number(result?.count || 0);
    }

    /**
     * Get batch bookmark counts
     */
    async getBatchBookmarkCounts(blogIds: string[]): Promise<Record<string, number>> {
        if (!blogIds.length) return {};

        const results = await this.knex('bookmarks')
            .select('blog_id')
            .count('id as count')
            .whereIn('blog_id', blogIds)
            .groupBy('blog_id');

        const counts: Record<string, number> = {};
        for (const row of results) {
            counts[row.blog_id] = Number(row.count);
        }

        for (const id of blogIds) {
            if (!(id in counts)) {
                counts[id] = 0;
            }
        }

        return counts;
    }

    /**
     * Check bookmark status for multiple blogs (batch)
     */
    async getBatchUserBookmarked(userId: string, blogIds: string[]): Promise<Record<string, boolean>> {
        if (!userId || !blogIds.length) return {};

        const results = await this.knex('bookmarks')
            .select('blog_id')
            .where('user_id', userId)
            .whereIn('blog_id', blogIds);

        const bookmarkedMap: Record<string, boolean> = {};
        const bookmarkedIds = new Set(results.map(row => row.blog_id));

        for (const id of blogIds) {
            bookmarkedMap[id] = bookmarkedIds.has(id);
        }

        return bookmarkedMap;
    }
}
