'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { isPhone, micsFrom, saveMic, savedMic, type Mic, type MicControl } from '@/lib/call/mic-devices';

/**
 * The microphones of this device, the one in use, and a way to change it. `ready` = the call has its microphone
 * (the browser names the devices only then). At the call's first look, a microphone picked on an earlier call is
 * put back if it is there. The list follows plugging and unplugging, the call does not: it changes microphone
 * only when the person picks one. Phones have no picker (isPhone): nothing is listed or put back there.
 */
export function useMicPicker(control: MicControl | null, ready: boolean) {
  const [mics, setMics] = useState<Mic[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const restored = useRef(false);

  useEffect(() => {
    if (!control || !ready || isPhone()) return;
    const devices = navigator.mediaDevices;
    if (!devices?.enumerateDevices) return;
    let gone = false;
    const load = async () => {
      const list = micsFrom(await devices.enumerateDevices().catch(() => []));
      if (gone) return;
      setMics(list);
      let current = control.micDeviceId() ?? null;
      // Only at the call's first look: a headset connected later must not move the call by itself (Rabin,
      // 2026-12-21; opening a just-connected Bluetooth microphone froze Firefox).
      if (!restored.current) {
        restored.current = true;
        const saved = savedMic();
        if (saved && saved !== current && list.some(m => m.id === saved) && (await control.switchMic(saved))) {
          current = saved;
        }
      }
      if (!gone) setActive(current);
    };
    void load();
    devices.addEventListener?.('devicechange', load);
    return () => {
      gone = true;
      devices.removeEventListener?.('devicechange', load);
    };
  }, [control, ready]);

  const pick = useCallback(
    async (deviceId: string) => {
      if (!control || !(await control.switchMic(deviceId))) return;
      saveMic(deviceId);
      setActive(deviceId);
    },
    [control],
  );

  return { mics, active, pick };
}
