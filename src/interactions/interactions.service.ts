import { Injectable, Inject, Logger } from '@nestjs/common';
import { Knex } from 'knex';
import { UserInteraction, InteractionType, InteractionStats } from './entities/interaction.entity';
import { CreateInteractionDto, TrackReadDto, TrackViewDto } from './dto/create-interaction.dto';

@Injectable()
export class InteractionsService {
    private readonly logger = new Logger(InteractionsService.name);

    constructor(
        @Inject('KNEX_CONNECTION') private readonly knex: Knex,
    ) { }

    /**
     * Track a generic interaction
     */
    async trackInteraction(userId: string, dto: CreateInteractionDto): Promise<UserInteraction> {
        const [interaction] = await this.knex('user_interactions')
            .insert({
                user_id: userId,
                blog_id: dto.blog_id,
                interaction_type: dto.interaction_type,
                duration_seconds: dto.duration_seconds || null,
                scroll_depth: dto.scroll_depth || null,
                metadata: dto.metadata ? JSON.stringify(dto.metadata) : null,
            })
            .returning('*');

        this.logger.debug(`Tracked ${dto.interaction_type} for user ${userId} on blog ${dto.blog_id}`);
        return interaction;
    }

    /**
     * Track a view (when user opens a blog)
     */
    async trackView(userId: string | null, dto: TrackViewDto): Promise<UserInteraction | null> {
        // Allow anonymous views but don't store them (or store with null user_id based on requirements)
        if (!userId) {
            this.logger.debug(`Anonymous view on blog ${dto.blog_id}`);
            return null;
        }

        const [interaction] = await this.knex('user_interactions')
            .insert({
                user_id: userId,
                blog_id: dto.blog_id,
                interaction_type: InteractionType.VIEW,
                metadata: dto.metadata ? JSON.stringify(dto.metadata) : null,
            })
            .returning('*');

        return interaction;
    }

    /**
     * Track reading engagement (when user leaves or scrolls)
     */
    async trackRead(userId: string, dto: TrackReadDto): Promise<UserInteraction> {
        const [interaction] = await this.knex('user_interactions')
            .insert({
                user_id: userId,
                blog_id: dto.blog_id,
                interaction_type: InteractionType.READ,
                duration_seconds: dto.duration_seconds,
                scroll_depth: dto.scroll_depth,
            })
            .returning('*');

        this.logger.debug(`User ${userId} read blog ${dto.blog_id} for ${dto.duration_seconds}s, scrolled ${dto.scroll_depth}%`);
        return interaction;
    }

    /**
     * Track share
     */
    async trackShare(userId: string, blogId: string, platform?: string): Promise<UserInteraction> {
        const [interaction] = await this.knex('user_interactions')
            .insert({
                user_id: userId,
                blog_id: blogId,
                interaction_type: InteractionType.SHARE,
                metadata: platform ? JSON.stringify({ platform }) : null,
            })
            .returning('*');

        return interaction;
    }

    /**
     * Get interaction stats for a blog
     */
    async getBlogStats(blogId: string): Promise<InteractionStats> {
        const stats = await this.knex('user_interactions')
            .where({ blog_id: blogId })
            .select(
                this.knex.raw('COUNT(*) FILTER (WHERE interaction_type = ?) as total_views', [InteractionType.VIEW]),
                this.knex.raw('COUNT(*) FILTER (WHERE interaction_type = ?) as total_reads', [InteractionType.READ]),
                this.knex.raw('COUNT(*) FILTER (WHERE interaction_type = ?) as total_shares', [InteractionType.SHARE]),
                this.knex.raw('COALESCE(AVG(duration_seconds) FILTER (WHERE interaction_type = ?), 0) as avg_read_time', [InteractionType.READ]),
                this.knex.raw('COALESCE(AVG(scroll_depth) FILTER (WHERE interaction_type = ?), 0) as avg_scroll_depth', [InteractionType.READ]),
            )
            .first();

        return {
            blog_id: blogId,
            total_views: Number(stats?.total_views || 0),
            total_reads: Number(stats?.total_reads || 0),
            total_shares: Number(stats?.total_shares || 0),
            avg_read_time: Number(stats?.avg_read_time || 0),
            avg_scroll_depth: Number(stats?.avg_scroll_depth || 0),
        };
    }

    /**
     * Get batch stats for multiple blogs
     */
    async getBatchBlogStats(blogIds: string[]): Promise<Record<string, InteractionStats>> {
        if (!blogIds.length) return {};

        const results = await this.knex('user_interactions')
            .whereIn('blog_id', blogIds)
            .select(
                'blog_id',
                this.knex.raw('COUNT(*) FILTER (WHERE interaction_type = ?) as total_views', [InteractionType.VIEW]),
                this.knex.raw('COUNT(*) FILTER (WHERE interaction_type = ?) as total_reads', [InteractionType.READ]),
                this.knex.raw('COUNT(*) FILTER (WHERE interaction_type = ?) as total_shares', [InteractionType.SHARE]),
                this.knex.raw('COALESCE(AVG(duration_seconds) FILTER (WHERE interaction_type = ?), 0) as avg_read_time', [InteractionType.READ]),
                this.knex.raw('COALESCE(AVG(scroll_depth) FILTER (WHERE interaction_type = ?), 0) as avg_scroll_depth', [InteractionType.READ]),
            )
            .groupBy('blog_id');

        const statsMap: Record<string, InteractionStats> = {};

        for (const row of results) {
            statsMap[row.blog_id] = {
                blog_id: row.blog_id,
                total_views: Number(row.total_views || 0),
                total_reads: Number(row.total_reads || 0),
                total_shares: Number(row.total_shares || 0),
                avg_read_time: Number(row.avg_read_time || 0),
                avg_scroll_depth: Number(row.avg_scroll_depth || 0),
            };
        }

        // Fill in zeros for blogs with no interactions
        for (const id of blogIds) {
            if (!(id in statsMap)) {
                statsMap[id] = {
                    blog_id: id,
                    total_views: 0,
                    total_reads: 0,
                    total_shares: 0,
                    avg_read_time: 0,
                    avg_scroll_depth: 0,
                };
            }
        }

        return statsMap;
    }

    /**
     * Get user's recent interactions
     */
    async getUserInteractions(userId: string, limit = 50): Promise<UserInteraction[]> {
        return await this.knex('user_interactions')
            .where({ user_id: userId })
            .orderBy('created_at', 'desc')
            .limit(limit);
    }

    /**
     * Get blogs user has interacted with (for personalization)
     */
    async getUserInteractedBlogs(userId: string, limit = 100): Promise<string[]> {
        const results = await this.knex('user_interactions')
            .where({ user_id: userId })
            .select('blog_id')
            .max('created_at as latest')
            .groupBy('blog_id')
            .orderBy('latest', 'desc')
            .limit(limit);

        return results.map(r => r.blog_id);
    }

    /**
     * Get view count for a blog
     */
    async getViewCount(blogId: string): Promise<number> {
        const result = await this.knex('user_interactions')
            .where({ blog_id: blogId, interaction_type: InteractionType.VIEW })
            .count('id as count')
            .first();

        return Number(result?.count || 0);
    }
}
