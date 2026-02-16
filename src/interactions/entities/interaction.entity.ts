export enum InteractionType {
    VIEW = 'view',
    READ = 'read',
    SHARE = 'share',
    CLICK = 'click',
}

export interface UserInteraction {
    id: string;
    user_id: string;
    blog_id: string;
    interaction_type: InteractionType;
    duration_seconds: number | null;
    scroll_depth: number | null;
    metadata: Record<string, any> | null;
    created_at: string;
}

export interface InteractionStats {
    blog_id: string;
    total_views: number;
    total_reads: number;
    total_shares: number;
    avg_read_time: number;
    avg_scroll_depth: number;
}
