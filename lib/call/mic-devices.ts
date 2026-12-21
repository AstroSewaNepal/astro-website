// The microphone picker on calls and live streams (boss, 2026-12-21): a laptop can have several microphones, and
// the browser's own choice may be a silent one (a virtual device). The list comes from the browser; the pick is
// remembered in this browser and used again on the next call.

export type Mic = { id: string; label: string };

/** What a call or live session offers the picker. */
export type MicControl = {
  /** Moves the call to this microphone without restarting it. False when it could not. */
  switchMic(deviceId: string): Promise<boolean>;
  /** The microphone in use now, when the browser tells. */
  micDeviceId(): string | undefined;
};

/** The part of a LiveKit local audio track this watches (events 'ended', 'restarted', 'muted'). */
export type MicTrackEvents = {
  on?(event: string, listener: () => void): unknown;
  off?(event: string, listener: () => void): unknown;
};

export const MIC_MOVED_TEXT = 'Your microphone was disconnected. Now using your default microphone.';
/** A picked microphone could not be opened (the browser's question was refused, or the device is busy). */
export const MIC_REFUSED_TEXT = 'That microphone could not be used. Your previous microphone is still on.';
export const MIC_SILENT_TEXT =
  'Your microphone was disconnected. Reconnect it or choose another microphone, then unmute.';

/**
 * The microphone in use went away mid-call (a headset turned off, a USB mic pulled out). LiveKit then restarts the
 * track on the device's default microphone, or mutes it when that fails. This says which happened, so the person
 * is never silent without knowing: 'moved' = sound carries on from the default microphone, 'silent' = muted.
 * Returns the way to stop watching.
 */
export function watchMicLoss(track: MicTrackEvents | null | undefined, tell: (outcome: 'moved' | 'silent') => void): () => void {
  if (!track?.on) return () => {};
  let lost = false;
  const settle = (outcome: 'moved' | 'silent') => () => {
    if (!lost) return;
    lost = false;
    tell(outcome);
  };
  const ended = () => {
    lost = true;
  };
  const restarted = settle('moved');
  const muted = settle('silent');
  track.on('ended', ended);
  track.on('restarted', restarted);
  track.on('muted', muted);
  return () => {
    track.off?.('ended', ended);
    track.off?.('restarted', restarted);
    track.off?.('muted', muted);
  };
}

/** The part of a LiveKit local audio track the Speaker button uses: reopens the microphone, also while muted. */
export type MicTrack = MicTrackEvents & {
  restartTrack?(options?: { deviceId: { exact: string } }): Promise<unknown>;
};

/**
 * A phone or tablet. There the mic picker is not offered and a remembered pick is not put back: Chrome on Android
 * lists the phone's own sound routes as "microphones" (Default, Speakerphone, Headset earpiece), and picking one
 * also moves the call's sound between the loudspeaker and the earpiece. Phones get the Speaker button instead.
 */
export function isPhone(nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> | undefined = globalThis.navigator): boolean {
  if (!nav) return false;
  const ua = nav.userAgent ?? '';
  // An iPad says it is a Mac; only it has a touch screen.
  return /Android|iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && (nav.maxTouchPoints ?? 0) > 1);
}

/** The two sound routes of an Android phone in Chrome, by the microphone that selects each. */
export type SpeakerRoutes = { loud: string; quiet: string };

/**
 * Chrome on Android names its routes in English whatever the phone's language ("Speakerphone", "Headset
 * earpiece"). Null when either is missing: an iPhone (Safari gives no choice and plays calls on the loudspeaker),
 * a tablet without an earpiece, a computer.
 */
export function speakerRoutesFrom(devices: Device[]): SpeakerRoutes | null {
  const inputs = devices.filter(d => d.kind === 'audioinput' && d.deviceId);
  const loud = inputs.find(d => /speakerphone/i.test(d.label));
  const quiet = inputs.find(d => /earpiece/i.test(d.label));
  return loud && quiet ? { loud: loud.deviceId, quiet: quiet.deviceId } : null;
}

/**
 * Moves an Android call's sound to the loudspeaker or the earpiece by reopening the microphone on that route. On
 * failure the microphone it had is reopened. 'silent' = no microphone could be reopened (the caller mutes and
 * says so).
 */
export async function routeSound(track: MicTrack, deviceId: string): Promise<'done' | 'kept' | 'silent'> {
  if (!track.restartTrack) return 'kept';
  try {
    await track.restartTrack({ deviceId: { exact: deviceId } });
    return 'done';
  } catch {
    // LiveKit stops the old microphone before it opens the new one, so reopen what it had.
    try {
      await track.restartTrack();
      return 'kept';
    } catch {
      return 'silent';
    }
  }
}

export const MIC_PICK_KEY = 'astrosewa.mic';

type Device = Pick<MediaDeviceInfo, 'kind' | 'deviceId' | 'label'>;

/**
 * The microphones to offer, in the browser's order. Entries without an id are left out (the browser hides them
 * until the microphone is allowed), and so is Windows' "Communications" twin of the default one.
 */
export function micsFrom(devices: Device[]): Mic[] {
  const mics: Mic[] = [];
  for (const d of devices) {
    if (d.kind !== 'audioinput' || !d.deviceId || d.deviceId === 'communications') continue;
    if (mics.some(m => m.id === d.deviceId)) continue;
    mics.push({ id: d.deviceId, label: d.label.trim() || `Microphone ${mics.length + 1}` });
  }
  return mics;
}

export function savedMic(): string | null {
  try {
    return window.localStorage.getItem(MIC_PICK_KEY);
  } catch {
    return null;
  }
}

export function saveMic(deviceId: string): void {
  try {
    window.localStorage.setItem(MIC_PICK_KEY, deviceId);
  } catch {
    // Private mode: the pick lasts for this call only.
  }
}
