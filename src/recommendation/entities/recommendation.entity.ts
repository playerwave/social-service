export interface RecommendedBlog {
    blog_id: string;
    score: number;
    reason: string;
}

export interface RecommendationQuery {
    limit?: number;
    offset?: number;
    exclude_blog_ids?: string[];
}

export interface TrendingQuery {
    period: '24h' | '7d' | '30d';
    limit?: number;
}

export interface PersonalizedFeedQuery {
    limit?: number;
    offset?: number;
    include_following?: boolean;
    include_trending?: boolean;
    include_similar?: boolean;
}
