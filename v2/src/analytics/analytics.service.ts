import { Injectable } from '@nestjs/common';
import mixpanel from 'mixpanel';

@Injectable()
export class AnalyticsService {
  private readonly mp: mixpanel.Mixpanel;

  constructor() {
    const token = process.env.MIXPANEL_TOKEN || '';
    this.mp = mixpanel.init(token);
  }

  track(event: string, props: Record<string, any> = {}) {
    this.mp.track(event || 'unknown_event', props);
  }
}


