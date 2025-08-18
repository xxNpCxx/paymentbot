import { Module } from '@nestjs/common';
import { TelegrafModule } from 'nestjs-telegraf';
import { session } from 'telegraf';
import { BotUpdate } from './updates/bot.update';
import { HealthController } from './health.controller';
import { DatabaseModule } from './database/database.module';
import { SettingsModule } from './settings/settings.module';
import { UsersModule } from './users/users.module';
import { DealsModule } from './deals/deals.module';
import { ReferralsModule } from './referrals/referrals.module';
import { ReferralEarningsModule } from './referral-earnings/referral-earnings.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AutoCancelModule } from './auto-cancel/auto-cancel.module';
import { ReferralUpdate } from './updates/referral.update';
import { KeyboardsModule } from './keyboards/keyboards.module';
import { MenuModule } from './menu/menu.module';
import { OperatorModule } from './operator/operator.module';
import { PricingModule } from './pricing/pricing.module';
import { RedisModule } from './redis/redis.module';
import { DealsUpdate } from './updates/deals.update';
import { BuyUpdate } from './updates/buy.update';
import { MenuUpdate } from './updates/menu.update';
import { AdminUpdate } from './updates/admin.update';
import { WithdrawalRequestScene } from './referrals/withdrawal-request.scene';
import { AdminReferralSettingsScene } from './referrals/admin-referral-settings.scene';
import { LoggerModule } from './logger/logger.module';

@Module({
  imports: [
    LoggerModule,
    DatabaseModule,
    SettingsModule,
    UsersModule,
    DealsModule,
    ReferralsModule,
    ReferralEarningsModule,
    AnalyticsModule,
    AutoCancelModule,
    KeyboardsModule,
    MenuModule,
    OperatorModule,
    RedisModule,
    PricingModule,
    TelegrafModule.forRoot({
      token: process.env.BOT_TOKEN || '',
      launchOptions: {
        webhook: {
          domain:
            process.env.RENDER_EXTERNAL_URL || process.env.WEBHOOK_URL || '',
          hookPath: '/webhook',
        },
      },
      middlewares: [session()],
    }),
  ],
  providers: [BotUpdate, ReferralUpdate, DealsUpdate, BuyUpdate, MenuUpdate, AdminUpdate],
  controllers: [HealthController],
})
export class AppModule {}
