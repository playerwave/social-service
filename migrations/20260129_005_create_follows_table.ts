import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // Follows Table - users can follow other users/authors
    await knex.schema.createTable('follows', (table) => {
        table.uuid('follower_id').notNullable().index(); // User who is following
        table.uuid('following_id').notNullable().index(); // User being followed
        table.timestamp('created_at').defaultTo(knex.fn.now());

        // Composite primary key
        table.primary(['follower_id', 'following_id']);
    });

    // Create indexes for faster queries
    await knex.schema.raw(`
    CREATE INDEX idx_follows_follower_created ON follows (follower_id, created_at DESC);
    CREATE INDEX idx_follows_following_created ON follows (following_id, created_at DESC);
  `);
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTableIfExists('follows');
}
