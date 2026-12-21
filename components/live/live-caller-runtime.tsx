'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { Loader2, Maximize2, Mic, MicOff, PhoneOff, X } from 'lucide-react';

import { ReviewDialog } from '@/components/booking/review-dialog';
import { Avatar, CountdownPill, LiveToast, type LiveToastMessage } from '@/components/live/live-bits';
import { LiveEndCallDialog, useLiveCallGuards } from '@/components/live/live-my-call';
import { useMiniDrag } from '@/hooks/use-mini-drag';
import { useVideoZoom, VIDEO_SELF_ALL_CLASS, VIDEO_ZOOM_ALL_CLASS } from '@/hooks/use-video-zoom';
import type { LiveRoomSummary } from '@/lib/live/api';
import { livePath } from '@/lib/live/feed';
import type { LiveSession, LiveState } from '@/lib/live/session';
import { isMyLiveCall, NO_VIEWER, type ViewerStore } from '@/lib/live/viewer-store';
import { QueryProvider } from '@/providers/query-provider';

/** Where the small window sits until it is dragged: above the phone's bottom tabs, a desktop corner. */
const CORNER = 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-3 lg:bottom-6 lg:right-6';

/**
 * Everything of a viewer's session that must outlive the live page (doc 18, the active caller): the stream's sound,
 * the guards during my call (screen stays on, closing the tab asks first, no consultation call beside it), and, on
 * every other page, the small window. When the call ends away from the stream the room is left (I am not put back as
 * a passive viewer on a page I am not looking at) and the review opens where I am.
 */
export default function LiveCallerRuntime({ store }: { store: ViewerStore }) {
  const { session, state, room, pageShown } = useSyncExternalStore(store.subscribe, store.getSnapshot, () => NO_VIEWER);
  const inCall = isMyLiveCall(state);
  useLiveCallGuards(inCall, 'caller');

  // The stream's sound plays into this box whichever page is open, so it never stops on the way.
  const audio = useRef<HTMLDivElement>(null);
  useEffect(() => {
    session?.setMediaElements({ audio: audio.current });
  }, [session]);

  const away = !pageShown && !!session && !!state;
  const phase = state?.phase ?? null;
  const ended = phase === 'ended';

  // My call ended while away (10 minutes, the host, or I ended it here): leave the room. While I end it myself the
  // session first hears back from the server (for the review), then the small window leaves.
  const endingHere = useRef(false);
  const backToWatching = away && !inCall && !ended && phase !== null;
  useEffect(() => {
    if (backToWatching && !endingHere.current) void session?.end();
  }, [backToWatching, session]);
  const endMyCall = useCallback(async () => {
    if (!session) return;
    endingHere.current = true;
    try {
      await session.endCall();
    } finally {
      endingHere.current = false;
    }
    if (!isMyLiveCall(session.getState())) void session.end();
  }, [session]);

  // Ended with nothing to say (I left): let go.
  const review = state?.reviewFor ?? null;
  const quietEnd = ended && !review && (state?.endReason === 'left' || state?.endReason === null);
  useEffect(() => {
    if (away && quietEnd) store.close();
  }, [away, quietEnd, store]);

  // One toast at a time while away: a problem first, else the session's one-off notice (removed...).
  const toast: LiveToastMessage | null = !away || !state
    ? null
    : state.error && !ended
      ? { id: -1, tone: 'bad', title: state.error, text: '' }
      : state.notice
        ? { id: state.notice.id, tone: 'info', title: state.notice.text, text: '' }
        : null;
  const hasError = !!toast && toast.id === -1;
  const dismissToast = useCallback(() => {
    if (hasError) session?.clearError();
    else session?.clearNotice();
  }, [hasError, session]);

  return (
    <>
      <div ref={audio} className="hidden" aria-hidden />
      {away && session && state && room && (inCall || backToWatching) ? (
        <CallerMini session={session} state={state} room={room} onEndCall={endMyCall} />
      ) : null}
      {away && room && ended && review ? (
        // The root layout sits above the page areas' query clients, so the review brings its own (as SessionReview).
        <QueryProvider>
          <ReviewDialog
            astrologerId={room.astrologerId}
            liveQueueId={review}
            astrologerName={room.astrologerName ?? 'Astrologer'}
            photo={room.astrologerAvatar ?? null}
            onClose={() => store.close()}
            onDone={() => store.close()}
          />
        </QueryProvider>
      ) : null}
      {away && state && room && ended && !review && !quietEnd ? (
        <CallerMiniEnded state={state} room={room} onClose={() => store.close()} />
      ) : null}
      {toast ? <LiveToast key={toast.id} toast={toast} onDismiss={dismissToast} /> : null}
    </>
  );
}

/**
 * My call in a small window that can be dragged anywhere: the astrologer big, my camera in a corner. A tap opens the
 * stream again. Microphone and End call stay in reach; the countdown shows the time left in the slot.
 */
function CallerMini({
  session,
  state,
  room,
  onEndCall,
}: {
  session: LiveSession;
  state: LiveState;
  room: LiveRoomSummary;
  onEndCall: () => Promise<void>;
}) {
  const router = useRouter();
  const hostVideo = useRef<HTMLVideoElement>(null);
  const selfVideo = useRef<HTMLVideoElement>(null);
  const hostZoom = useVideoZoom(hostVideo);
  const selfZoom = useVideoZoom(selfVideo);
  // The tracks move over to this window's elements; nothing is published or connected again.
  useEffect(() => {
    session.setMediaElements({ hostVideo: hostVideo.current, selfVideo: selfVideo.current });
  }, [session]);

  const open = () => router.push(livePath(room.astrologerId));
  const drag = useMiniDrag(true, () => {
    // A tap is a user gesture: let the browser play the astrologer's voice if it held it back.
    if (state.audioBlocked) void session.startAudio();
    open();
  });

  const inCall = state.phase === 'in-call' || state.phase === 'reconnecting';
  const [endCallOpen, setEndCallOpen] = useState(false);
  if (endCallOpen && state.phase !== 'in-call') setEndCallOpen(false);

  const name = room.astrologerName ?? 'Astrologer';
  const hostOn = state.host.cameraOn;
  const busy = state.phase === 'joining-call' || !isMyLiveCall(state);
  const button = 'flex h-9 w-9 items-center justify-center rounded-full';
  return (
    <>
      <div
        role="region"
        aria-label={`Your live call with ${name}`}
        data-live-caller-mini
        className={clsx(
          'fixed z-[60] h-[230px] w-[156px] cursor-grab touch-none select-none font-app lg:h-[214px] lg:w-[340px]',
          !drag.offset && CORNER,
        )}
        style={drag.offset ? { right: drag.offset.right, bottom: drag.offset.bottom } : undefined}
        {...drag.handlers}
      >
        <div className="relative h-full w-full overflow-hidden rounded-2xl bg-black shadow-2xl ring-1 ring-white/15">
          <div className="absolute inset-0 overflow-hidden">
            <video ref={hostVideo} autoPlay playsInline muted style={hostZoom} className={clsx('h-full w-full', VIDEO_ZOOM_ALL_CLASS, !hostOn && 'invisible')} />
            {!hostOn ? (
              <span className="absolute inset-0 flex items-center justify-center">
                <Avatar url={room.astrologerAvatar} name={name} size={56} />
              </span>
            ) : null}
          </div>
          <div
            className={clsx(
              'absolute bottom-12 right-2 z-10 h-[30%] w-[32%] overflow-hidden rounded-lg bg-black ring-1 ring-white/40',
              !state.cameraOn && 'invisible',
            )}
          >
            <video
              ref={selfVideo}
              autoPlay
              playsInline
              muted
              style={selfZoom}
              className={clsx(VIDEO_SELF_ALL_CLASS, state.facing !== 'environment' && '-scale-x-100')}
            />
          </div>

          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col items-start gap-1 bg-gradient-to-b from-black/60 to-transparent p-2">
            <div className="flex max-w-full items-center gap-1.5">
              <span className="shrink-0 rounded bg-primary px-1.5 text-[10px] font-bold leading-[15px] text-white ring-1 ring-white/80">Live</span>
              <span className="truncate text-[11px] font-semibold text-white">On call · {name}</span>
            </div>
            {state.call?.kickAt ? <CountdownPill endsAt={state.call.kickAt} /> : null}
          </div>

          {state.phase === 'reconnecting' ? (
            <span className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-black/60 px-3 py-1 text-[12px] text-white">
              Reconnecting...
            </span>
          ) : null}
          {busy ? (
            <span className="absolute inset-0 z-30 flex items-center justify-center bg-black/60">
              <Loader2 className="h-7 w-7 animate-spin text-white" aria-hidden />
            </span>
          ) : null}

          <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-center gap-2 bg-gradient-to-t from-black/70 to-transparent p-2">
            <button
              type="button"
              onClick={() => void session.toggleMic()}
              disabled={!inCall}
              aria-pressed={!state.micOn}
              aria-label={state.micOn ? 'Mute microphone' : 'Unmute microphone'}
              className={clsx(button, state.micOn ? 'bg-app-secondary text-app-primary-700' : 'bg-app-neutral-300 text-app-neutral-500')}
            >
              {state.micOn ? <Mic className="h-5 w-5" aria-hidden /> : <MicOff className="h-5 w-5" aria-hidden />}
            </button>
            <button
              type="button"
              onClick={() => setEndCallOpen(true)}
              disabled={state.phase !== 'in-call'}
              aria-label="End call"
              className={clsx(button, 'bg-primary text-white ring-1 ring-white/80 disabled:opacity-60')}
            >
              <PhoneOff className="h-5 w-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={open}
              aria-label="Open the live stream"
              className={clsx(button, 'bg-app-secondary text-app-primary-700')}
            >
              <Maximize2 className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      <LiveEndCallDialog
        open={endCallOpen}
        onOpenChange={setEndCallOpen}
        onConfirm={() => {
          setEndCallOpen(false);
          void onEndCall();
        }}
      />
    </>
  );
}

/** My call stopped while another page was open (connection lost, joined elsewhere): say so, with the way back. */
function CallerMiniEnded({ state, room, onClose }: { state: LiveState; room: LiveRoomSummary; onClose: () => void }) {
  const router = useRouter();
  const lost = state.endReason === 'connection-lost' || state.endReason === 'failed';
  const title =
    state.endReason === 'other-device'
      ? 'Your live call moved to another device'
      : state.endReason === 'room-ended' || state.endReason === 'not-live'
        ? 'The live stream has ended'
        : state.endReason === 'kicked'
          ? 'You were removed from this live stream'
          : 'Your live call was interrupted';
  return (
    <div
      role="status"
      data-live-caller-mini-ended
      className={clsx('fixed z-[60] flex w-[280px] flex-col gap-2 rounded-2xl bg-app-primary-950 p-3 font-app text-white shadow-2xl ring-1 ring-white/15', CORNER)}
    >
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 text-[15px] font-semibold">{title}</p>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      {lost ? (
        <>
          <p className="text-[13px] text-white/75">{state.error ?? 'Open the stream to rejoin your call while your time is left.'}</p>
          <button
            type="button"
            onClick={() => router.push(livePath(room.astrologerId))}
            className="rounded-full bg-primary px-4 py-2 text-[14px] font-semibold text-white ring-1 ring-white/30"
          >
            Open stream
          </button>
        </>
      ) : null}
    </div>
  );
}
