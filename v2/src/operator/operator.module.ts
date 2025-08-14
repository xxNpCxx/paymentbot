import { Module } from '@nestjs/common';
import { OperatorUpdate } from './operator.update';
import { SettingsModule } from '../settings/settings.module';
import { KeyboardsModule } from '../keyboards/keyboards.module';

@Module({
  imports: [SettingsModule, KeyboardsModule],
  providers: [OperatorUpdate],
})
export class OperatorModule {}


