export interface Like {
    id: string;
    user_id: string;
    blog_id: string;
    created_at: string;
}

export interface LikeWithUser extends Like {
    user?: {
        id: string;
        name: string;
        avatar?: string;
    };
}
