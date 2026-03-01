import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class BookmarksRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.BookmarkCreateInput) {
    return this.prisma.bookmark.create({ data });
  }

  async findUnique(user_id: string, blog_id: string) {
    return this.prisma.bookmark.findUnique({
      where: {
        user_id_blog_id: {
          user_id,
          blog_id,
        },
      },
    });
  }

  async delete(user_id: string, blog_id: string) {
    return this.prisma.bookmark.delete({
      where: {
        user_id_blog_id: {
          user_id,
          blog_id,
        },
      },
    });
  }

  async findByUserId(user_id: string, limit = 20, offset = 0) {
    return this.prisma.bookmark.findMany({
      where: {
        user_id,
      },
      orderBy: { created_at: 'desc' },
      take: limit,
      skip: offset,
    });
  }

  async countByBlogId(blog_id: string) {
    return this.prisma.bookmark.count({
      where: { blog_id },
    });
  }

  async findByCollectionId(user_id: string, collection_id: string) {
    return this.prisma.bookmark.findMany({
      where: { user_id, collection_id },
      orderBy: { created_at: 'desc' },
    });
  }

  async countByUserId(user_id: string) {
    return this.prisma.bookmark.count({
      where: { user_id },
    });
  }

  async countByBlogIds(blog_ids: string[]) {
    const counts = await this.prisma.bookmark.groupBy({
      by: ['blog_id'],
      where: { blog_id: { in: blog_ids } },
      _count: { id: true },
    });

    const result: Record<string, number> = {};
    blog_ids.forEach((id) => (result[id] = 0));
    counts.forEach((c) => (result[c.blog_id] = c._count.id));
    return result;
  }

  async findUserBookmarksForBlogs(user_id: string, blog_ids: string[]) {
    const bookmarks = await this.prisma.bookmark.findMany({
      where: {
        user_id,
        blog_id: { in: blog_ids },
      },
      select: { blog_id: true },
    });

    const result: Record<string, boolean> = {};
    blog_ids.forEach((id) => (result[id] = false));
    bookmarks.forEach((b) => (result[b.blog_id] = true));
    return result;
  }

  async update(
    user_id: string,
    blog_id: string,
    data: Prisma.BookmarkUpdateInput,
  ) {
    return this.prisma.bookmark.update({
      where: {
        user_id_blog_id: {
          user_id,
          blog_id,
        },
      },
      data,
    });
  }
}
