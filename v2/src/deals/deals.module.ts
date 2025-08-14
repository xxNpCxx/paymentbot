import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { ReferralEarningsModule } from '../referral-earnings/referral-earnings.module';
import { DealsService } from './deals.service';

@Module({
  imports: [DatabaseModule, ReferralEarningsModule],
  providers: [DealsService],
  exports: [DealsService],
})
export class DealsModule {}


