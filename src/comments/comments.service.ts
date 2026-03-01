import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { Comment, CommentWithReplies } from './entities/comment.entity';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { CommentsRepository } from './comments.repository';
import { Comment as PrismaComment } from '@prisma/client';

@Injectable()
export class CommentsService {
  private readonly logger = new Logger(CommentsService.name);

  constructor(private readonly commentsRepository: CommentsRepository) {}

  /**
   * Create a new comment or reply
   */
  async create(
    userId: string,
    createCommentDto: CreateCommentDto,
  ): Promise<Comment> {
    const { blog_id, content, parent_id } = createCommentDto;

    // If replying, verify parent exists
    if (parent_id) {
      const parentComment = await this.commentsRepository.findOne(parent_id);

      if (!parentComment) {
        throw new NotFoundException('Parent comment not found');
      }

      // Ensure reply is to the same blog
      if (parentComment.blog_id !== blog_id) {
        throw new ForbiddenException(
          'Cannot reply to comment from different blog',
        );
      }
    }

    const comment = await this.commentsRepository.create({
      user_id: userId,
      blog_id,
      parent_id: parent_id || null,
      content,
    });

    this.logger.log(`User ${userId} commented on blog ${blog_id}`);
    return this.mapToEntity(comment);
  }

  /**
   * Get all comments for a blog (with nested replies)
   */
  async findByBlogId(
    blogId: string,
    _includeReplies = true,
  ): Promise<CommentWithReplies[]> {
    const comments = await this.commentsRepository.findByBlogId(blogId);
    return comments.map((c) => this.mapToWithReplies(c));
  }

  /**
   * Get a single comment by ID
   */
  async findOne(commentId: string): Promise<Comment | null> {
    const comment = await this.commentsRepository.findOne(commentId);
    return comment ? this.mapToEntity(comment) : null;
  }

  /**
   * Update a comment (only by owner)
   */
  async update(
    commentId: string,
    userId: string,
    updateCommentDto: UpdateCommentDto,
  ): Promise<Comment> {
    const comment = await this.commentsRepository.findOne(commentId);

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    if (comment.user_id !== userId) {
      throw new ForbiddenException('You can only edit your own comments');
    }

    const updated = await this.commentsRepository.update(commentId, {
      content: updateCommentDto.content,
      updated_at: new Date(),
    });

    this.logger.log(`Comment ${commentId} updated by user ${userId}`);
    return this.mapToEntity(updated);
  }

  /**
   * Delete a comment (only by owner)
   * Also deletes all replies (cascade)
   */
  async delete(
    commentId: string,
    userId: string,
  ): Promise<{ deleted: boolean }> {
    const comment = await this.commentsRepository.findOne(commentId);

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    if (comment.user_id !== userId) {
      throw new ForbiddenException('You can only delete your own comments');
    }

    await this.commentsRepository.delete(commentId);

    this.logger.log(`Comment ${commentId} deleted by user ${userId}`);
    return { deleted: true };
  }

  /**
   * Get comment count for a blog
   */
  async getCommentCount(blogId: string): Promise<number> {
    return this.commentsRepository.countByBlogId(blogId);
  }

  /**
   * Get comments by user
   */
  async findByUserId(
    userId: string,
    limit = 20,
    offset = 0,
  ): Promise<{ comments: Comment[]; total: number }> {
    const [comments, total] = await Promise.all([
      this.commentsRepository.findManyByUserId(userId, limit, offset),
      this.commentsRepository.countByUserId(userId),
    ]);

    return {
      comments: comments.map((c) => this.mapToEntity(c)),
      total,
    };
  }

  async getBatchCommentCounts(
    blogIds: string[],
  ): Promise<Record<string, number>> {
    return this.commentsRepository.countByBlogIds(blogIds);
  }

  private mapToEntity(data: PrismaComment): Comment {
    return {
      id: data.id,
      user_id: data.user_id,
      blog_id: data.blog_id,
      parent_id: data.parent_id,
      content: data.content,
      created_at: data.created_at?.toISOString() || '',
      updated_at: data.updated_at?.toISOString() || '',
    };
  }

  private mapToWithReplies(
    data: PrismaComment & { replies?: PrismaComment[] },
  ): CommentWithReplies {
    const entity = this.mapToEntity(data) as CommentWithReplies;
    if (data.replies) {
      entity.replies = data.replies.map((r) => this.mapToWithReplies(r));
    }
    return entity;
  }
}
