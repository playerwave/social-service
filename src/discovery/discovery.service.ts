import {
  Injectable,
  Logger,
  OnModuleInit,
  OnApplicationShutdown,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { lastValueFrom } from 'rxjs';

@Injectable()
export class DiscoveryService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(DiscoveryService.name);
  private readonly serviceName = 'Social Service';
  private readonly gatewayUrl =
    process.env.GATEWAY_URL || 'http://localhost:3000';

  constructor(private readonly httpService: HttpService) {}

  async onModuleInit() {
    this.logger.log('Registering with gateway...');
    await this.notifyGateway('up');
  }

  async onApplicationShutdown(signal?: string) {
    this.logger.log(
      `Received shutdown signal: ${signal}. Notifying gateway...`,
    );
    await this.notifyGateway('down');
  }

  private async notifyGateway(status: 'up' | 'down') {
    try {
      const url = `${this.gatewayUrl.replace(/\/$/, '')}/health/status`;
      await lastValueFrom(
        this.httpService.post(
          url,
          {
            serviceName: this.serviceName,
            status,
            timestamp: new Date().toISOString(),
          },
          { timeout: 5000 },
        ),
      );
      this.logger.log(`Successfully notified gateway: status=${status}`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to notify gateway: ${message}`);
    }
  }
}
