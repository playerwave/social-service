export interface BlogEngagementStats {
    blog_id: string;
    total_views: number;
    total_likes: number;
    total_comments: number;
    total_shares: number;
    total_bookmarks: number;
    total_read_time_seconds: number;
    avg_scroll_depth: number;
    unique_readers: number;
    engagement_score: number;
    trending_score: number;
    quality_score: number;
    views_last_24h: number;
    views_last_7d: number;
    likes_last_24h: number;
    likes_last_7d: number;
    last_updated: string;
}

export interface UserPreferences {
    user_id: string;
    tag_weights: Record<string, number>;
    author_weights: Record<string, number>;
    avg_read_time_seconds: number;
    avg_scroll_depth: number;
    total_blogs_read: number;
    total_likes_given: number;
    total_comments_made: number;
    total_bookmarks: number;
    preferred_content_length: 'short' | 'medium' | 'long';
    last_active: string;
    active_hours: Record<string, number>;
}
