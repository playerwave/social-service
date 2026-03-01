import { Injectable, Logger } from '@nestjs/common';
import { InteractionsRepository } from './interactions.repository';
import {
  CreateInteractionDto,
  TrackReadDto,
  TrackViewDto,
} from './dto/create-interaction.dto';
import {
  UserInteraction,
  InteractionType,
} from './entities/interaction.entity';
import { Prisma, UserInteraction as PrismaInteraction } from '@prisma/client';

@Injectable()
export class InteractionsService {
  private readonly logger = new Logger(InteractionsService.name);

  constructor(
    private readonly interactionsRepository: InteractionsRepository,
  ) {}

  /**
   * Track a new user interaction with a blog post
   */
  async trackInteraction(
    userId: string | null,
    dto: CreateInteractionDto,
  ): Promise<UserInteraction> {
    const interaction = await this.interactionsRepository.create({
      user_id: userId || 'anonymous',
      blog_id: dto.blog_id,
      interaction_type: dto.interaction_type as string,
      duration_seconds: dto.duration_seconds || null,
      scroll_depth: dto.scroll_depth
        ? new Prisma.Decimal(dto.scroll_depth)
        : null,
      metadata: (dto.metadata as Prisma.InputJsonValue) || undefined,
    });

    this.logger.debug(
      `Tracked ${dto.interaction_type} for user ${userId} on blog ${dto.blog_id}`,
    );
    return this.mapToEntity(interaction);
  }

  /**
   * Track a view
   */
  async trackView(
    userId: string | null,
    dto: TrackViewDto,
  ): Promise<UserInteraction> {
    return this.trackInteraction(userId, {
      blog_id: dto.blog_id,
      interaction_type: InteractionType.VIEW,
      metadata: dto.metadata,
    });
  }

  /**
   * Track reading engagement
   */
  async trackRead(userId: string, dto: TrackReadDto): Promise<UserInteraction> {
    return this.trackInteraction(userId, {
      blog_id: dto.blog_id,
      interaction_type: InteractionType.READ,
      duration_seconds: dto.duration_seconds,
      scroll_depth: dto.scroll_depth,
      metadata: { scroll_depth: dto.scroll_depth },
    });
  }

  /**
   * Track share
   */
  async trackShare(
    userId: string,
    blogId: string,
    platform?: string,
  ): Promise<UserInteraction> {
    return this.trackInteraction(userId, {
      blog_id: blogId,
      interaction_type: InteractionType.SHARE,
      metadata: { platform },
    });
  }

  /**
   * Get interactions for a specific user
   */
  async getUserInteractions(
    userId: string,
    limit = 20,
    offset = 0,
  ): Promise<UserInteraction[]> {
    const interactions = await this.interactionsRepository.findByUserId(
      userId,
      limit,
      offset,
    );
    return interactions.map((i) => this.mapToEntity(i));
  }

  /**
   * Get interactions for a specific blog
   */
  async getBlogInteractions(
    blogId: string,
    limit = 20,
    offset = 0,
  ): Promise<UserInteraction[]> {
    const interactions = await this.interactionsRepository.findByBlogId(
      blogId,
      limit,
      offset,
    );
    return interactions.map((i) => this.mapToEntity(i));
  }

  /**
   * Get interaction statistics for a specific blog
   */
  async getBlogStats(blogId: string): Promise<Record<string, number>> {
    const types = ['view', 'share', 'read'];
    const stats: Record<string, number> = {};

    await Promise.all(
      types.map(async (type) => {
        stats[type] = await this.interactionsRepository.countByBlogIdAndType(
          blogId,
          type,
        );
      }),
    );

    return stats;
  }

  /**
   * Get batch stats for multiple blogs
   */
  async getBatchBlogStats(
    blogIds: string[],
  ): Promise<Record<string, Record<string, number>>> {
    return this.interactionsRepository.getBatchStats(blogIds);
  }

  /**
   * Get view count for a blog
   */
  async getViewCount(blogId: string): Promise<number> {
    return this.interactionsRepository.countByBlogIdAndType(blogId, 'view');
  }

  /**
   * Get blogs user has interacted with
   */
  async getUserInteractedBlogs(userId: string, limit = 100): Promise<string[]> {
    return this.interactionsRepository.findUserInteractedBlogIds(userId, limit);
  }

  /**
   * Get unique readers count for a blog
   */
  async getUniqueReaders(blogId: string): Promise<number> {
    return this.interactionsRepository.countUniqueReadersByBlogId(blogId);
  }

  private mapToEntity(data: PrismaInteraction): UserInteraction {
    return {
      id: data.id,
      user_id: data.user_id,
      blog_id: data.blog_id,
      interaction_type: data.interaction_type as InteractionType,
      duration_seconds: data.duration_seconds,
      scroll_depth: data.scroll_depth ? Number(data.scroll_depth) : null,
      metadata: data.metadata as Record<string, unknown> | null,
      created_at: data.created_at?.toISOString() || '',
    };
  }
}
