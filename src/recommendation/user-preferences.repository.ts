import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class UserPreferencesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByUserId(user_id: string) {
    return this.prisma.userPreference.findUnique({
      where: { user_id },
    });
  }

  async upsert(
    user_id: string,
    data: Prisma.UserPreferenceUncheckedUpdateInput,
  ) {
    return this.prisma.userPreference.upsert({
      where: { user_id },
      create: {
        ...(data as Prisma.UserPreferenceUncheckedCreateInput),
        user_id,
      },
      update: data,
    });
  }
}
