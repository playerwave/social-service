import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class AggregationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findStats(blog_id: string) {
    return this.prisma.blogEngagementStats.findUnique({
      where: { blog_id },
    });
  }

  async upsertStats(
    blog_id: string,
    data: Prisma.BlogEngagementStatsUncheckedUpdateInput,
  ) {
    return this.prisma.blogEngagementStats.upsert({
      where: { blog_id },
      create: {
        ...(data as Prisma.BlogEngagementStatsUncheckedCreateInput),
        blog_id, // Ensure blog_id is set if not in data, or overrides if it is
      },
      update: data,
    });
  }

  async findTopTrending(limit = 10) {
    return this.prisma.blogEngagementStats.findMany({
      orderBy: { trending_score: 'desc' },
      take: limit,
    });
  }
}
