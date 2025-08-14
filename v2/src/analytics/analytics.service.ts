import { Injectable } from '@nestjs/common';

@Injectable()
export class AnalyticsService {
  // Stub analytics; Mixpanel removed
  track(_event: string, _props: Record<string, any> = {}) {
    return;
  }
}


