import { Injectable, Inject, Logger, ConflictException } from '@nestjs/common';
import { Knex } from 'knex';
import { Like } from './entities/like.entity';

@Injectable()
export class LikesService {
    private readonly logger = new Logger(LikesService.name);

    constructor(
        @Inject('KNEX_CONNECTION') private readonly knex: Knex,
    ) { }

    /**
     * Like a blog
     */
    async likeBlog(userId: string, blogId: string): Promise<Like> {
        try {
            const [like] = await this.knex('likes')
                .insert({
                    user_id: userId,
                    blog_id: blogId,
                })
                .returning('*');

            this.logger.log(`User ${userId} liked blog ${blogId}`);
            return like;
        } catch (error: any) {
            // Handle duplicate like (unique constraint violation)
            if (error.code === '23505') {
                throw new ConflictException('User already liked this blog');
            }
            throw error;
        }
    }

    /**
     * Unlike a blog
     */
    async unlikeBlog(userId: string, blogId: string): Promise<{ deleted: boolean }> {
        const deletedCount = await this.knex('likes')
            .where({ user_id: userId, blog_id: blogId })
            .del();

        this.logger.log(`User ${userId} unliked blog ${blogId}, deleted: ${deletedCount}`);
        return { deleted: deletedCount > 0 };
    }

    /**
     * Toggle like status (like if not liked, unlike if liked)
     */
    async toggleLike(userId: string, blogId: string): Promise<{ liked: boolean; likeCount: number }> {
        const existingLike = await this.knex('likes')
            .where({ user_id: userId, blog_id: blogId })
            .first();

        if (existingLike) {
            await this.unlikeBlog(userId, blogId);
            const likeCount = await this.getLikeCount(blogId);
            return { liked: false, likeCount };
        } else {
            await this.likeBlog(userId, blogId);
            const likeCount = await this.getLikeCount(blogId);
            return { liked: true, likeCount };
        }
    }

    /**
     * Get total like count for a blog
     */
    async getLikeCount(blogId: string): Promise<number> {
        const result = await this.knex('likes')
            .where({ blog_id: blogId })
            .count('id as count')
            .first();

        return Number(result?.count || 0);
    }

    /**
     * Check if user has liked a blog
     */
    async hasUserLiked(userId: string, blogId: string): Promise<boolean> {
        const like = await this.knex('likes')
            .where({ user_id: userId, blog_id: blogId })
            .first();

        return !!like;
    }

    /**
     * Get all blogs liked by a user
     */
    async getUserLikedBlogs(userId: string, limit = 20, offset = 0): Promise<{ likes: Like[]; total: number }> {
        const [likes, countResult] = await Promise.all([
            this.knex('likes')
                .where({ user_id: userId })
                .orderBy('created_at', 'desc')
                .limit(limit)
                .offset(offset),
            this.knex('likes')
                .where({ user_id: userId })
                .count('id as count')
                .first(),
        ]);

        return {
            likes,
            total: Number(countResult?.count || 0),
        };
    }

    /**
     * Get users who liked a blog
     */
    async getBlogLikers(blogId: string, limit = 20, offset = 0): Promise<{ likes: Like[]; total: number }> {
        const [likes, countResult] = await Promise.all([
            this.knex('likes')
                .where({ blog_id: blogId })
                .orderBy('created_at', 'desc')
                .limit(limit)
                .offset(offset),
            this.knex('likes')
                .where({ blog_id: blogId })
                .count('id as count')
                .first(),
        ]);

        return {
            likes,
            total: Number(countResult?.count || 0),
        };
    }

    /**
     * Get like counts for multiple blogs (batch)
     */
    async getBatchLikeCounts(blogIds: string[]): Promise<Record<string, number>> {
        if (!blogIds.length) return {};

        const results = await this.knex('likes')
            .select('blog_id')
            .count('id as count')
            .whereIn('blog_id', blogIds)
            .groupBy('blog_id');

        const counts: Record<string, number> = {};
        for (const row of results) {
            counts[row.blog_id] = Number(row.count);
        }

        // Fill in zeros for blogs with no likes
        for (const id of blogIds) {
            if (!(id in counts)) {
                counts[id] = 0;
            }
        }

        return counts;
    }

    /**
     * Get user like status for multiple blogs (batch)
     */
    async getBatchUserLiked(userId: string, blogIds: string[]): Promise<Record<string, boolean>> {
        if (!userId || !blogIds.length) return {};

        const results = await this.knex('likes')
            .select('blog_id')
            .where('user_id', userId)
            .whereIn('blog_id', blogIds);

        const likedMap: Record<string, boolean> = {};
        const likedIds = new Set(results.map(row => row.blog_id));

        for (const id of blogIds) {
            likedMap[id] = likedIds.has(id);
        }

        return likedMap;
    }
}
