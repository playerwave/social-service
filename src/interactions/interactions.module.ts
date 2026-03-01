import { Module } from '@nestjs/common';
import { InteractionsRepository } from './interactions.repository';
import { PrismaModule } from '../database/prisma.module';
import { InteractionsController } from './interactions.controller';
import { InteractionsService } from './interactions.service';

@Module({
  imports: [PrismaModule],
  controllers: [InteractionsController],
  providers: [InteractionsService, InteractionsRepository],
  exports: [InteractionsService, InteractionsRepository],
})
export class InteractionsModule {}
