import { Controller, Get, Param } from '@nestjs/common';
import { ReferralsService } from './referrals.service';

@Controller('referrals')
export class ReferralsController {
  constructor(private readonly referrals: ReferralsService) {}

  @Get(':id/count')
  getCount(@Param('id') id: string): Promise<number> {
    return this.referrals.getReferralCount(Number(id));
  }
}


