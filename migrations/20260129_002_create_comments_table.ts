import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    await knex.schema.createTable('comments', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('user_id').notNullable().index();
        table.uuid('blog_id').notNullable().index();
        table.uuid('parent_id').nullable().index(); // For nested replies
        table.text('content').notNullable();
        table.timestamp('created_at').defaultTo(knex.fn.now());
        table.timestamp('updated_at').defaultTo(knex.fn.now());

        // Self-referencing foreign key for nested comments
        table.foreign('parent_id').references('id').inTable('comments').onDelete('CASCADE');
    });

    // Create indexes for faster queries
    await knex.schema.raw(`
    CREATE INDEX idx_comments_blog_id_created_at ON comments (blog_id, created_at DESC);
    CREATE INDEX idx_comments_parent_id ON comments (parent_id);
  `);
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTableIfExists('comments');
}
