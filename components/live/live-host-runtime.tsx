'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { Eye, Loader2, Maximize2, Mic, MicOff, PhoneOff, VideoOff, X } from 'lucide-react';

import { CountdownPill, LiveToast, type LiveToastMessage } from '@/components/live/live-bits';
import { HostConfirmDialog } from '@/components/live/live-host-panels';
import { useLiveCallGuards } from '@/components/live/live-my-call';
import { useMiniDrag } from '@/hooks/use-mini-drag';
import { useVideoZoom, VIDEO_SELF_ALL_CLASS, VIDEO_ZOOM_ALL_CLASS } from '@/hooks/use-video-zoom';
import { ASTROLOGER_LIVE_PATH } from '@/lib/astrologer/home';
import { compactCount } from '@/lib/live/feed';
import type { HostSession, HostState } from '@/lib/live/host-session';
import { isHostLive, NO_HOST, type HostStore } from '@/lib/live/host-store';
import { endedCopy, queueBadgeCount } from '@/lib/live/host-ui';

/** Where the small window sits until it is dragged: above the phone's bottom tabs, a desktop corner. */
const CORNER = 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-3 lg:bottom-6 lg:right-6';

/**
 * Everything of a host's stream that must outlive the go-live page (doc 18): the caller's sound, the guards while
 * live (screen stays on, closing the tab asks first, no consultation call beside the stream), and, on every other
 * page, the small window with the stream's toasts. The go-live page shows the stream itself when it is on screen.
 */
export default function LiveHostRuntime({ store }: { store: HostStore }) {
  const { session, state, pageShown } = useSyncExternalStore(store.subscribe, store.getSnapshot, () => NO_HOST);
  const live = isHostLive(state);
  useLiveCallGuards(live, 'host');

  // The caller's sound plays into this box whichever page is open, so it never stops on the way.
  const audio = useRef<HTMLDivElement>(null);
  useEffect(() => {
    session?.setMediaElements({ audio: audio.current });
  }, [session]);

  // I ended the stream and moved on before it was done: nothing to say about it here.
  const ended = state?.phase === 'ended';
  const quietEnd = ended && (state.endReason === 'ended' || state.endReason === 'left' || state.endReason === null);
  useEffect(() => {
    if (!pageShown && quietEnd) store.close();
  }, [pageShown, quietEnd, store]);

  const away = !pageShown && !!session && !!state;
  return (
    <>
      <div ref={audio} className="hidden" aria-hidden />
      {away && live ? <HostMini session={session} state={state} /> : null}
      {away && ended && !quietEnd ? <HostMiniEnded state={state} onClose={() => store.close()} /> : null}
    </>
  );
}

/**
 * The stream in a small window that can be dragged anywhere, like the app's tile: my camera, or the caller with me
 * in a corner during a video call. A tap opens the go-live page again. Microphone and End call stay in reach.
 */
function HostMini({ session, state }: { session: HostSession; state: HostState }) {
  const router = useRouter();
  const selfVideo = useRef<HTMLVideoElement>(null);
  const callerVideo = useRef<HTMLVideoElement>(null);
  const selfZoom = useVideoZoom(selfVideo);
  const callerZoom = useVideoZoom(callerVideo);
  // The tracks move over to this window's elements; nothing is published or connected again.
  useEffect(() => {
    session.setMediaElements({ selfVideo: selfVideo.current, callerVideo: callerVideo.current });
  }, [session]);

  const call = state.call;
  const callerBig = !!call && state.caller.cameraOn;
  const waiting = queueBadgeCount(state.queue?.entries);
  const drag = useMiniDrag(true, () => {
    // A tap is a user gesture: let the browser play the caller's voice if it held it back.
    if (state.audioBlocked) void session.startAudio();
    router.push(ASTROLOGER_LIVE_PATH);
  });

  const [endCallOpen, setEndCallOpen] = useState(false);
  if (endCallOpen && !call) setEndCallOpen(false);

  // One toast at a time, as on the go-live page: a problem first, else the stream's news (queue, call ended...).
  const toast: LiveToastMessage | null = state.error
    ? { id: -1, tone: 'bad', title: state.error, text: '' }
    : state.notice
      ? { id: state.notice.id, tone: 'info', title: state.notice.title, text: state.notice.text }
      : null;
  const hasError = !!state.error;
  const dismissToast = useCallback(() => {
    if (hasError) session.clearError();
    else session.clearNotice();
  }, [hasError, session]);

  const button = 'flex h-9 w-9 items-center justify-center rounded-full';
  return (
    <>
      <div
        role="region"
        aria-label="Your live stream"
        data-live-mini
        className={clsx(
          'fixed z-[60] h-[230px] w-[156px] cursor-grab touch-none select-none font-app lg:h-[214px] lg:w-[340px]',
          !drag.offset && CORNER,
        )}
        style={drag.offset ? { right: drag.offset.right, bottom: drag.offset.bottom } : undefined}
        {...drag.handlers}
      >
        <div className="relative h-full w-full overflow-hidden rounded-2xl bg-black shadow-2xl ring-1 ring-white/15">
          <div className={clsx('absolute inset-0 overflow-hidden', !callerBig && 'invisible')}>
            <video ref={callerVideo} autoPlay playsInline muted style={callerZoom} className={clsx('h-full w-full', VIDEO_ZOOM_ALL_CLASS)} />
          </div>
          <div
            className={clsx(
              'absolute overflow-hidden',
              callerBig ? 'bottom-12 right-2 z-10 h-[30%] w-[32%] rounded-lg bg-black ring-1 ring-white/40' : 'inset-0',
            )}
          >
            <video
              ref={selfVideo}
              autoPlay
              playsInline
              muted
              style={selfZoom}
              className={clsx(VIDEO_SELF_ALL_CLASS, state.facing !== 'environment' && '-scale-x-100', !state.cameraOn && 'invisible')}
            />
            {!state.cameraOn ? (
              <span className="absolute inset-0 flex items-center justify-center text-white/70">
                <VideoOff className={callerBig ? 'h-4 w-4' : 'h-7 w-7'} aria-hidden />
              </span>
            ) : null}
          </div>

          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col items-start gap-1 bg-gradient-to-b from-black/60 to-transparent p-2">
            <div className="flex items-center gap-1.5">
              <span className="rounded bg-primary px-1.5 text-[10px] font-bold leading-[15px] text-white ring-1 ring-white/80">Live</span>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-white">
                <Eye className="h-3 w-3" aria-hidden />
                {compactCount(state.viewerCount)}
              </span>
            </div>
            {call?.kickAt ? <CountdownPill endsAt={call.kickAt} /> : null}
            {call ? (
              <span className="max-w-full truncate text-[11px] font-semibold text-white">On call · {call.callerName?.trim() || 'Caller'}</span>
            ) : waiting > 0 ? (
              <span className="rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">{waiting} waiting</span>
            ) : null}
          </div>

          {state.phase === 'reconnecting' ? (
            <span className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-black/60 px-3 py-1 text-[12px] text-white">
              Reconnecting...
            </span>
          ) : null}
          {state.phase === 'ending' ? (
            <span className="absolute inset-0 z-30 flex items-center justify-center bg-black/60">
              <Loader2 className="h-7 w-7 animate-spin text-white" aria-hidden />
            </span>
          ) : null}

          <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-center gap-2 bg-gradient-to-t from-black/70 to-transparent p-2">
            <button
              type="button"
              onClick={() => void session.toggleMic()}
              aria-pressed={!state.micOn}
              aria-label={state.micOn ? 'Mute microphone' : 'Unmute microphone'}
              className={clsx(button, state.micOn ? 'bg-app-secondary text-app-primary-700' : 'bg-app-neutral-300 text-app-neutral-500')}
            >
              {state.micOn ? <Mic className="h-5 w-5" aria-hidden /> : <MicOff className="h-5 w-5" aria-hidden />}
            </button>
            {call ? (
              <button
                type="button"
                onClick={() => setEndCallOpen(true)}
                disabled={state.endingCall}
                aria-label="End call"
                className={clsx(button, 'bg-primary text-white ring-1 ring-white/80 disabled:opacity-60')}
              >
                <PhoneOff className="h-5 w-5" aria-hidden />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => router.push(ASTROLOGER_LIVE_PATH)}
              aria-label="Open your live stream"
              className={clsx(button, 'bg-app-secondary text-app-primary-700')}
            >
              <Maximize2 className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      <HostConfirmDialog
        open={endCallOpen}
        onOpenChange={setEndCallOpen}
        title="End consultation?"
        text="Are you sure you want to end the live call? Remaining time won't be saved."
        confirm="End call"
        busy={state.endingCall}
        onConfirm={() => {
          setEndCallOpen(false);
          void session.endCall();
        }}
      />
      {toast ? <LiveToast key={toast.id} toast={toast} onDismiss={dismissToast} /> : null}
    </>
  );
}

/** The stream stopped while another page was open (connection lost, ended elsewhere): say so, with the way back. */
function HostMiniEnded({ state, onClose }: { state: HostState; onClose: () => void }) {
  const router = useRouter();
  const copy = endedCopy(state.endReason);
  return (
    <div
      role="status"
      data-live-mini-ended
      className={clsx('fixed z-[60] flex w-[280px] flex-col gap-2 rounded-2xl bg-app-primary-950 p-3 font-app text-white shadow-2xl ring-1 ring-white/15', CORNER)}
    >
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 text-[15px] font-semibold">{copy.title}</p>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <p className="text-[13px] text-white/75">{state.error ?? copy.text}</p>
      <button
        type="button"
        onClick={() => router.push(ASTROLOGER_LIVE_PATH)}
        className="rounded-full bg-primary px-4 py-2 text-[14px] font-semibold text-white ring-1 ring-white/30"
      >
        {copy.canContinue ? 'Continue live' : 'Open'}
      </button>
    </div>
  );
}
