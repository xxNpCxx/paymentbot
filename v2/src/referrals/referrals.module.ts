import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { ReferralsService } from './referrals.service';

@Module({
  imports: [DatabaseModule],
  providers: [ReferralsService],
  exports: [ReferralsService],
})
export class ReferralsModule {}


