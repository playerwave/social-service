import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  return knex.schema.alterTable('bookmarks', (table) => {
    table.uuid('collection_id').nullable().index();
  });
}

export async function down(knex: Knex): Promise<void> {
  return knex.schema.alterTable('bookmarks', (table) => {
    table.dropColumn('collection_id');
  });
}
