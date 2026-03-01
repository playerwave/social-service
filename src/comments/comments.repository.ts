import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class CommentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.CommentUncheckedCreateInput) {
    return this.prisma.comment.create({ data });
  }

  async findOne(id: string) {
    return this.prisma.comment.findUnique({
      where: { id },
      include: { replies: true },
    });
  }

  async findByBlogId(blog_id: string, limit = 20, offset = 0) {
    return this.prisma.comment.findMany({
      where: { blog_id, parent_id: null },
      include: { replies: true },
      orderBy: { created_at: 'desc' },
      take: limit,
      skip: offset,
    });
  }

  async countByBlogId(blog_id: string) {
    return this.prisma.comment.count({
      where: { blog_id, parent_id: null },
    });
  }

  async update(id: string, data: Prisma.CommentUpdateInput) {
    return this.prisma.comment.update({
      where: { id },
      data,
    });
  }

  async findManyByUserId(user_id: string, limit = 20, offset = 0) {
    return this.prisma.comment.findMany({
      where: { user_id },
      orderBy: { created_at: 'desc' },
      take: limit,
      skip: offset,
    });
  }

  async countByUserId(user_id: string) {
    return this.prisma.comment.count({
      where: { user_id },
    });
  }

  async delete(id: string) {
    return this.prisma.comment.delete({
      where: { id },
    });
  }

  async countByBlogIds(blog_ids: string[]) {
    const counts = await this.prisma.comment.groupBy({
      by: ['blog_id'],
      where: { blog_id: { in: blog_ids }, parent_id: null },
      _count: { id: true },
    });

    const result: Record<string, number> = {};
    blog_ids.forEach((id) => (result[id] = 0));
    counts.forEach((c) => (result[c.blog_id] = c._count.id));
    return result;
  }
}
