import { Module, Global } from '@nestjs/common';
import knex from 'knex';

@Global()
@Module({
    providers: [
        {
            provide: 'KNEX_CONNECTION',
            useFactory: async () => {
                return knex({
                    client: process.env.CLIENT || 'postgresql',
                    connection: {
                        host: process.env.HOST,
                        port: Number(process.env.DB_PORT),
                        user: process.env.USERNAME,
                        password: process.env.PASSWORD,
                        database: process.env.DATABASE_NAME,
                    },
                });
            },
        },
    ],
    exports: ['KNEX_CONNECTION'],
})
export class DatabaseModule { }
