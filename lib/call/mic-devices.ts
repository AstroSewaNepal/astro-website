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
