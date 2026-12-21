import { describe, expect, it } from 'vitest';

import { isPhone, micsFrom, routeSound, speakerRoutesFrom, watchMicLoss } from './mic-devices';

describe('phones', () => {
  const nav = (userAgent: string, maxTouchPoints = 0) => ({ userAgent, maxTouchPoints });

  it('tells phones and tablets from computers', () => {
    expect(isPhone(nav('Mozilla/5.0 (Linux; Android 14; SM-G996B) Chrome/131.0 Mobile Safari/537.36', 5))).toBe(true);
    expect(isPhone(nav('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1', 5))).toBe(true);
    expect(isPhone(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', 5))).toBe(true);
    expect(isPhone(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15'))).toBe(false);
    expect(isPhone(nav('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36', 10))).toBe(false);
  });

  it("finds Chrome on Android's loudspeaker and earpiece routes", () => {
    expect(
      speakerRoutesFrom([
        { kind: 'audioinput', deviceId: 'default', label: 'Default' },
        { kind: 'audioinput', deviceId: 's', label: 'Speakerphone' },
        { kind: 'audioinput', deviceId: 'e', label: 'Headset earpiece' },
      ]),
    ).toEqual({ loud: 's', quiet: 'e' });
    expect(speakerRoutesFrom([{ kind: 'audioinput', deviceId: 'a1', label: 'MacBook Pro Microphone' }])).toBeNull();
    expect(speakerRoutesFrom([{ kind: 'audioinput', deviceId: 's', label: 'Speakerphone' }])).toBeNull();
  });

  it('reopens the old microphone when a route cannot be opened, and says when nothing can', async () => {
    const calls: unknown[] = [];
    const ok = { restartTrack: async (o?: unknown) => void calls.push(o) };
    expect(await routeSound(ok, 's')).toBe('done');
    expect(calls).toEqual([{ deviceId: { exact: 's' } }]);

    const refusesNew = {
      restartTrack: async (o?: unknown) => {
        if (o) throw new Error('refused');
      },
    };
    expect(await routeSound(refusesNew, 's')).toBe('kept');
    const dead = {
      restartTrack: async () => {
        throw new Error('gone');
      },
    };
    expect(await routeSound(dead, 's')).toBe('silent');
    expect(await routeSound({}, 's')).toBe('kept');
  });
});

describe('micsFrom', () => {
  it('keeps the microphones the browser names, once each', () => {
    expect(
      micsFrom([
        { kind: 'audioinput', deviceId: 'default', label: 'Default - MacBook Pro Microphone' },
        { kind: 'audioinput', deviceId: 'communications', label: 'Communications - Headset' },
        { kind: 'audioinput', deviceId: 'a1', label: 'MacBook Pro Microphone' },
        { kind: 'audioinput', deviceId: 'a1', label: 'MacBook Pro Microphone' },
        { kind: 'videoinput', deviceId: 'v1', label: 'FaceTime HD Camera' },
        { kind: 'audiooutput', deviceId: 's1', label: 'Speakers' },
        { kind: 'audioinput', deviceId: 'a2', label: ' Microsoft Teams Audio Device (Virtual) ' },
      ]),
    ).toEqual([
      { id: 'default', label: 'Default - MacBook Pro Microphone' },
      { id: 'a1', label: 'MacBook Pro Microphone' },
      { id: 'a2', label: 'Microsoft Teams Audio Device (Virtual)' },
    ]);
  });

  it('leaves out entries the browser is still hiding, and names unnamed ones', () => {
    expect(
      micsFrom([
        { kind: 'audioinput', deviceId: '', label: '' },
        { kind: 'audioinput', deviceId: 'a1', label: '' },
      ]),
    ).toEqual([{ id: 'a1', label: 'Microphone 1' }]);
  });
});

describe('watchMicLoss', () => {
  const fakeTrack = () => {
    const listeners = new Map<string, Array<() => void>>();
    return {
      on: (event: string, listener: () => void) => listeners.set(event, [...(listeners.get(event) ?? []), listener]),
      off: (event: string, listener: () => void) =>
        listeners.set(event, (listeners.get(event) ?? []).filter(l => l !== listener)),
      fire: (event: string) => [...(listeners.get(event) ?? [])].forEach(l => l()),
    };
  };

  it('says the call moved to the default microphone, or went silent, once per loss', () => {
    const track = fakeTrack();
    const told: string[] = [];
    watchMicLoss(track, outcome => told.push(outcome));
    // An ordinary mute or restart (the person's own) is not a loss.
    track.fire('muted');
    track.fire('restarted');
    expect(told).toEqual([]);
    track.fire('ended');
    track.fire('restarted');
    track.fire('restarted');
    expect(told).toEqual(['moved']);
    track.fire('ended');
    track.fire('muted');
    expect(told).toEqual(['moved', 'silent']);
  });

  it('stops when asked, and ignores a track without events', () => {
    const track = fakeTrack();
    const told: string[] = [];
    const stop = watchMicLoss(track, outcome => told.push(outcome));
    stop();
    track.fire('ended');
    track.fire('muted');
    expect(told).toEqual([]);
    expect(() => watchMicLoss({}, () => {})()).not.toThrow();
    expect(() => watchMicLoss(null, () => {})()).not.toThrow();
  });
});

describe('livekit-client', () => {
  it('still has the method our rooms switch off (lib/call/livekit-room.ts keepStartingDevices)', async () => {
    const { Room, TrackEvent } = await import('livekit-client');
    expect(typeof (Room.prototype as unknown as { selectDefaultDevices: unknown }).selectDefaultDevices).toBe('function');
    expect([TrackEvent.Ended, TrackEvent.Restarted, TrackEvent.Muted]).toEqual(['ended', 'restarted', 'muted']);
  });
});
