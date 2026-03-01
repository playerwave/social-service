import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class InteractionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.UserInteractionUncheckedCreateInput) {
    return this.prisma.userInteraction.create({ data });
  }

  async findByUserId(user_id: string, limit = 20, offset = 0) {
    return this.prisma.userInteraction.findMany({
      where: { user_id },
      orderBy: { created_at: 'desc' },
      take: limit,
      skip: offset,
    });
  }

  async findByBlogId(blog_id: string, limit = 20, offset = 0) {
    return this.prisma.userInteraction.findMany({
      where: { blog_id },
      orderBy: { created_at: 'desc' },
      take: limit,
      skip: offset,
    });
  }

  async countByBlogIdAndType(blog_id: string, interaction_type: string) {
    return this.prisma.userInteraction.count({
      where: { blog_id, interaction_type },
    });
  }

  async getUniqueBlogIds() {
    const result = await this.prisma.userInteraction.groupBy({
      by: ['blog_id'],
    });
    return result.map((r) => r.blog_id);
  }

  async getRecentActiveUserIds(seconds: number) {
    const since = new Date(Date.now() - seconds * 1000);
    const result = await this.prisma.userInteraction.groupBy({
      by: ['user_id'],
      where: {
        created_at: { gte: since },
      },
    });
    return result.map((r) => r.user_id);
  }

  async countUniqueReadersByBlogId(blog_id: string) {
    const users = await this.prisma.userInteraction.findMany({
      where: { blog_id, interaction_type: 'read' },
      select: { user_id: true },
      distinct: ['user_id'],
    });
    return users.length;
  }

  async sumReadTimeByBlogId(blog_id: string) {
    const result = await this.prisma.userInteraction.aggregate({
      where: { blog_id, interaction_type: 'read' },
      _sum: {
        duration_seconds: true,
      },
    });
    return Number(result._sum.duration_seconds || 0);
  }

  async avgScrollDepthByBlogId(blog_id: string) {
    const result = await this.prisma.userInteraction.aggregate({
      where: { blog_id, interaction_type: 'read' },
      _avg: {
        scroll_depth: true,
      },
    });
    return Number(result._avg.scroll_depth || 0);
  }

  async countRecentByBlogIdAndType(
    blog_id: string,
    interaction_type: string,
    seconds: number,
  ) {
    const since = new Date(Date.now() - seconds * 1000);
    return this.prisma.userInteraction.count({
      where: {
        blog_id,
        interaction_type,
        created_at: { gte: since },
      },
    });
  }

  async findUserInteractedBlogIds(user_id: string, limit = 100) {
    const result = await this.prisma.userInteraction.groupBy({
      by: ['blog_id'],
      where: { user_id },
      take: limit,
      orderBy: {
        blog_id: 'desc',
      },
    });
    return result.map((r) => r.blog_id);
  }

  async getBatchStats(blog_ids: string[]) {
    const counts = await this.prisma.userInteraction.groupBy({
      by: ['blog_id', 'interaction_type'],
      where: { blog_id: { in: blog_ids } },
      _count: { id: true },
    });

    const result: Record<string, Record<string, number>> = {};
    blog_ids.forEach((id) => {
      result[id] = { view: 0, share: 0, read: 0 };
    });

    counts.forEach((c) => {
      if (result[c.blog_id]) {
        result[c.blog_id][c.interaction_type] = c._count.id;
      }
    });

    return result;
  }
}
