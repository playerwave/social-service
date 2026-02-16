import type { Knex } from "knex";
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '.env.development') });

const config: { [key: string]: Knex.Config } = {
  development: {
    client: process.env.CLIENT || 'postgresql',
    connection: {
      host: process.env.HOST,
      port: Number(process.env.DB_PORT),
      database: process.env.DATABASE_NAME,
      user: process.env.USERNAME,
      password: process.env.PASSWORD
    },
    pool: {
      min: 2,
      max: 10
    },
    migrations: {
      tableName: "knex_migrations",
      directory: "./migrations"
    }
  },

  staging: {
    client: "postgresql",
    connection: {
      database: process.env.DATABASE_NAME,
      user: process.env.USERNAME,
      password: process.env.PASSWORD
    },
    pool: {
      min: 2,
      max: 10
    },
    migrations: {
      tableName: "knex_migrations"
    }
  },

  production: {
    client: "postgresql",
    connection: {
      database: process.env.DATABASE_NAME,
      user: process.env.USERNAME,
      password: process.env.PASSWORD
    },
    pool: {
      min: 2,
      max: 10
    },
    migrations: {
      tableName: "knex_migrations"
    }
  }
};

module.exports = config;
