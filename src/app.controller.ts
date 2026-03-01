import { Controller, Get, OnModuleInit, Logger } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController implements OnModuleInit {
  private readonly logger = new Logger(AppController.name);

  constructor(private readonly appService: AppService) {}

  onModuleInit() {
    this.logger.log('AppController is ready');
  }

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
