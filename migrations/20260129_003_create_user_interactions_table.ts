import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // User Interactions Table - tracks all user engagement with blogs
    await knex.schema.createTable('user_interactions', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('user_id').notNullable().index();
        table.uuid('blog_id').notNullable().index();

        // Interaction type: 'view', 'read', 'share', 'click'
        table.string('interaction_type', 50).notNullable();

        // For tracking read engagement
        table.integer('duration_seconds').nullable(); // Time spent reading
        table.decimal('scroll_depth', 5, 2).nullable(); // 0-100% how far user scrolled

        // Additional metadata
        table.jsonb('metadata').nullable(); // Device, referrer, etc.

        table.timestamp('created_at').defaultTo(knex.fn.now());
    });

    // Create indexes for faster analytics queries
    await knex.schema.raw(`
    CREATE INDEX idx_user_interactions_type ON user_interactions (interaction_type);
    CREATE INDEX idx_user_interactions_blog_created ON user_interactions (blog_id, created_at DESC);
    CREATE INDEX idx_user_interactions_user_created ON user_interactions (user_id, created_at DESC);
  `);
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTableIfExists('user_interactions');
}
