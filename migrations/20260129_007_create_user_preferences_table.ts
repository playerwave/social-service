import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // User preferences for personalization (learned from behavior)
    await knex.schema.createTable('user_preferences', (table) => {
        table.uuid('user_id').primary();

        // Tag/Category preferences (JSON: { "tagName": weight })
        table.jsonb('tag_weights').defaultTo('{}');

        // Author preferences (JSON: { "authorId": weight })
        table.jsonb('author_weights').defaultTo('{}');

        // Reading behavior
        table.integer('avg_read_time_seconds').defaultTo(0);
        table.decimal('avg_scroll_depth', 5, 2).defaultTo(0);
        table.integer('total_blogs_read').defaultTo(0);

        // Engagement patterns
        table.integer('total_likes_given').defaultTo(0);
        table.integer('total_comments_made').defaultTo(0);
        table.integer('total_bookmarks').defaultTo(0);

        // Preferred content length
        table.string('preferred_content_length', 20).defaultTo('medium'); // 'short', 'medium', 'long'

        // Activity patterns
        table.timestamp('last_active').defaultTo(knex.fn.now());
        table.jsonb('active_hours').defaultTo('{}'); // { "hour": count }

        table.timestamp('updated_at').defaultTo(knex.fn.now());
        table.timestamp('created_at').defaultTo(knex.fn.now());
    });

    // Create index for active users
    await knex.schema.raw(`
    CREATE INDEX idx_user_prefs_last_active ON user_preferences (last_active DESC);
  `);
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTableIfExists('user_preferences');
}
