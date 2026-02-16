import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    await knex.schema.createTable('likes', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('user_id').notNullable().index();
        table.uuid('blog_id').notNullable().index();
        table.timestamp('created_at').defaultTo(knex.fn.now());

        // Unique constraint: user can only like a blog once
        table.unique(['user_id', 'blog_id']);
    });

    // Create index for faster queries
    await knex.schema.raw(`
    CREATE INDEX idx_likes_blog_id_created_at ON likes (blog_id, created_at DESC);
  `);
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTableIfExists('likes');
}
