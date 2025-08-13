import { Module } from '@nestjs/common';
import { TelegrafModule } from 'nestjs-telegraf';
import { BotUpdate } from './updates/bot.update';
import { HealthController } from './health.controller';

@Module({
  imports: [
    TelegrafModule.forRoot({
      token: process.env.BOT_TOKEN || '',
      launchOptions: {
        webhook: {
          domain:
            process.env.WEBHOOK_URL || process.env.RENDER_EXTERNAL_URL || '',
          hookPath: '/webhook',
        },
      },
    }),
  ],
  providers: [BotUpdate],
  controllers: [HealthController],
})
export class AppModule {}
