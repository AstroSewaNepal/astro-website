import { describe, expect, it } from 'vitest';

import { liveCallBlockMessage } from '@/lib/call/live-block';

describe('consultation call blocked by a live stream', () => {
  it('tells the astrologer hosting a stream to end the stream', () => {
    expect(liveCallBlockMessage('host')).toBe("You're live streaming. End your live stream before starting a consultation call.");
  });

  it('tells the caller in a stream to end the live call', () => {
    expect(liveCallBlockMessage('caller')).toBe("You're in a live call. End the live call before starting a consultation call.");
  });
});
