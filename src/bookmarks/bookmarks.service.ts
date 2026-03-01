import {
  Injectable,
  Logger,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Bookmark } from './entities/bookmark.entity';
import { CreateBookmarkDto, MoveBookmarkDto } from './dto/create-bookmark.dto';
import { BookmarksRepository } from './bookmarks.repository';
import { Bookmark as PrismaBookmark } from '@prisma/client';

@Injectable()
export class BookmarksService {
  private readonly logger = new Logger(BookmarksService.name);

  constructor(private readonly bookmarksRepository: BookmarksRepository) {}

  /**
   * Add a bookmark
   */
  async create(
    userId: string,
    createBookmarkDto: CreateBookmarkDto,
  ): Promise<Bookmark> {
    try {
      const bookmark = await this.bookmarksRepository.create({
        user_id: userId,
        blog_id: createBookmarkDto.blog_id,
        collection_name: createBookmarkDto.collection_name,
        collection_id: createBookmarkDto.collection_id,
      });

      this.logger.log(
        `User ${userId} bookmarked blog ${createBookmarkDto.blog_id}`,
      );
      return this.mapToEntity(bookmark);
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Already bookmarked this blog');
      }
      throw error;
    }
  }

  /**
   * Remove a bookmark
   */
  async delete(userId: string, blogId: string): Promise<{ deleted: boolean }> {
    try {
      await this.bookmarksRepository.delete(userId, blogId);
      this.logger.log(`User ${userId} removed bookmark for blog ${blogId}`);
      return { deleted: true };
    } catch (error) {
      this.logger.error(
        `Failed to remove bookmark: ${error instanceof Error ? error.message : String(error)}`,
      );
      return { deleted: false };
    }
  }

  /**
   * Toggle bookmark status
   */
  async toggleBookmark(
    userId: string,
    blogId: string,
    dto: CreateBookmarkDto,
  ): Promise<{ bookmarked: boolean }> {
    const existing = await this.bookmarksRepository.findUnique(userId, blogId);

    if (existing) {
      await this.delete(userId, blogId);
      return { bookmarked: false };
    } else {
      await this.create(userId, dto);
      return { bookmarked: true };
    }
  }

  /**
   * Check if user bookmarked a blog
   */
  async isBookmarked(userId: string, blogId: string): Promise<boolean> {
    const bookmark = await this.bookmarksRepository.findUnique(userId, blogId);
    return !!bookmark;
  }

  /**
   * Get user's bookmarks
   */
  async findByUser(
    userId: string,
    limit = 20,
    offset = 0,
  ): Promise<{ bookmarks: Bookmark[]; total: number }> {
    const [bookmarks, total] = await Promise.all([
      this.bookmarksRepository.findByUserId(userId, limit, offset),
      this.bookmarksRepository.countByUserId(userId),
    ]);

    return {
      bookmarks: bookmarks.map((b) => this.mapToEntity(b)),
      total,
    };
  }

  /**
   * Move bookmark to a collection
   */
  async moveToCollection(
    userId: string,
    blogId: string,
    dto: MoveBookmarkDto,
  ): Promise<Bookmark> {
    const bookmark = await this.bookmarksRepository.findUnique(userId, blogId);

    if (!bookmark) {
      throw new NotFoundException('Bookmark not found');
    }

    const updated = await this.bookmarksRepository.update(userId, blogId, {
      collection_name: dto.collection_name,
      collection_id: dto.collection_id,
    });

    return this.mapToEntity(updated);
  }

  /**
   * Get bookmark count for a blog
   */
  async getBookmarkCount(blogId: string): Promise<number> {
    return this.bookmarksRepository.countByBlogId(blogId);
  }

  /**
   * Batch get bookmark counts
   */
  async getBatchBookmarkCounts(
    blogIds: string[],
  ): Promise<Record<string, number>> {
    if (!blogIds.length) return {};
    return this.bookmarksRepository.countByBlogIds(blogIds);
  }

  /**
   * Batch check if user bookmarked blogs
   */
  async getBatchUserBookmarked(
    userId: string,
    blogIds: string[],
  ): Promise<Record<string, boolean>> {
    if (!userId || !blogIds.length) return {};
    return this.bookmarksRepository.findUserBookmarksForBlogs(userId, blogIds);
  }

  private mapToEntity(data: PrismaBookmark): Bookmark {
    return {
      id: data.id,
      user_id: data.user_id,
      blog_id: data.blog_id,
      collection_name: data.collection_name || undefined,
      collection_id: data.collection_id || undefined,
      created_at: data.created_at?.toISOString() || new Date().toISOString(),
    };
  }
}
