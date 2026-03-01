import { Module } from '@nestjs/common';
import { LikesService } from './likes.service';
import { LikesRepository } from './likes.repository';
import { PrismaModule } from '../database/prisma.module';
import { LikesController } from './likes.controller';

@Module({
  imports: [PrismaModule],
  controllers: [LikesController],
  providers: [LikesService, LikesRepository],
  exports: [LikesService, LikesRepository],
})
export class LikesModule {}
