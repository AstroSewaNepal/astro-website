// The real LiveKit room for CallSession and LiveSession. livekit-client is browser-only and large, so it is imported
// here, on demand, when a call or a live stream starts: it stays out of the server bundle (Cloudflare Worker size)
// and other pages.

import type { CallRoom } from '@/lib/call/session';
import type { LiveLocalTrack, LiveRoom } from '@/lib/live/session';

type TestHooks = {
  __callTestRoom?: () => CallRoom;
  __liveTestRoom?: () => LiveRoom;
  __liveTestTracks?: () => LiveLocalTrack[];
};

// Development builds only (removed from production): browser tests hand in fake rooms to look at the screens
// without LiveKit.
const hooks = (): TestHooks => (process.env.NODE_ENV !== 'production' ? (globalThis as TestHooks) : {});

// LiveKit by default hangs up on the browser's "beforeunload", which fires when a reload or tab close is only being
// asked about ("Leave page? / Stay on page"): the call or stream was gone before the question was answered, also
// after "Stay". Ours leave on "pagehide" instead (call-overlay, live-host-provider, live-viewer-provider), which
// fires only once the page really goes.
const STAY_ON_LEAVE_QUESTION = { disconnectOnPageLeave: false } as const;

/**
 * A call keeps the microphone, speaker and camera it started with (Rabin, 2026-12-21). LiveKit otherwise moves
 * them by itself whenever a device is plugged in or removed: connecting a Bluetooth headset mid-call made it open
 * the headset's microphone, which froze and then crashed Firefox on Windows. livekit-client (2.22.4) has no option
 * for this, so the method its device-change handler calls (Room.selectDefaultDevices) does nothing on our rooms;
 * the room still announces the change (mic-devices.test.ts checks the method is still there after an upgrade).
 * Changing microphone is the person's own choice (the mic picker). When the microphone in use goes away, LiveKit
 * itself restarts it on the default one or mutes it: watchMicLoss tells the person which.
 */
function keepStartingDevices(room: object): void {
  (room as { selectDefaultDevices: () => Promise<void> }).selectDefaultDevices = async () => {};
}

export async function createLiveKitRoom(): Promise<CallRoom> {
  const fake = hooks().__callTestRoom;
  if (fake) return fake();
  const { Room, VideoPresets } = await import('livekit-client');
  // Same media settings as the app (ap src/constants/consultation-media.constants.ts): 360p, simulcast.
  const room = new Room({
    ...STAY_ON_LEAVE_QUESTION,
    videoCaptureDefaults: { resolution: VideoPresets.h360.resolution },
    publishDefaults: { videoEncoding: VideoPresets.h360.encoding, simulcast: true },
  });
  keepStartingDevices(room);
  return room as unknown as CallRoom;
}

/** A room for watching a live stream (doc 10): adaptive stream on, dynacast off, like the app's live rooms. */
export async function createLiveKitLiveRoom(): Promise<LiveRoom> {
  const fake = hooks().__liveTestRoom;
  if (fake) return fake();
  const { Room, VideoPresets } = await import('livekit-client');
  const room = new Room({
    ...STAY_ON_LEAVE_QUESTION,
    adaptiveStream: true,
    dynacast: false,
    videoCaptureDefaults: { resolution: VideoPresets.h360.resolution },
    publishDefaults: { videoEncoding: VideoPresets.h360.encoding, simulcast: true },
  });
  keepStartingDevices(room);
  return room as unknown as LiveRoom;
}

/** Camera + microphone for a live call, made before the slot is taken (asks the browser: call from a tap). */
export async function createLiveKitTracks(options: {
  facingMode: 'user' | 'environment';
}): Promise<LiveLocalTrack[]> {
  const fake = hooks().__liveTestTracks;
  if (fake) return fake();
  const { createLocalTracks, VideoPresets } = await import('livekit-client');
  const tracks = await createLocalTracks({
    audio: true,
    video: { facingMode: options.facingMode, resolution: VideoPresets.h360.resolution },
  });
  return tracks as unknown as LiveLocalTrack[];
}
