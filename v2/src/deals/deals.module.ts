import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { DealsService } from './deals.service';

@Module({
  imports: [DatabaseModule],
  providers: [DealsService],
  exports: [DealsService],
})
export class DealsModule {}


