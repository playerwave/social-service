import { Injectable, Inject, Logger, ConflictException, BadRequestException } from '@nestjs/common';
import { Knex } from 'knex';
import { Follow, FollowStats } from './entities/follow.entity';

@Injectable()
export class FollowsService {
    private readonly logger = new Logger(FollowsService.name);

    constructor(
        @Inject('KNEX_CONNECTION') private readonly knex: Knex,
    ) { }

    /**
     * Follow a user
     */
    async followUser(followerId: string, followingId: string): Promise<Follow> {
        if (followerId === followingId) {
            throw new BadRequestException('Cannot follow yourself');
        }

        try {
            const [follow] = await this.knex('follows')
                .insert({
                    follower_id: followerId,
                    following_id: followingId,
                })
                .returning('*');

            this.logger.log(`User ${followerId} followed ${followingId}`);
            return follow;
        } catch (error: any) {
            if (error.code === '23505') {
                throw new ConflictException('Already following this user');
            }
            throw error;
        }
    }

    /**
     * Unfollow a user
     */
    async unfollowUser(followerId: string, followingId: string): Promise<{ unfollowed: boolean }> {
        const deletedCount = await this.knex('follows')
            .where({ follower_id: followerId, following_id: followingId })
            .del();

        this.logger.log(`User ${followerId} unfollowed ${followingId}`);
        return { unfollowed: deletedCount > 0 };
    }

    /**
     * Toggle follow
     */
    async toggleFollow(followerId: string, followingId: string): Promise<{ following: boolean }> {
        const existing = await this.knex('follows')
            .where({ follower_id: followerId, following_id: followingId })
            .first();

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
        const follow = await this.knex('follows')
            .where({ follower_id: followerId, following_id: followingId })
            .first();

        return !!follow;
    }

    /**
     * Get user's followers
     */
    async getFollowers(userId: string, limit = 20, offset = 0): Promise<{ followers: Follow[]; total: number }> {
        const [followers, countResult] = await Promise.all([
            this.knex('follows')
                .where({ following_id: userId })
                .orderBy('created_at', 'desc')
                .limit(limit)
                .offset(offset),
            this.knex('follows')
                .where({ following_id: userId })
                .count('follower_id as count')
                .first(),
        ]);

        return {
            followers,
            total: Number(countResult?.count || 0),
        };
    }

    /**
     * Get users that a user is following
     */
    async getFollowing(userId: string, limit = 20, offset = 0): Promise<{ following: Follow[]; total: number }> {
        const [following, countResult] = await Promise.all([
            this.knex('follows')
                .where({ follower_id: userId })
                .orderBy('created_at', 'desc')
                .limit(limit)
                .offset(offset),
            this.knex('follows')
                .where({ follower_id: userId })
                .count('following_id as count')
                .first(),
        ]);

        return {
            following,
            total: Number(countResult?.count || 0),
        };
    }

    /**
     * Get follow stats for a user
     */
    async getFollowStats(userId: string): Promise<FollowStats> {
        const [followersResult, followingResult] = await Promise.all([
            this.knex('follows')
                .where({ following_id: userId })
                .count('follower_id as count')
                .first(),
            this.knex('follows')
                .where({ follower_id: userId })
                .count('following_id as count')
                .first(),
        ]);

        return {
            user_id: userId,
            followers_count: Number(followersResult?.count || 0),
            following_count: Number(followingResult?.count || 0),
        };
    }

    /**
     * Get follower IDs (useful for personalization)
     */
    async getFollowingIds(userId: string): Promise<string[]> {
        const results = await this.knex('follows')
            .where({ follower_id: userId })
            .select('following_id');

        return results.map(r => r.following_id);
    }

    /**
     * Get mutual follows (users who follow each other)
     */
    async getMutualFollows(userId: string): Promise<string[]> {
        const results = await this.knex('follows as f1')
            .join('follows as f2', function () {
                this.on('f1.follower_id', '=', 'f2.following_id')
                    .andOn('f1.following_id', '=', 'f2.follower_id');
            })
            .where('f1.follower_id', userId)
            .select('f1.following_id');

        return results.map(r => r.following_id);
    }

    /**
     * Get batch follower counts
     */
    async getBatchFollowerCounts(userIds: string[]): Promise<Record<string, number>> {
        if (!userIds.length) return {};

        const results = await this.knex('follows')
            .select('following_id')
            .count('follower_id as count')
            .whereIn('following_id', userIds)
            .groupBy('following_id');

        const counts: Record<string, number> = {};
        for (const row of results) {
            counts[row.following_id] = Number(row.count);
        }

        for (const id of userIds) {
            if (!(id in counts)) {
                counts[id] = 0;
            }
        }

        return counts;
    }
}
