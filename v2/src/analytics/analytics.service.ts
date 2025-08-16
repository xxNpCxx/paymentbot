import { Injectable } from '@nestjs/common';

@Injectable()
export class AnalyticsService {
  // Stub analytics; Mixpanel removed
  track(): void {
    // Stub implementation - no parameters needed
    return;
  }
}


