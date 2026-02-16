export interface Follow {
    follower_id: string;
    following_id: string;
    created_at: string;
}

export interface FollowWithUser extends Follow {
    user?: {
        id: string;
        name: string;
        avatar?: string;
    };
}

export interface FollowStats {
    user_id: string;
    followers_count: number;
    following_count: number;
}
