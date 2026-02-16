import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // Pre-computed engagement stats for blogs (updated by cron job)
    await knex.schema.createTable('blog_engagement_stats', (table) => {
        table.uuid('blog_id').primary();

        // Engagement counts
        table.integer('total_views').defaultTo(0);
        table.integer('total_likes').defaultTo(0);
        table.integer('total_comments').defaultTo(0);
        table.integer('total_shares').defaultTo(0);
        table.integer('total_bookmarks').defaultTo(0);

        // Read engagement metrics
        table.bigInteger('total_read_time_seconds').defaultTo(0);
        table.decimal('avg_scroll_depth', 5, 2).defaultTo(0);
        table.integer('unique_readers').defaultTo(0);

        // Computed scores
        table.decimal('engagement_score', 10, 4).defaultTo(0);
        table.decimal('trending_score', 10, 4).defaultTo(0);
        table.decimal('quality_score', 10, 4).defaultTo(0);

        // Time-based metrics
        table.integer('views_last_24h').defaultTo(0);
        table.integer('views_last_7d').defaultTo(0);
        table.integer('likes_last_24h').defaultTo(0);
        table.integer('likes_last_7d').defaultTo(0);

        table.timestamp('last_updated').defaultTo(knex.fn.now());
        table.timestamp('created_at').defaultTo(knex.fn.now());
    });

    // Create indexes for faster queries
    await knex.schema.raw(`
    CREATE INDEX idx_blog_stats_engagement ON blog_engagement_stats (engagement_score DESC);
    CREATE INDEX idx_blog_stats_trending ON blog_engagement_stats (trending_score DESC);
    CREATE INDEX idx_blog_stats_quality ON blog_engagement_stats (quality_score DESC);
  `);
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTableIfExists('blog_engagement_stats');
}
