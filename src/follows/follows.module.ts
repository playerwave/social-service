import { Module } from '@nestjs/common';
import { FollowsService } from './follows.service';
import { FollowsRepository } from './follows.repository';
import { PrismaModule } from '../database/prisma.module';
import { FollowsController } from './follows.controller';

@Module({
  imports: [PrismaModule],
  controllers: [FollowsController],
  providers: [FollowsService, FollowsRepository],
  exports: [FollowsService, FollowsRepository],
})
export class FollowsModule {}
