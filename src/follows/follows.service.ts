import {
  Injectable,
  Logger,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Follow, FollowStats } from './entities/follow.entity';
import { FollowsRepository } from './follows.repository';
import { Follow as PrismaFollow } from '@prisma/client';

@Injectable()
export class FollowsService {
  private readonly logger = new Logger(FollowsService.name);

  constructor(private readonly followsRepository: FollowsRepository) {}

  /**
   * Follow a user
   */
  async followUser(followerId: string, followingId: string): Promise<Follow> {
    if (followerId === followingId) {
      throw new BadRequestException('Cannot follow yourself');
    }

    try {
      const follow = await this.followsRepository.create({
        follower_id: followerId,
        following_id: followingId,
      });

      this.logger.log(`User ${followerId} followed ${followingId}`);
      return this.mapToEntity(follow);
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Already following this user');
      }
      throw error;
    }
  }

  /**
   * Unfollow a user
   */
  async unfollowUser(
    followerId: string,
    followingId: string,
  ): Promise<{ unfollowed: boolean }> {
    try {
      await this.followsRepository.delete(followerId, followingId);
      this.logger.log(`User ${followerId} unfollowed ${followingId}`);
      return { unfollowed: true };
    } catch (error) {
      this.logger.error(
        `User ${followerId} unfollow failed for ${followingId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return { unfollowed: false };
    }
  }

  /**
   * Toggle follow
   */
  async toggleFollow(
    followerId: string,
    followingId: string,
  ): Promise<{ following: boolean }> {
    const existing = await this.followsRepository.findUnique(
      followerId,
      followingId,
    );

    if (existing) {
      await this.unfollowUser(followerId, followingId);
      return { following: false };
    } else {
      await this.followUser(followerId, followingId);
      return { following: true };
    }
  }

  /**
   * Check if user is following another user
   */
  async isFollowing(followerId: string, followingId: string): Promise<boolean> {
    const follow = await this.followsRepository.findUnique(
      followerId,
      followingId,
    );
    return !!follow;
  }

  /**
   * Get user's followers
   */
  async getFollowers(
    userId: string,
    limit = 20,
    offset = 0,
  ): Promise<{ followers: Follow[]; total: number }> {
    const [followers, total] = await Promise.all([
      this.followsRepository.getFollowers(userId, limit, offset),
      this.followsRepository.countFollowers(userId),
    ]);

    return {
      followers: followers.map((f) => this.mapToEntity(f)),
      total,
    };
  }

  /**
   * Get users that a user is following
   */
  async getFollowing(
    userId: string,
    limit = 20,
    offset = 0,
  ): Promise<{ following: Follow[]; total: number }> {
    const [following, total] = await Promise.all([
      this.followsRepository.getFollowing(userId, limit, offset),
      this.followsRepository.countFollowing(userId),
    ]);

    return {
      following: following.map((f) => this.mapToEntity(f)),
      total,
    };
  }

  /**
   * Get follow stats for a user
   */
  async getFollowStats(userId: string): Promise<FollowStats> {
    const [followersCount, followingCount] = await Promise.all([
      this.followsRepository.countFollowers(userId),
      this.followsRepository.countFollowing(userId),
    ]);

    return {
      user_id: userId,
      followers_count: followersCount,
      following_count: followingCount,
    };
  }

  async getFollowingIds(userId: string): Promise<string[]> {
    return this.followsRepository.findFollowingIds(userId);
  }

  async getMutualFollows(userId: string): Promise<string[]> {
    return this.followsRepository.findMutualFollows(userId);
  }

  async getBatchFollowerCounts(
    userIds: string[],
  ): Promise<Record<string, number>> {
    return this.followsRepository.countFollowersBatch(userIds);
  }

  private mapToEntity(data: PrismaFollow): Follow {
    return {
      follower_id: data.follower_id,
      following_id: data.following_id,
      created_at: data.created_at?.toISOString() || '',
    };
  }
}
