import { Module } from '@nestjs/common';
import { OperatorUpdate } from './operator.update';
import { SettingsModule } from '../settings/settings.module';
import { KeyboardsModule } from '../keyboards/keyboards.module';
import { DatabaseModule } from '../database/database.module';
import { DealsModule } from '../deals/deals.module';
import { ReferralEarningsModule } from '../referral-earnings/referral-earnings.module';
import { MenuModule } from '../menu/menu.module';

@Module({
  imports: [SettingsModule, KeyboardsModule, DatabaseModule, DealsModule, ReferralEarningsModule, MenuModule],
  providers: [OperatorUpdate],
})
export class OperatorModule {}


