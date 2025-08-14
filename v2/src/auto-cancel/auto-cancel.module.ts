import { Module } from '@nestjs/common';
import { AutoCancelService } from './auto-cancel.service';
import { DealsModule } from '../deals/deals.module';

@Module({
  imports: [DealsModule],
  providers: [AutoCancelService],
})
export class AutoCancelModule {}


