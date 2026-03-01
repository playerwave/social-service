import { Module, forwardRef } from '@nestjs/common';
import { RecommendationService } from './recommendation.service';
import { UserPreferencesRepository } from './user-preferences.repository';
import { PrismaModule } from '../database/prisma.module';
import { RecommendationController } from './recommendation.controller';

import { AggregationModule } from '../aggregation/aggregation.module';

@Module({
  imports: [PrismaModule, forwardRef(() => AggregationModule)],
  controllers: [RecommendationController],
  providers: [RecommendationService, UserPreferencesRepository],
  exports: [RecommendationService, UserPreferencesRepository],
})
export class RecommendationModule {}
