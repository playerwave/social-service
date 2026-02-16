import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // Bookmarks Table - users can save blogs for later
    await knex.schema.createTable('bookmarks', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('user_id').notNullable().index();
        table.uuid('blog_id').notNullable().index();

        // Optional: organize bookmarks into collections
        table.string('collection_name', 100).nullable().defaultTo('default');

        table.timestamp('created_at').defaultTo(knex.fn.now());

        // Unique constraint: user can only bookmark a blog once
        table.unique(['user_id', 'blog_id']);
    });

    // Create index for faster queries
    await knex.schema.raw(`
    CREATE INDEX idx_bookmarks_user_collection ON bookmarks (user_id, collection_name);
    CREATE INDEX idx_bookmarks_blog_created ON bookmarks (blog_id, created_at DESC);
  `);
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTableIfExists('bookmarks');
}
