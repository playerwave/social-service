import {
    Controller,
    Post,
    Delete,
    Get,
    Body,
    Param,
    Query,
    Headers,
    HttpCode,
    HttpStatus,
    BadRequestException,
} from '@nestjs/common';
import { FollowsService } from './follows.service';
import { FollowUserDto } from './dto/follow-user.dto';

@Controller('follows')
export class FollowsController {
    constructor(private readonly followsService: FollowsService) { }

    /**
     * Follow a user
     * POST /follows
     */
    @Post()
    @HttpCode(HttpStatus.CREATED)
    async followUser(
        @Body() followUserDto: FollowUserDto,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            throw new BadRequestException('User ID is required');
        }
        const follow = await this.followsService.followUser(userId, followUserDto.user_id);
        return { success: true, data: follow };
    }

    /**
     * Toggle follow
     * POST /follows/toggle
     */
    @Post('toggle')
    @HttpCode(HttpStatus.OK)
    async toggleFollow(
        @Body() followUserDto: FollowUserDto,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            throw new BadRequestException('User ID is required');
        }
        const result = await this.followsService.toggleFollow(userId, followUserDto.user_id);
        return { success: true, data: result };
    }

    /**
     * Unfollow a user
     * DELETE /follows/:userId
     */
    @Delete(':userId')
    @HttpCode(HttpStatus.OK)
    async unfollowUser(
        @Param('userId') targetUserId: string,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            throw new BadRequestException('User ID is required');
        }
        const result = await this.followsService.unfollowUser(userId, targetUserId);
        return { success: true, data: result };
    }

    /**
     * Check if following a user
     * GET /follows/check/:userId
     */
    @Get('check/:userId')
    async isFollowing(
        @Param('userId') targetUserId: string,
        @Headers('x-user-id') userId: string,
    ) {
        if (!userId) {
            return { success: true, data: { following: false } };
        }
        const following = await this.followsService.isFollowing(userId, targetUserId);
        return { success: true, data: { following } };
    }

    /**
     * Get user's followers
     * GET /follows/:userId/followers
     */
    @Get(':userId/followers')
    async getFollowers(
        @Param('userId') userId: string,
        @Query('limit') limit?: string,
        @Query('offset') offset?: string,
    ) {
        const result = await this.followsService.getFollowers(
            userId,
            Number(limit) || 20,
            Number(offset) || 0,
        );
        return { success: true, data: result };
    }

    /**
     * Get users that a user is following
     * GET /follows/:userId/following
     */
    @Get(':userId/following')
    async getFollowing(
        @Param('userId') userId: string,
        @Query('limit') limit?: string,
        @Query('offset') offset?: string,
    ) {
        const result = await this.followsService.getFollowing(
            userId,
            Number(limit) || 20,
            Number(offset) || 0,
        );
        return { success: true, data: result };
    }

    /**
     * Get follow stats for a user
     * GET /follows/:userId/stats
     */
    @Get(':userId/stats')
    async getFollowStats(@Param('userId') userId: string) {
        const stats = await this.followsService.getFollowStats(userId);
        return { success: true, data: stats };
    }

    /**
     * Get following IDs
     * GET /follows/:userId/following/ids
     */
    @Get(':userId/following/ids')
    async getFollowingIds(@Param('userId') userId: string) {
        const ids = await this.followsService.getFollowingIds(userId);
        return { success: true, data: ids };
    }

    /**
     * Get mutual follows
     * GET /follows/:userId/mutual
     */
    @Get(':userId/mutual')
    async getMutualFollows(@Param('userId') userId: string) {
        const mutuals = await this.followsService.getMutualFollows(userId);
        return { success: true, data: mutuals };
    }

    /**
     * Get batch follower counts
     * GET /follows/batch?userIds=id1,id2,id3
     */
    @Get('batch')
    async getBatchCounts(@Query('userIds') userIdsStr: string) {
        if (!userIdsStr) {
            return { success: true, data: {} };
        }
        const userIds = userIdsStr.split(',').filter(Boolean);
        const counts = await this.followsService.getBatchFollowerCounts(userIds);
        return { success: true, data: counts };
    }
}
