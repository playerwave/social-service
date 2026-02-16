import { Injectable, Inject, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { Knex } from 'knex';
import { Comment, CommentWithReplies } from './entities/comment.entity';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';

@Injectable()
export class CommentsService {
    private readonly logger = new Logger(CommentsService.name);

    constructor(
        @Inject('KNEX_CONNECTION') private readonly knex: Knex,
    ) { }

    /**
     * Create a new comment or reply
     */
    async create(userId: string, createCommentDto: CreateCommentDto): Promise<Comment> {
        const { blog_id, content, parent_id } = createCommentDto;

        // If replying, verify parent exists
        if (parent_id) {
            const parentComment = await this.knex('comments')
                .where({ id: parent_id })
                .first();

            if (!parentComment) {
                throw new NotFoundException('Parent comment not found');
            }

            // Ensure reply is to the same blog
            if (parentComment.blog_id !== blog_id) {
                throw new ForbiddenException('Cannot reply to comment from different blog');
            }
        }

        const [comment] = await this.knex('comments')
            .insert({
                user_id: userId,
                blog_id,
                parent_id: parent_id || null,
                content,
            })
            .returning('*');

        this.logger.log(`User ${userId} commented on blog ${blog_id}`);
        return comment;
    }

    /**
     * Get all comments for a blog (with nested replies)
     */
    async findByBlogId(blogId: string, includeReplies = true): Promise<CommentWithReplies[]> {
        const allComments = await this.knex('comments')
            .where({ blog_id: blogId })
            .orderBy('created_at', 'asc');

        if (!includeReplies) {
            return allComments.filter(c => !c.parent_id);
        }

        // Build nested structure
        const commentMap = new Map<string, CommentWithReplies>();
        const rootComments: CommentWithReplies[] = [];

        // First pass: create map
        for (const comment of allComments) {
            commentMap.set(comment.id, { ...comment, replies: [] });
        }

        // Second pass: build tree
        for (const comment of allComments) {
            const commentWithReplies = commentMap.get(comment.id)!;
            if (comment.parent_id) {
                const parent = commentMap.get(comment.parent_id);
                if (parent) {
                    parent.replies!.push(commentWithReplies);
                }
            } else {
                rootComments.push(commentWithReplies);
            }
        }

        return rootComments;
    }

    /**
     * Get a single comment by ID
     */
    async findOne(commentId: string): Promise<Comment | null> {
        return await this.knex('comments')
            .where({ id: commentId })
            .first();
    }

    /**
     * Update a comment (only by owner)
     */
    async update(commentId: string, userId: string, updateCommentDto: UpdateCommentDto): Promise<Comment> {
        const comment = await this.knex('comments')
            .where({ id: commentId })
            .first();

        if (!comment) {
            throw new NotFoundException('Comment not found');
        }

        if (comment.user_id !== userId) {
            throw new ForbiddenException('You can only edit your own comments');
        }

        const [updated] = await this.knex('comments')
            .where({ id: commentId })
            .update({
                content: updateCommentDto.content,
                updated_at: new Date(),
            })
            .returning('*');

        this.logger.log(`Comment ${commentId} updated by user ${userId}`);
        return updated;
    }

    /**
     * Delete a comment (only by owner)
     * Also deletes all replies (cascade)
     */
    async delete(commentId: string, userId: string): Promise<{ deleted: boolean }> {
        const comment = await this.knex('comments')
            .where({ id: commentId })
            .first();

        if (!comment) {
            throw new NotFoundException('Comment not found');
        }

        if (comment.user_id !== userId) {
            throw new ForbiddenException('You can only delete your own comments');
        }

        // Delete will cascade to replies due to foreign key constraint
        const deletedCount = await this.knex('comments')
            .where({ id: commentId })
            .del();

        this.logger.log(`Comment ${commentId} deleted by user ${userId}`);
        return { deleted: deletedCount > 0 };
    }

    /**
     * Get comment count for a blog
     */
    async getCommentCount(blogId: string): Promise<number> {
        const result = await this.knex('comments')
            .where({ blog_id: blogId })
            .count('id as count')
            .first();

        return Number(result?.count || 0);
    }

    /**
     * Get comment counts for multiple blogs (batch)
     */
    async getBatchCommentCounts(blogIds: string[]): Promise<Record<string, number>> {
        if (!blogIds.length) return {};

        const results = await this.knex('comments')
            .select('blog_id')
            .count('id as count')
            .whereIn('blog_id', blogIds)
            .groupBy('blog_id');

        const counts: Record<string, number> = {};
        for (const row of results) {
            counts[row.blog_id] = Number(row.count);
        }

        // Fill in zeros for blogs with no comments
        for (const id of blogIds) {
            if (!(id in counts)) {
                counts[id] = 0;
            }
        }

        return counts;
    }

    /**
     * Get comments by user
     */
    async findByUserId(userId: string, limit = 20, offset = 0): Promise<{ comments: Comment[]; total: number }> {
        const [comments, countResult] = await Promise.all([
            this.knex('comments')
                .where({ user_id: userId })
                .orderBy('created_at', 'desc')
                .limit(limit)
                .offset(offset),
            this.knex('comments')
                .where({ user_id: userId })
                .count('id as count')
                .first(),
        ]);

        return {
            comments,
            total: Number(countResult?.count || 0),
        };
    }
}
