export interface Comment {
    id: string;
    user_id: string;
    blog_id: string;
    parent_id: string | null;
    content: string;
    created_at: string;
    updated_at: string;
}

export interface CommentWithUser extends Comment {
    user?: {
        id: string;
        name: string;
        avatar?: string;
    };
}

export interface CommentWithReplies extends CommentWithUser {
    replies?: CommentWithReplies[];
}
