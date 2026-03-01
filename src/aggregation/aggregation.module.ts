import { Module, forwardRef } from '@nestjs/common';
import { AggregationService } from './aggregation.service';
import { AggregationRepository } from './aggregation.repository';
import { PrismaModule } from '../database/prisma.module';
import { AggregationController } from './aggregation.controller';
import { LikesModule } from '../likes/likes.module';
import { CommentsModule } from '../comments/comments.module';
import { BookmarksModule } from '../bookmarks/bookmarks.module';
import { InteractionsModule } from '../interactions/interactions.module';
import { RecommendationModule } from '../recommendation/recommendation.module';

@Module({
  imports: [
    PrismaModule,
    LikesModule,
    CommentsModule,
    BookmarksModule,
    InteractionsModule,
    forwardRef(() => RecommendationModule),
  ],
  controllers: [AggregationController],
  providers: [AggregationService, AggregationRepository],
  exports: [AggregationService, AggregationRepository],
})
export class AggregationModule {}
