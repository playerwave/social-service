export interface Bookmark {
    id: string;
    user_id: string;
    blog_id: string;
    collection_name: string;
    created_at: string;
}

export interface BookmarkWithBlog extends Bookmark {
    blog?: {
        id: string;
        title: string;
        coverImage?: string;
    };
}
