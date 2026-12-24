'use client';

import { canUseShareSheet } from '@/lib/share';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Check, Eye, Heart, ListOrdered, Loader2, Mic, MicOff, Minimize2, PhoneOff, Share2, SwitchCamera, Users, Video, VideoOff, Volume2, X } from 'lucide-react';

import { Avatar, Centered, CountdownPill, LiveQuickActions, LiveToast, MaskIcon, type LiveToastMessage } from '@/components/live/live-bits';
import { LiveChatFeed, LiveComposer } from '@/components/live/live-chat';
import { LIVE_ROOMS_KEY } from '@/components/live/live-feed';
import { LiveGiftFloats } from '@/components/live/live-gift-floats';
import { HostConfirmDialog, HostQueueDialog, HostViewersDialog } from '@/components/live/live-host-panels';
import { LiveHostSetup } from '@/components/live/live-host-setup';
import { MicPicker } from '@/components/call/mic-picker';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useHostSession } from '@/hooks/use-host-session';
import { usePhoneFullScreen } from '@/hooks/use-phone-full-screen';
import { useVideoZoom, VIDEO_SELF_CLASS, VIDEO_ZOOM_CLASS } from '@/hooks/use-video-zoom';
import { liveErrorText, type LiveRoomSummary } from '@/lib/live/api';
import { compactCount, livePath } from '@/lib/live/feed';
import { liveHostApi } from '@/lib/live/host-api';
import type { HostRoomInfo, HostSession, HostState } from '@/lib/live/host-session';
import { endedCopy, endStreamBlock, hostBannerText, hostFeedItems, queueBadgeCount } from '@/lib/live/host-ui';

type Me = { id: string; name: string; photo?: string | null };

const HOME = '/astrologer';
const PRICE_OPTIONS_KEY = ['live', 'call-price-options'] as const;
const DESKTOP_QUERY = '(min-width: 1024px)';

/** Tailwind's `lg` and up. False on the server and on the first paint, like the phone-first markup. */
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    onChange => {
      const query = window.matchMedia(DESKTOP_QUERY);
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    },
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}

const toInfo = (room: LiveRoomSummary): HostRoomInfo => ({
  roomId: room.roomId,
  roomName: room.roomName,
  priceNpr: room.callSlotPrices?.npr ?? room.callSlotPriceNpr ?? null,
});

/**
 * Going live from the browser (doc 18; the app's Go Live sheet + LiveBroadcastScreen). Before the stream: the camera
 * preview and the price choice, or the way back into a stream that is already running. During it: my camera, the
 * caller beside it, chat, the queue and the viewers. Phone: full screen like the app. Desktop: the viewer page's
 * layout, the player on the left and a column beside it. The video elements stay mounted the whole time.
 * The session lives above the pages (LiveHostProvider): leaving this page while live keeps the stream in a small
 * window, and coming back picks the same session up again.
 */
export function LiveHost({ me }: { me: Me }) {
  const router = useRouter();
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const api = useMemo(() => liveHostApi(backend), [backend]);
  const desktop = useIsDesktop();

  const { session, state, startOver: newSession } = useHostSession(me);
  const phase = state?.phase ?? 'idle';
  const live = phase === 'live' || phase === 'reconnecting' || phase === 'ending';
  const before = phase === 'idle' || phase === 'preview' || phase === 'starting';
  const ended = phase === 'ended';

  const rooms = useQuery({
    queryKey: LIVE_ROOMS_KEY,
    queryFn: () => api.activeRooms(),
    enabled: !live,
    refetchInterval: before ? 15_000 : false,
    staleTime: 0,
  });
  const running = !live ? (rooms.data?.find(r => r.astrologerId === me.id) ?? null) : null;
  const options = useQuery({
    queryKey: PRICE_OPTIONS_KEY,
    queryFn: () => api.callPriceOptions(),
    enabled: before,
    staleTime: 10 * 60_000,
  });

  // The preview opens by itself; a blocked camera leaves a message with Try again (a tap).
  const hasError = !!state?.error;
  useEffect(() => {
    if (session && phase === 'idle' && !hasError) void session.openPreview();
  }, [session, phase, hasError]);

  // Go Live was refused because a stream is running: fetch it, so it can be continued.
  const alreadyLive = !!state?.alreadyLive;
  const refetchRooms = rooms.refetch;
  useEffect(() => {
    if (alreadyLive) void refetchRooms();
  }, [alreadyLive, refetchRooms]);

  // "Continue live" on the ended screen: a new session, and once its camera is open, straight back into the room.
  const continueWhenReady = useRef(false);
  useEffect(() => {
    if (!continueWhenReady.current || !session || phase !== 'preview' || rooms.isFetching) return;
    continueWhenReady.current = false;
    if (running) void session.resume(toInfo(running));
  }, [session, phase, rooms.isFetching, running]);

  // The stream is over: the live list should stop showing it.
  useEffect(() => {
    if (ended) void queryClient.invalidateQueries({ queryKey: LIVE_ROOMS_KEY });
  }, [ended, queryClient]);

  const endRunning = useMutation({
    mutationFn: () => api.endRoom(),
    onSettled: async () => {
      await rooms.refetch();
      session?.clearConflict();
    },
  });

  const startOver = (thenContinue: boolean) => {
    continueWhenReady.current = thenContinue;
    void rooms.refetch();
    newSession();
  };

  const [queueOpen, setQueueOpen] = useState(false);
  const [viewersOpen, setViewersOpen] = useState(false);
  const [endLiveOpen, setEndLiveOpen] = useState(false);
  const [endCallOpen, setEndCallOpen] = useState(false);
  // The questions only make sense while their subject exists.
  if (endCallOpen && !state?.call) setEndCallOpen(false);
  if (!live && (queueOpen || viewersOpen || endLiveOpen)) {
    setQueueOpen(false);
    setViewersOpen(false);
    setEndLiveOpen(false);
  }

  const close = () => {
    if (!live) return router.push(HOME);
    void session?.refreshQueue();
    setEndLiveOpen(true);
  };
  // The stream stays on: the small window shows it on the page we go to.
  const minimise = () => router.push(HOME);

  // One toast at a time: a problem first, else the session's one-off notice (queue news, call ended...).
  const toastError = live && !viewersOpen ? (state?.error ?? null) : null;
  const toast: LiveToastMessage | null = toastError
    ? { id: -1, tone: 'bad', title: toastError, text: '' }
    : live && state?.notice
      ? { id: state.notice.id, tone: 'info', title: state.notice.title, text: state.notice.text }
      : null;
  const dismissToast = useCallback(() => {
    if (toastError) session?.clearError();
    else session?.clearNotice();
  }, [toastError, session]);

  const root = useRef<HTMLDivElement>(null);
  usePhoneFullScreen(root);

  const feed = useMemo(
    () => (state ? hostFeedItems(state.messages, state.gifts, state.joins, me.id) : []),
    [state, me.id],
  );
  const setup =
    session && state && before ? (
      <LiveHostSetup
        session={session}
        state={state}
        options={options.data}
        optionsFailed={options.isError}
        onRetryOptions={() => void options.refetch()}
        running={running}
        onContinue={() => (running ? void session.resume(toInfo(running)) : undefined)}
        onEndRunning={() => endRunning.mutate()}
        endingRunning={endRunning.isPending}
        endRunningProblem={endRunning.error ? liveErrorText(endRunning.error, 'Could not end the stream. Please try again.') : null}
        onCancel={desktop ? undefined : close}
      />
    ) : null;
  const actions = session && state && live ? (
    <HostActions
      session={session}
      state={state}
      me={me}
      row={desktop}
      onQueue={() => {
        void session.refreshQueue();
        setQueueOpen(true);
      }}
      onViewers={() => setViewersOpen(true)}
      onEndCall={() => setEndCallOpen(true)}
    />
  ) : null;

  // Desktop column height: the player and the side column share it.
  const tall = 'lg:h-[max(480px,calc(100vh-210px))]';

  return (
    <div
      ref={root}
      className="fixed inset-0 z-[60] flex flex-col bg-black lg:static lg:z-auto lg:grid lg:h-auto lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-5 lg:bg-transparent xl:grid-cols-[minmax(0,1fr)_420px]"
    >
      {/* The player (the whole screen on phones). */}
      <div className={clsx('relative flex min-h-0 flex-1 flex-col overflow-hidden bg-black lg:flex-none lg:rounded-2xl', tall)}>
        <HostStage session={session} state={state} me={me} />
        {live && state ? <LiveGiftFloats key={state.room?.roomId ?? 'none'} gifts={state.gifts} /> : null}

        {live && state ? (
          <HostHeader state={state} me={me} desktop={desktop} onViewers={() => setViewersOpen(true)} onMinimise={minimise} onClose={close} />
        ) : !ended ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between p-3 pt-[max(12px,env(safe-area-inset-top))]">
            <span className="rounded-full bg-black/50 px-3 py-1.5 font-app text-[13px] font-semibold text-white">Camera preview</span>
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white lg:hidden"
            >
              <X className="h-4 w-4" strokeWidth={2.5} aria-hidden />
            </button>
          </div>
        ) : null}

        {/* Phone: everything else sits over the video. */}
        {!desktop && before ? (
          // The app's price window: a card in the middle of the dimmed camera preview.
          <div className="absolute inset-0 flex flex-col overflow-y-auto overscroll-contain bg-black/65 px-6 pb-[max(24px,env(safe-area-inset-bottom))] max-[359px]:px-3 pt-[max(60px,calc(env(safe-area-inset-top)+48px))]">
            <div className="m-auto w-full max-w-[380px]">{setup}</div>
          </div>
        ) : null}
        {!desktop && live && state ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2 p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            <div className="flex items-end gap-2">
              <div className="pointer-events-auto min-w-0 flex-1">
                <LiveChatFeed items={feed} className="max-h-[34vh]" roomName={state.room?.roomName} />
              </div>
              {/* The app's rail sits 6px from the screen edge (this block pads 12). */}
              <div className="pointer-events-auto -mr-1.5">{actions}</div>
            </div>
            {/* The app's bottom row: the message bar, then the heart count and share (hidden while typing, so the bar is full width). */}
            <div className="pointer-events-auto flex items-center gap-2 [&:has(input:focus)>:not(form)]:hidden">
              <LiveComposer onSend={text => session?.sendChat(text) ?? false} className="min-w-0 flex-1" />
              {session ? <HostQuickActions session={session} state={state} me={me} /> : null}
            </div>
          </div>
        ) : null}

        {phase === 'ending' ? (
          <Centered className="z-10 bg-black/60">
            <Loader2 className="h-9 w-9 animate-spin text-white" aria-hidden />
            <p className="mt-3 font-app text-[16px] font-semibold text-white">Ending stream...</p>
          </Centered>
        ) : null}
        {ended && state ? (
          <EndedState state={state} onContinue={() => startOver(true)} onAgain={() => startOver(false)} />
        ) : null}
      </div>

      {/* Desktop: the column beside the player. */}
      {desktop ? (
        <div className={clsx('flex min-h-0 flex-col gap-3', tall)}>
          {before ? (
            <>
              {setup}
              <div className="rounded-2xl border border-app-primary-100 bg-app-secondary p-4 font-app text-[14px] leading-[21px] text-app-neutral-600">
                <p className="mb-1 font-semibold text-app-primary-900">While you are live</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>You can use the rest of the site while live: your stream follows you in a small window.</li>
                  <li>If you close the tab or the browser, your stream waits for you for a few minutes, then ends.</li>
                  <li>Viewers can pay for a 10-minute call with you. You see them in the call queue.</li>
                  <li>Your followers are told when you go live.</li>
                </ul>
              </div>
            </>
          ) : null}
          {live && state ? (
            <>
              <div className="rounded-2xl border border-app-primary-100 bg-app-secondary px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-primary">
                    <Avatar url={me.photo} name={me.name} size={46} />
                    <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded border border-white bg-primary px-1.5 font-app text-[10px] font-bold leading-[14px] text-white">
                      Live
                    </span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-app text-[18px] font-semibold text-app-primary-900">{me.name}</p>
                    <p className="truncate font-app text-[13px] text-app-neutral-600">
                      {state.room?.priceNpr ? `Rs ${state.room.priceNpr} / 10 min · ` : ''}
                      {compactCount(state.viewerCount)} watching
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={close}
                    className="shrink-0 rounded-full bg-primary px-4 py-2 font-app text-[14px] font-semibold text-white"
                  >
                    End stream
                  </button>
                </div>
                <div className="mt-3 flex justify-center border-t border-app-primary-100 pt-3">{actions}</div>
              </div>
              <aside className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-app-primary-100 bg-app-secondary">
                <h2 className="border-b border-app-primary-100 px-4 py-2.5 font-app text-[16px] font-semibold text-app-primary-900">Live chat</h2>
                <div className="min-h-0 flex-1 p-3">
                  <LiveChatFeed items={feed} className="h-full" tone="light" roomName={state.room?.roomName} />
                </div>
                <div className="border-t border-app-primary-100 p-3">
                  <LiveComposer onSend={text => session?.sendChat(text) ?? false} tone="light" />
                </div>
              </aside>
            </>
          ) : null}
        </div>
      ) : null}

      {session && state && live ? (
        <>
          <HostQueueDialog open={queueOpen} onOpenChange={setQueueOpen} session={session} state={state} />
          <HostViewersDialog open={viewersOpen} onOpenChange={setViewersOpen} session={session} state={state} />
          <HostConfirmDialog
            open={endLiveOpen}
            onOpenChange={setEndLiveOpen}
            title="End live stream?"
            text="All viewers will be disconnected and the queue will be cleared."
            confirm="End stream"
            busy={phase === 'ending'}
            blocked={endStreamBlock(state.queue?.entries, state.queue?.isQueueOpen ?? true)}
            onConfirm={() => {
              setEndLiveOpen(false);
              void session.endLive();
            }}
          />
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
        </>
      ) : null}
      {toast ? <LiveToast key={toast.id} toast={toast} onDismiss={dismissToast} /> : null}
    </div>
  );
}

// ---- The video area ----

function HostStage({ session, state, me }: { session: HostSession | null; state: HostState | null; me: Me }) {
  const selfVideo = useRef<HTMLVideoElement>(null);
  const callerVideo = useRef<HTMLVideoElement>(null);
  const callerZoom = useVideoZoom(callerVideo);
  // The caller's sound has its own place above the pages (live-host-runtime), so only the pictures are handed over.
  useEffect(() => {
    session?.setMediaElements({ selfVideo: selfVideo.current, callerVideo: callerVideo.current });
  }, [session]);

  const call = state?.call ?? null;
  const split = !!call;
  const hasCamera = !!state && (state.phase === 'preview' || state.phase === 'starting' || state.phase === 'live' || state.phase === 'reconnecting' || state.phase === 'ending');
  const cameraOn = hasCamera && state.cameraOn;
  const callerName = call?.callerName?.trim() || 'Caller';

  return (
    <div className="absolute inset-0 flex flex-col lg:flex-row">
      <div className={clsx('relative min-h-0 overflow-hidden', split ? 'flex-1 border-b border-white/20 lg:border-b-0 lg:border-r' : 'h-full lg:w-full')}>
        <video
          ref={selfVideo}
          autoPlay
          playsInline
          muted
          className={clsx(VIDEO_SELF_CLASS, state?.facing !== 'environment' && '-scale-x-100', !cameraOn && 'invisible')}
        />
        {hasCamera && !cameraOn ? (
          <Centered>
            <Avatar url={me.photo} name={me.name} size={84} />
            <p className="mt-3 font-app text-[14px] text-white/80">Your camera is off</p>
          </Centered>
        ) : null}
      </div>
      <div className={clsx('relative min-h-0 overflow-hidden', split ? 'flex-1' : 'hidden')}>
        <video
          ref={callerVideo}
          autoPlay
          playsInline
          muted
          style={callerZoom}
          className={clsx('h-full w-full', VIDEO_ZOOM_CLASS, !state?.caller.cameraOn && 'invisible')}
        />
        {split && !state?.caller.cameraOn ? (
          <Centered>
            <p className="font-app text-[14px] text-white/80">
              {state?.caller.present ? `${callerName} has turned off the camera` : 'Waiting for caller video...'}
            </p>
          </Centered>
        ) : null}
      </div>
      {state?.audioBlocked && split ? (
        <Centered>
          <button
            type="button"
            onClick={() => void session?.startAudio()}
            className="flex items-center gap-2 rounded-full bg-primary px-5 py-3 font-app text-[16px] font-semibold text-white shadow-lg"
          >
            <Volume2 className="h-5 w-5" aria-hidden /> Tap to hear the caller
          </button>
        </Centered>
      ) : null}
      {state?.phase === 'reconnecting' ? (
        <div className="absolute left-1/2 top-24 -translate-x-1/2 rounded-full bg-black/60 px-4 py-1.5 font-app text-[13px] text-white">
          Reconnecting...
        </div>
      ) : null}
    </div>
  );
}

// ---- Header ----

/** Phone: the app's host pill (viewers open from it) with the close button. Both: the call banner and countdown. */
function HostHeader({
  state,
  me,
  desktop,
  onViewers,
  onMinimise,
  onClose,
}: {
  state: HostState;
  me: Me;
  desktop: boolean;
  onViewers: () => void;
  onMinimise: () => void;
  onClose: () => void;
}) {
  const call = state.call;
  const banner = hostBannerText(call?.mode ?? null, call?.callerName ?? null);
  const price = state.room?.priceNpr ? `Rs ${state.room.priceNpr} / 10 min | ` : '';
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-2 p-3 pt-[max(12px,env(safe-area-inset-top))]">
      {!desktop ? (
        // The app's host top bar (LiveOverlayHeader): the pill with the LIVE badge, the viewer list, End stream.
        <div className="flex items-center gap-2">
          <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-2 rounded-full bg-black/50 py-1 pl-2 pr-3">
            <Avatar url={me.photo} name={me.name} size={36} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-app text-[13px] font-bold leading-[18px] text-white">{me.name}</span>
              <span className="flex items-center gap-1 truncate font-app text-[11px] font-medium leading-[15px] text-white/70">
                {price}
                <Eye className="h-3 w-3 shrink-0" aria-hidden />
                {compactCount(state.viewerCount)}
              </span>
            </span>
            <span className="ml-1 shrink-0 rounded-[6px] bg-[#FF2D55] px-2 py-[3px] font-app text-[10px] font-bold leading-[14px] tracking-[0.5px] text-white">
              LIVE
            </span>
          </div>
          <button
            type="button"
            onClick={onViewers}
            aria-label={`${state.viewerCount} watching. Open the viewer list`}
            className="pointer-events-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/50 text-white"
          >
            <MaskIcon name="people" size={18} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="End stream"
            className="pointer-events-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/50 font-app text-[15px] font-bold text-white"
          >
            ✕
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onMinimise}
          title="Keep the stream in a small window"
          aria-label="Minimise: keep the stream in a small window"
          className="pointer-events-auto absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
        >
          <Minimize2 className="h-4 w-4" strokeWidth={2.5} aria-hidden />
        </button>
      )}
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
          {banner ? (
            <div className="flex w-fit max-w-full items-center gap-2 rounded-full border border-white/10 bg-black/55 px-3 py-1.5">
              <span className="h-2 w-2 shrink-0 rounded-full bg-primary ring-1 ring-white/80" aria-hidden />
              <span className="truncate font-app text-[12px] font-semibold text-white">{banner}</span>
            </div>
          ) : null}
          {call?.kickAt ? <CountdownPill endsAt={call.kickAt} /> : null}
        </div>
        {/* Phones: under End stream, where the app keeps its second top-right button. Web only: keeps the stream in
            the small window while the astrologer uses the rest of the site. */}
        {!desktop ? (
          <button
            type="button"
            onClick={onMinimise}
            aria-label="Minimise: keep the stream in a small window"
            className="pointer-events-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/50 text-white"
          >
            <Minimize2 className="h-4 w-4" strokeWidth={2.5} aria-hidden />
          </button>
        ) : null}
      </div>
    </div>
  );
}

// ---- Buttons ----

/** The stream's link: the share sheet where there is one, else copied (the label says so for a moment). */
function useHostShare(me: Me) {
  const [shared, setShared] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}${livePath(me.id)}`;
    try {
      if (canUseShareSheet()) {
        await navigator.share({ title: `${me.name} is live on AstroSewa`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared(true);
      setTimeout(() => setShared(false), 1500);
    } catch {
      // Share sheet closed: nothing to do.
    }
  };
  return { shared, share };
}

/** Phones: the heart count and share beside the message bar, as on the viewer's side. */
function HostQuickActions({ session, state, me }: { session: HostSession; state: HostState; me: Me }) {
  const { shared, share } = useHostShare(me);
  return (
    <LiveQuickActions liked={state.hasLiked} count={compactCount(state.likeCount)} onLike={() => void session.like()} shared={shared} onShare={() => void share()} />
  );
}

function HostActions({
  session,
  state,
  me,
  row,
  onQueue,
  onViewers,
  onEndCall,
}: {
  session: HostSession;
  state: HostState;
  me: Me;
  row: boolean;
  onQueue: () => void;
  onViewers: () => void;
  onEndCall: () => void;
}) {
  // Front/back only makes sense on phones and tablets.
  const [canFlip] = useState(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches);
  const { shared, share } = useHostShare(me);
  const waiting = queueBadgeCount(state.queue?.entries);
  if (!row) {
    // Phones: the app's host rail (LiveHostControls): Mic, Camera, Flip, Queue and, during a call, End Call. 44px
    // cream circles with the app's own icons; an off control is faded with a strike through it. Heart and share sit
    // beside the message bar (HostQuickActions).
    const railItem = 'relative flex flex-col items-center font-app text-[11px] font-semibold leading-[15px] text-white';
    const railCircle = 'flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#8B5E3C] bg-[#F5F0E8] text-[#8B5E3C]';
    const glyph = (name: string, muted: boolean) => (
      <span className="relative flex items-center justify-center">
        <MaskIcon name={name} className={muted ? 'opacity-50' : undefined} />
        {muted ? <span className="absolute h-0.5 w-7 -rotate-45 bg-[#8B5E3C]" aria-hidden /> : null}
      </span>
    );
    const flipOn = canFlip && state.cameraOn;
    return (
      <div className="flex flex-col items-center gap-1.5">
        <span className="relative">
          <button type="button" onClick={() => void session.toggleMic()} className={railItem} aria-pressed={!state.micOn} aria-label={state.micOn ? 'Mute microphone' : 'Unmute microphone'}>
            <span className={railCircle}>{glyph(state.micOn ? 'mic-on' : 'mic', !state.micOn)}</span>
            Mic
          </button>
          <MicPicker control={session} ready className="absolute -left-2 -top-1" />
        </span>
        <button type="button" onClick={() => void session.toggleCamera()} className={railItem} aria-pressed={!state.cameraOn} aria-label={state.cameraOn ? 'Turn camera off' : 'Turn camera on'}>
          <span className={railCircle}>{glyph(state.cameraOn ? 'camera' : 'camera-off', !state.cameraOn)}</span>
          Camera
        </button>
        <button type="button" onClick={() => void session.flipCamera()} disabled={!flipOn} className={railItem} aria-label="Switch camera">
          <span className={railCircle}>{glyph('camera-flip', !flipOn)}</span>
          Flip
        </button>
        <button type="button" onClick={onQueue} className={railItem} aria-label={`Call queue, ${waiting} waiting`}>
          <span className={railCircle}>
            <MaskIcon name="list-ordered" />
          </span>
          {waiting > 0 ? (
            <span className="absolute -right-1.5 -top-1 flex h-4 min-w-[18px] items-center justify-center rounded-full bg-primary px-1 font-app text-[9px] font-bold leading-none text-white">
              {waiting}
            </span>
          ) : null}
          Queue
        </button>
        {state.call ? (
          <button type="button" onClick={onEndCall} disabled={state.endingCall} className={railItem} aria-label="End call">
            <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-primary text-white">
              <MaskIcon name="end-call" />
            </span>
            End Call
          </button>
        ) : null}
      </div>
    );
  }
  const item = clsx('relative flex flex-col items-center gap-0.5 font-app text-[11px] font-semibold', row ? 'text-app-primary-900' : 'text-white');
  // Phones: a little smaller, so the whole column fits a short screen with the call's extra button.
  const size = row ? 'h-11 w-11' : 'h-10 w-10';
  const circle = clsx(
    size,
    'flex items-center justify-center rounded-full border-2 border-app-primary-600 bg-app-secondary text-app-primary-700 disabled:opacity-70',
  );
  const off = 'border-app-neutral-400 bg-app-neutral-300 text-app-neutral-500';
  return (
    <div className={clsx('flex items-end', row ? 'flex-row flex-wrap justify-center gap-x-5 gap-y-2' : 'flex-col gap-1.5')}>
      <button type="button" onClick={() => void session.like()} disabled={state.hasLiked} className={item} aria-pressed={state.hasLiked} aria-label="Like">
        <span className={circle}>
          <Heart className={clsx('h-6 w-6', state.hasLiked && 'fill-primary text-primary')} aria-hidden />
        </span>
        {compactCount(state.likeCount)}
      </button>
      {/* Phones: during a call the column is for the call's buttons (as on the viewer's side). */}
      {row || !state.call ? (
        <button type="button" onClick={() => void share()} className={item} aria-label="Share">
          <span className={circle}>{shared ? <Check className="h-6 w-6" aria-hidden /> : <Share2 className="h-6 w-6" aria-hidden />}</span>
          {shared ? 'Copied' : 'Share'}
        </button>
      ) : null}
      <span className="relative">
        <button type="button" onClick={() => void session.toggleMic()} className={item} aria-pressed={!state.micOn} aria-label={state.micOn ? 'Mute microphone' : 'Unmute microphone'}>
          <span className={clsx(circle, !state.micOn && off)}>{state.micOn ? <Mic className="h-6 w-6" aria-hidden /> : <MicOff className="h-6 w-6" aria-hidden />}</span>
          Mic
        </button>
        <MicPicker control={session} ready className="absolute -right-2 -top-1" />
      </span>
      <button type="button" onClick={() => void session.toggleCamera()} className={item} aria-pressed={!state.cameraOn} aria-label={state.cameraOn ? 'Turn camera off' : 'Turn camera on'}>
        <span className={clsx(circle, !state.cameraOn && off)}>
          {state.cameraOn ? <Video className="h-6 w-6" aria-hidden /> : <VideoOff className="h-6 w-6" aria-hidden />}
        </span>
        Camera
      </button>
      {canFlip ? (
        <button type="button" onClick={() => void session.flipCamera()} disabled={!state.cameraOn} className={clsx(item, 'disabled:opacity-60')} aria-label="Switch camera">
          <span className={circle}>
            <SwitchCamera className="h-6 w-6" aria-hidden />
          </span>
          Flip
        </button>
      ) : null}
      <button type="button" onClick={onQueue} className={item} aria-label={`Call queue, ${waiting} waiting`}>
        <span className={circle}>
          <ListOrdered className="h-6 w-6" aria-hidden />
        </span>
        {waiting > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 font-app text-[11px] font-bold text-white ring-1 ring-white/80">
            {waiting}
          </span>
        ) : null}
        Queue
      </button>
      {row ? (
        <button type="button" onClick={onViewers} className={item} aria-label={`Viewers, ${state.viewerCount} watching`}>
          <span className={circle}>
            <Users className="h-6 w-6" aria-hidden />
          </span>
          Viewers
        </button>
      ) : null}
      {state.call ? (
        <button type="button" onClick={onEndCall} disabled={state.endingCall} className={item} aria-label="End call">
          <span className={clsx(size, 'flex items-center justify-center rounded-full border-2 border-primary bg-primary text-white')}>
            <PhoneOff className="h-6 w-6" aria-hidden />
          </span>
          End call
        </button>
      ) : null}
    </div>
  );
}

// ---- After the stream ----

function EndedState({ state, onContinue, onAgain }: { state: HostState; onContinue: () => void; onAgain: () => void }) {
  const copy = endedCopy(state.endReason);
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 overflow-y-auto bg-black/85 p-6 text-center">
      <p className="font-app text-[22px] font-semibold text-white">{copy.title}</p>
      <p className="max-w-sm font-app text-[15px] text-white/75">{state.error ?? copy.text}</p>
      <button type="button" onClick={copy.canContinue ? onContinue : onAgain} className="rounded-full bg-primary px-6 py-2.5 font-app text-[16px] font-semibold text-white">
        {copy.canContinue ? 'Continue live' : 'Go live again'}
      </button>
      <Link href={HOME} className="rounded-full border border-white/60 px-6 py-2.5 font-app text-[16px] text-white">
        Back to Home
      </Link>
    </div>
  );
}
