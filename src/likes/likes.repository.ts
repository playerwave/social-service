import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class LikesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.LikeCreateInput) {
    return this.prisma.like.create({ data });
  }

  async findUnique(user_id: string, blog_id: string) {
    return this.prisma.like.findUnique({
      where: {
        user_id_blog_id: {
          user_id,
          blog_id,
        },
      },
    });
  }

  async delete(user_id: string, blog_id: string) {
    return this.prisma.like.delete({
      where: {
        user_id_blog_id: {
          user_id,
          blog_id,
        },
      },
    });
  }

  async countByBlogId(blog_id: string) {
    return this.prisma.like.count({
      where: { blog_id },
    });
  }

  async findByUserId(user_id: string, limit = 20, offset = 0) {
    return this.prisma.like.findMany({
      where: { user_id },
      orderBy: { created_at: 'desc' },
      take: limit,
      skip: offset,
    });
  }

  async countByUserId(user_id: string) {
    return this.prisma.like.count({
      where: { user_id },
    });
  }

  async findByBlogId(blog_id: string, limit = 20, offset = 0) {
    return this.prisma.like.findMany({
      where: { blog_id },
      orderBy: { created_at: 'desc' },
      take: limit,
      skip: offset,
    });
  }

  async countByBlogIds(blog_ids: string[]) {
    const counts = await this.prisma.like.groupBy({
      by: ['blog_id'],
      where: { blog_id: { in: blog_ids } },
      _count: { id: true },
    });

    const result: Record<string, number> = {};
    blog_ids.forEach((id) => (result[id] = 0));
    counts.forEach((c) => (result[c.blog_id] = c._count.id));
    return result;
  }

  async findUserLikesForBlogs(user_id: string, blog_ids: string[]) {
    const likes = await this.prisma.like.findMany({
      where: {
        user_id,
        blog_id: { in: blog_ids },
      },
      select: { blog_id: true },
    });

    const result: Record<string, boolean> = {};
    blog_ids.forEach((id) => (result[id] = false));
    likes.forEach((l) => (result[l.blog_id] = true));
    return result;
  }
}
