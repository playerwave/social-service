import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class FollowsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.FollowCreateInput) {
    return this.prisma.follow.create({ data });
  }

  async findUnique(follower_id: string, following_id: string) {
    return this.prisma.follow.findUnique({
      where: {
        follower_id_following_id: {
          follower_id,
          following_id,
        },
      },
    });
  }

  async delete(follower_id: string, following_id: string) {
    return this.prisma.follow.delete({
      where: {
        follower_id_following_id: {
          follower_id,
          following_id,
        },
      },
    });
  }

  async countFollowers(following_id: string) {
    return this.prisma.follow.count({
      where: { following_id },
    });
  }

  async countFollowing(follower_id: string) {
    return this.prisma.follow.count({
      where: { follower_id },
    });
  }

  async getFollowers(following_id: string, limit = 20, offset = 0) {
    return this.prisma.follow.findMany({
      where: { following_id },
      orderBy: { created_at: 'desc' },
      take: limit,
      skip: offset,
    });
  }

  async getFollowing(follower_id: string, limit = 20, offset = 0) {
    return this.prisma.follow.findMany({
      where: { follower_id },
      orderBy: { created_at: 'desc' },
      take: limit,
      skip: offset,
    });
  }

  async countFollowersBatch(following_ids: string[]) {
    const counts = await this.prisma.follow.groupBy({
      by: ['following_id'],
      where: { following_id: { in: following_ids } },
      _count: { follower_id: true },
    });

    const result: Record<string, number> = {};
    following_ids.forEach((id) => (result[id] = 0));
    counts.forEach((c) => (result[c.following_id] = c._count.follower_id));
    return result;
  }

  async findFollowingIds(follower_id: string) {
    const items = await this.prisma.follow.findMany({
      where: { follower_id },
      select: { following_id: true },
    });
    return items.map((i) => i.following_id);
  }

  async findMutualFollows(user_id: string) {
    // A follows B AND B follows A
    // In SQL: SELECT following_id FROM follows WHERE follower_id = user_id AND following_id IN (SELECT follower_id FROM follows WHERE following_id = user_id)

    const following = await this.findFollowingIds(user_id);
    const followers = await this.prisma.follow.findMany({
      where: {
        following_id: user_id,
        follower_id: { in: following },
      },
      select: { follower_id: true },
    });

    return followers.map((f) => f.follower_id);
  }
}
