import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { LikesModule } from './likes/likes.module';
import { CommentsModule } from './comments/comments.module';
import { InteractionsModule } from './interactions/interactions.module';
import { BookmarksModule } from './bookmarks/bookmarks.module';
import { FollowsModule } from './follows/follows.module';
import { AggregationModule } from './aggregation/aggregation.module';
import { RecommendationModule } from './recommendation/recommendation.module';

@Module({
  imports: [
    // Load environment variables
    ConfigModule.forRoot({
      envFilePath: '.env.development',
      isGlobal: true,
    }),

    // Enable scheduled tasks (cron jobs)
    ScheduleModule.forRoot(),

    // Database connection
    DatabaseModule,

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
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
