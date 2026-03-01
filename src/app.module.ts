import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { LikesModule } from './likes/likes.module';
import { CommentsModule } from './comments/comments.module';
import { InteractionsModule } from './interactions/interactions.module';
import { BookmarksModule } from './bookmarks/bookmarks.module';
import { FollowsModule } from './follows/follows.module';
import { AggregationModule } from './aggregation/aggregation.module';
import { RecommendationModule } from './recommendation/recommendation.module';
import { HealthModule } from './health/health.module';
import { DiscoveryModule } from './discovery/discovery.module';
import { LoggerModule } from 'nestjs-pino';

@Module({
  imports: [
    // Configure Pino Logger
    LoggerModule.forRoot({
      pinoHttp: {
        transport:
          process.env.NODE_ENV !== 'production'
            ? { target: 'pino-pretty', options: { colorize: true } }
            : undefined,
        level: process.env.NODE_ENV !== 'production' ? 'debug' : 'info',
      },
    }),
    // Load environment variables
    ConfigModule.forRoot({
      envFilePath: '.env.development',
      isGlobal: true,
    }),

    // Enable scheduled tasks (cron jobs)
    ScheduleModule.forRoot(),

    // Database connection

    // Phase 1: Core social features
    LikesModule,
    CommentsModule,

    // Phase 2: User tracking & engagement
    InteractionsModule,
    BookmarksModule,
    FollowsModule,

    // Phase 3: Aggregation & Recommendations
    AggregationModule,
    RecommendationModule,

    // Health & Service Discovery
    HealthModule,
    DiscoveryModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
