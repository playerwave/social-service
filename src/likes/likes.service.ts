import { Injectable, Logger, ConflictException } from '@nestjs/common';
import { LikesRepository } from './likes.repository';
import { Like } from './entities/like.entity';
import { Like as PrismaLike } from '@prisma/client';

@Injectable()
export class LikesService {
  private readonly logger = new Logger(LikesService.name);

  constructor(private readonly likesRepository: LikesRepository) {}

  /**
   * Like a blog post
   */
  async likeBlog(userId: string, blogId: string): Promise<Like> {
    try {
      const like = await this.likesRepository.create({
        user_id: userId,
        blog_id: blogId,
      });

      this.logger.log(`User ${userId} liked blog ${blogId}`);
      return this.mapToEntity(like);
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Already liked this blog');
      }
      throw error;
    }
  }

  /**
   * Unlike a blog post
   */
  async unlikeBlog(
    userId: string,
    blogId: string,
  ): Promise<{ unliked: boolean }> {
    try {
      await this.likesRepository.delete(userId, blogId);
      this.logger.log(`User ${userId} unliked blog ${blogId}`);
      return { unliked: true };
    } catch {
      // If doesn't exist, still return success for idempotency
      return { unliked: true };
    }
  }

  /**
   * Toggle like status
   */
  async toggleLike(
    userId: string,
    blogId: string,
  ): Promise<{ liked: boolean }> {
    const existing = await this.likesRepository.findUnique(userId, blogId);

    if (existing) {
      await this.unlikeBlog(userId, blogId);
      return { liked: false };
    } else {
      await this.likeBlog(userId, blogId);
      return { liked: true };
    }
  }

  /**
   * Check if user has liked a blog
   */
  async hasUserLiked(userId: string, blogId: string): Promise<boolean> {
    const like = await this.likesRepository.findUnique(userId, blogId);
    return !!like;
  }

  /**
   * Get like count for a blog
   */
  async getLikeCount(blogId: string): Promise<number> {
    return this.likesRepository.countByBlogId(blogId);
  }

  /**
   * Get all blogs liked by a user
   */
  async getUserLikedBlogs(
    userId: string,
    limit = 20,
    offset = 0,
  ): Promise<{ blogs: Like[]; total: number }> {
    const [likes, total] = await Promise.all([
      this.likesRepository.findByUserId(userId, limit, offset),
      this.likesRepository.countByUserId(userId),
    ]);

    return {
      blogs: likes.map((l) => this.mapToEntity(l)),
      total,
    };
  }

  /**
   * Get users who liked a blog
   */
  async getBlogLikers(
    blogId: string,
    limit = 20,
    offset = 0,
  ): Promise<{ users: Like[]; total: number }> {
    const [likes, total] = await Promise.all([
      this.likesRepository.findByBlogId(blogId, limit, offset),
      this.likesRepository.countByBlogId(blogId),
    ]);

    return {
      users: likes.map((l) => this.mapToEntity(l)),
      total,
    };
  }

  async getBatchLikeCounts(blogIds: string[]): Promise<Record<string, number>> {
    return this.likesRepository.countByBlogIds(blogIds);
  }

  async getBatchUserLiked(
    userId: string,
    blogIds: string[],
  ): Promise<Record<string, boolean>> {
    return this.likesRepository.findUserLikesForBlogs(userId, blogIds);
  }

  private mapToEntity(data: PrismaLike): Like {
    return {
      id: data.id,
      user_id: data.user_id,
      blog_id: data.blog_id,
      created_at: data.created_at?.toISOString() || '',
    };
  }
}
