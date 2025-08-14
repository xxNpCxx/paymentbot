import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { SettingsService } from './settings.service';

// Output log for module initialization
console.log('[SettingsModule] Инициализация модуля настроек');

@Module({
  imports: [DatabaseModule],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}


