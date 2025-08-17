import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { ReferralsService } from './referrals.service';
import { ReferralsController } from './referrals.controller';
import { MultiLevelReferralsService } from './multi-level-referrals.service';
import { WithdrawalRequestsService } from './withdrawal-requests.service';

@Module({
  imports: [DatabaseModule],
  providers: [ReferralsService, MultiLevelReferralsService, WithdrawalRequestsService],
  controllers: [ReferralsController],
  exports: [ReferralsService, MultiLevelReferralsService, WithdrawalRequestsService],
})
export class ReferralsModule {}


