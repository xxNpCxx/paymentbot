import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { SettingsModule } from '../settings/settings.module';
import { ReferralEarningsService } from './referral-earnings.service';

@Module({
  imports: [DatabaseModule, SettingsModule],
  providers: [ReferralEarningsService],
  exports: [ReferralEarningsService],
})
export class ReferralEarningsModule {}


