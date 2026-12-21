// One live stream, host side (doc 18). The same family as LiveSession (lib/live/session.ts): one plain object owns one
// Room for the whole stream and React only reads its state.
// - Camera first, room second: the preview opens camera + mic before the server is asked for anything, so a blocked
//   camera never starts a stream. Go Live creates the room, connects once and publishes the two tracks that are
//   already running. They stay published for the whole stream (mute = track mute, flip = restartTrack).
// - A stream that is already running (page reloaded, connection lost, live on the phone) is resumed with a host
//   token; a second room is never made.
// - The caller is found by identity (= userId) from `call-mode:active` and the host queue. Web callers publish on
//   their viewer connection; app callers leave and come back as a new participant with the same identity. Both land
//   in the same video element.
// - Only the host and the active caller can ever publish (the server gives and takes the permission), so the host
//   subscribes to whatever is published and plays only the active caller's tracks. Nothing is unsubscribed on
//   purpose; the one exception is the watchdog for a caller video that never arrives.
// - Chat and gifts are saved to the room's metadata by the host, in the app's shape, for late joiners.

import { watchMicLoss } from '@/lib/call/mic-devices';
import { liveMediaProblemText } from '@/lib/call/media-check';
import {
  decodeLiveMessage,
  dedupeMessages,
  encodeLiveMessage,
  firstName,
  giftFromMessage,
  MAX_CHAT_MESSAGES,
  MAX_GIFTS,
  mergeGifts,
  newChatMessageId,
  parseRoomHistory,
  sanitizeChatText,
  type LiveChatMessage,
  type LiveDataMessage,
  type LiveGift,
} from '@/lib/live/messages';
import {
  classifyHostError,
  NOT_ENABLED_MESSAGE,
  type CallSlotPrices,
  type HostQueueEntry,
  type HostQueueList,
  type LiveHostApi,
  type SavedGift,
} from '@/lib/live/host-api';
import {
  LIVE_ROOM_EVENTS,
  type LiveActiveCall,
  type LiveCallLock,
  type LiveLocalTrack,
  type LiveRemoteParticipant,
  type LiveRemotePublication,
  type LiveRoom,
  type LiveTrack,
} from '@/lib/live/session';

export type HostPhase =
  | 'idle'
  /** Camera and mic are open, nothing is sent yet. */
  | 'preview'
  /** Go Live (or Continue live) tapped: room, connect, publish. */
  | 'starting'
  | 'live'
  | 'reconnecting'
  /** End stream tapped: the server is closing the room. */
  | 'ending'
  | 'ended';

export type HostEndReason =
  /** I ended the stream. */
  | 'ended'
  /** The server closed the room (ended from another device, or away for too long). */
  | 'room-ended'
  | 'connection-lost'
  /** The same account went live on this room from somewhere else (the app or another tab). */
  | 'other-device'
  /** The page was left without ending the stream: it keeps running on the server. */
  | 'left';

export type HostRoomInfo = { roomId: string; roomName: string; priceNpr: number | null };

export type HostViewer = { id: string; name: string };

export type HostJoin = { id: string; name: string; sentAt: string };

export type HostNotice = { id: number; title: string; text: string };

export type HostState = {
  phase: HostPhase;
  endReason: HostEndReason | null;
  /** A problem, in words. Cleared by the next action. */
  error: string | null;
  /** Go Live was refused because a stream of mine is already running: offer to continue it. */
  alreadyLive: boolean;
  /** Going live is not switched on for this account (admin setting). */
  notEnabled: boolean;
  room: HostRoomInfo | null;
  /** This session joined a stream that was already running. */
  resumed: boolean;
  micOn: boolean;
  cameraOn: boolean;
  facing: 'user' | 'environment';
  viewerCount: number;
  viewers: HostViewer[];
  likeCount: number;
  hasLiked: boolean;
  messages: LiveChatMessage[];
  gifts: LiveGift[];
  /** "X joined" lines (newest last). */
  joins: HostJoin[];
  queue: HostQueueList | null;
  /** The paid call going on. */
  call: LiveActiveCall | null;
  /** The caller is in the room / their camera reaches us. */
  caller: { present: boolean; cameraOn: boolean };
  /** The browser blocks sound until a tap: call startAudio() from one. */
  audioBlocked: boolean;
  endingCall: boolean;
  togglingQueue: boolean;
  /** The viewer being removed right now. */
  kicking: string | null;
  /** Something to toast once. */
  notice: HostNotice | null;
};

export type HostMediaElements = {
  /** My own camera. */
  selfVideo?: HTMLVideoElement | null;
  /** The caller's camera (split screen). */
  callerVideo?: HTMLVideoElement | null;
  /** The caller's sound: one <audio> per track is created inside this element. */
  audio?: HTMLElement | null;
};

export type HostSessionOptions = {
  /** The astrologer (identity in the room = id). */
  me: { id: string; name: string };
  api: LiveHostApi;
  /** A fresh, unconnected room. */
  createRoom: () => Promise<LiveRoom> | LiveRoom;
  /** Camera + microphone (asks the browser; call from a tap). */
  createTracks: (options: { facingMode: 'user' | 'environment' }) => Promise<LiveLocalTrack[]>;
  /** Words for a refused request. */
  describeError?: (error: unknown, fallback: string) => string;
  now?: () => number;
  /** How often to re-read the queue (the app: 10 s). 0 = never. */
  queuePollMs?: number;
  /** One call or stream per browser (lib/call/tab-lock.ts). Resolves null while another tab or call holds it. */
  takeCallLock?: () => Promise<LiveCallLock | null>;
};

const NO_CALL_LOCK: LiveCallLock = { release: () => {} };

/** livekit DisconnectReason values (checked against the package in host-session.test.ts). */
export const HOST_DISCONNECT = { DuplicateIdentity: 2, RoomDeleted: 5 } as const;

export const MEDIA_PROBLEM =
  'Camera and microphone access are needed to go live. Allow them for this site and try again.';
export const OTHER_CALL_PROBLEM = 'A call is open on this device. End it first, then go live.';
const START_PROBLEM = 'Could not start the live stream. Check your internet connection and try again.';
const RESUME_PROBLEM = 'Could not rejoin your live stream. Check your internet connection and try again.';
const ALREADY_LIVE_PROBLEM = 'You already have a live stream running.';
const END_PROBLEM = 'Could not end the stream. Check your internet connection and try again.';
const END_CALL_PROBLEM = 'Could not end the call.';
const QUEUE_PROBLEM = 'Could not update the queue.';
const KICK_PROBLEM = 'Could not remove this viewer.';

const DEFAULT_QUEUE_POLL_MS = 10_000;
/** The app's numbers (useLiveChatMessages): save 400 ms after the last change, one retry 2 s after a failure. */
export const HISTORY_SAVE_DELAY_MS = 400;
export const HISTORY_RETRY_MS = 2_000;
/** The app's "X joined" cap (MAX_LIVE_CHAT_JOIN_ITEMS). */
export const MAX_JOINS = 8;
/** The app's caller-video watchdog (useCallModeTrackPolicy): asked again after 4 s without video, up to 3 times. */
export const UNSTICK_AFTER_MS = 4_000;
export const UNSTICK_POLL_MS = 2_000;
export const UNSTICK_RESUBSCRIBE_MS = 400;
export const UNSTICK_MAX_TRIES = 3;
/** A call that ends this close to its slot's end time ran out of time; earlier than that, the caller left. */
export const SLOT_END_SLACK_MS = 5_000;
/** The server's limits on what the room's metadata may hold (live-chat.dto.ts). */
const SAVED_NAME_MAX = 80;
const SAVED_IMAGE_URL_MAX = 500;

type RemoteTrack = { identity: string; kind: string };

export class HostSession {
  private state: HostState;
  private readonly listeners = new Set<() => void>();
  private readonly opts: HostSessionOptions;
  private readonly now: () => number;

  private room: LiveRoom | null = null;
  private connected = false;
  private ending = false;
  private readonly detachers: Array<() => void> = [];
  private noticeSeq = 0;

  private elements: HostMediaElements = {};
  private myVideo: LiveLocalTrack | null = null;
  private myAudio: LiveLocalTrack | null = null;
  private callLock: LiveCallLock | null = null;
  private flipping = false;
  private opening = false;

  /** Every remote track we are subscribed to, and whose it is. Only the active caller's are played. */
  private readonly remoteTracks = new Map<LiveTrack, RemoteTrack>();
  private callerVideoTrack: LiveTrack | null = null;
  private readonly audioElements = new Map<LiveTrack, HTMLMediaElement>();

  private queueTimer: ReturnType<typeof setInterval> | null = null;
  private queueInFlight = false;
  /** When a room message last set the call: an older queue answer can't undo it. */
  private callMessageAt = 0;
  /** Who was waiting / called at the last queue answer, for the two toasts. Null until the first answer. */
  private lastWaiting: Set<string> | null = null;
  private lastCalled: string | null = null;

  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly knownParticipants = new Set<string>();

  private watchTimer: ReturnType<typeof setInterval> | null = null;
  private readonly stuckSince = new Map<LiveRemotePublication, number>();
  private readonly unstickTries = new Map<LiveRemotePublication, number>();
  private readonly unstickTimers = new Set<ReturnType<typeof setTimeout>>();

  constructor(opts: HostSessionOptions) {
    this.opts = opts;
    this.now = opts.now ?? Date.now;
    this.state = {
      phase: 'idle',
      endReason: null,
      error: null,
      alreadyLive: false,
      notEnabled: false,
      room: null,
      resumed: false,
      micOn: false,
      cameraOn: false,
      facing: 'user',
      viewerCount: 0,
      viewers: [],
      likeCount: 0,
      hasLiked: false,
      messages: [],
      gifts: [],
      joins: [],
      queue: null,
      call: null,
      caller: { present: false, cameraOn: false },
      audioBlocked: false,
      endingCall: false,
      togglingQueue: false,
      kicking: null,
      notice: null,
    };
  }

  // ---- For React (useSyncExternalStore) ----

  getState = (): HostState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** The elements video and sound play into. They should stay mounted; calling again moves the tracks over. */
  setMediaElements(elements: HostMediaElements): void {
    const previous = this.elements;
    this.elements = { ...previous, ...elements };
    this.moveTrack(this.myVideo, previous.selfVideo, this.elements.selfVideo);
    this.moveTrack(this.callerVideoTrack, previous.callerVideo, this.elements.callerVideo);
    if (previous.audio !== this.elements.audio) {
      for (const el of this.audioElements.values()) {
        el.remove();
        this.elements.audio?.appendChild(el);
      }
    }
  }

  // ---- Before the stream ----

  /**
   * Opens camera and microphone for the preview (call from a tap). Nothing is sent anywhere yet. A problem leaves
   * the session where it was, so the same call is the retry.
   */
  async openPreview(): Promise<void> {
    if (this.state.phase !== 'idle' || this.opening || this.ending) return;
    this.opening = true;
    this.set({ error: null });
    try {
      let lock: LiveCallLock | null = NO_CALL_LOCK;
      if (this.opts.takeCallLock) lock = await this.opts.takeCallLock().catch(() => NO_CALL_LOCK);
      if (this.ending) return lock?.release();
      if (!lock) return this.set({ error: OTHER_CALL_PROBLEM });

      let tracks: LiveLocalTrack[];
      try {
        tracks = await this.opts.createTracks({ facingMode: this.state.facing });
      } catch (error) {
        lock.release();
        if (!this.ending) this.set({ error: liveMediaProblemText(error, MEDIA_PROBLEM, 'try again') });
        return;
      }
      const video = tracks.find(t => t.kind === 'video') ?? null;
      const audio = tracks.find(t => t.kind === 'audio') ?? null;
      if (this.ending || !video || !audio) {
        for (const t of tracks) t.stop();
        lock.release();
        if (!this.ending) this.set({ error: MEDIA_PROBLEM });
        return;
      }
      this.callLock = lock;
      this.myVideo = video;
      this.myAudio = audio;
      // The microphone in use went away mid-stream: say so (it moved to the default one, or went silent).
      watchMicLoss(audio, outcome => {
        if (this.myAudio !== audio || this.ending) return;
        this.set({
          ...(outcome === 'silent' ? { micOn: false } : {}),
          notice: this.notice('Microphone disconnected', outcome === 'moved' ? 'Now using your default microphone' : 'Reconnect it or choose another microphone, then unmute'),
        });
      });
      const selfVideo = this.elements.selfVideo;
      if (selfVideo) video.attach(selfVideo);
      this.set({ phase: 'preview', micOn: true, cameraOn: true });
    } finally {
      this.opening = false;
    }
  }

  /** Starts a new stream with these call prices (fixed for the stream). */
  async goLive(prices: CallSlotPrices): Promise<void> {
    if (this.state.phase !== 'preview') return;
    this.set({ phase: 'starting', error: null, alreadyLive: false, notEnabled: false });
    let created;
    try {
      created = await this.opts.api.createRoom(prices);
    } catch (error) {
      if (this.ending) return;
      const kind = classifyHostError(error);
      this.set({
        phase: 'preview',
        alreadyLive: kind === 'already-live',
        notEnabled: kind === 'not-enabled',
        error:
          kind === 'already-live'
            ? ALREADY_LIVE_PROBLEM
            : kind === 'not-enabled'
              ? NOT_ENABLED_MESSAGE
              : this.describe(error, START_PROBLEM),
      });
      return;
    }
    const info: HostRoomInfo = {
      roomId: created.roomId,
      roomName: created.roomName,
      priceNpr: created.callSlotPriceNpr ?? created.callSlotPrices?.npr ?? prices.npr,
    };
    const ok = await this.connectAndPublish(info, created.token, created.liveKitUrl, false);
    // A room nobody is hosting would sit in the live list (followers were already told): take it down again.
    if (!ok) await this.opts.api.endRoom().catch(() => undefined);
  }

  /** Continues a stream of mine that is already running (same room, same prices). */
  async resume(room: HostRoomInfo): Promise<void> {
    if (this.state.phase !== 'preview') return;
    this.set({ phase: 'starting', error: null, alreadyLive: false });
    let token;
    try {
      token = await this.opts.api.hostToken(room.roomName);
    } catch (error) {
      if (this.ending) return;
      // 404: it ended meanwhile; the page then offers a new stream.
      this.set({
        phase: 'preview',
        error: classifyHostError(error) === 'not-live' ? null : this.describe(error, RESUME_PROBLEM),
      });
      return;
    }
    await this.connectAndPublish(room, token.token, token.liveKitUrl, true);
  }

  /** One connect, then my two tracks. False (and back to the preview) when the stream did not start. */
  private async connectAndPublish(info: HostRoomInfo, token: string, url: string, resumed: boolean): Promise<boolean> {
    const video = this.myVideo;
    const audio = this.myAudio;
    if (this.ending || !video || !audio) return false;
    let room: LiveRoom | null = null;
    try {
      room = await this.opts.createRoom();
      if (this.ending) return false;
      this.room = room;
      this.listen(room);
      await room.connect(url, token);
      this.connected = true;
      if (this.ending) return false;
      await room.localParticipant.publishTrack(video);
      if (this.ending) return false;
      await room.localParticipant.publishTrack(audio);
    } catch {
      this.connected = false;
      for (const detach of this.detachers.splice(0)) detach();
      this.room = null;
      await room?.disconnect().catch(() => undefined);
      if (!this.ending) this.set({ phase: 'preview', error: resumed ? RESUME_PROBLEM : START_PROBLEM });
      return false;
    }
    if (this.ending) return false;

    for (const p of room.remoteParticipants.values()) this.knownParticipants.add(p.identity);
    const history = parseRoomHistory(room.metadata);
    this.set({
      phase: 'live',
      room: info,
      resumed,
      error: null,
      audioBlocked: !room.canPlaybackAudio,
      messages: dedupeMessages([...history.messages, ...this.state.messages]),
      gifts: mergeGifts(this.state.gifts, history.gifts),
    });
    this.syncParticipants();
    this.startTimers();
    void this.refreshQueue();
    void this.opts.api
      .likeStatus(info.roomId)
      .then(r => !this.ending && this.set({ likeCount: r.likeCount, hasLiked: r.hasLiked }))
      .catch(() => undefined);
    return true;
  }

  // ---- During the stream ----

  /** Moves my microphone to another device (the picker on the mic button): the same track, nothing republished. */
  async switchMic(deviceId: string): Promise<boolean> {
    const track = this.myAudio;
    if (!track?.setDeviceId) return false;
    const before = this.micDeviceId();
    try {
      // "exact": asked for plainly, Chrome and Edge hand back the default microphone instead of the picked one.
      if ((await track.setDeviceId({ exact: deviceId })) !== false) return true;
    } catch {
      // Falls through to going back.
    }
    // It could not be opened (Firefox asks about each new microphone, and "Not now" lands here; or the device is
    // busy). LiveKit stops the old microphone BEFORE it opens the new one, so go back to it, or say we are silent.
    try {
      await track.setDeviceId(before ? { exact: before } : 'default');
      if (this.myAudio === track) this.set({ notice: this.notice('Microphone not changed', 'That microphone could not be used') });
    } catch {
      await track.mute().catch(() => undefined);
      if (this.myAudio === track) this.set({ micOn: false, notice: this.notice('Microphone is off', 'Choose another microphone, then unmute') });
    }
    return false;
  }

  micDeviceId(): string | undefined {
    return this.myAudio?.mediaStreamTrack?.getSettings().deviceId;
  }

  async toggleMic(): Promise<void> {
    const track = this.myAudio;
    if (!track || !this.hasMedia()) return;
    const next = !this.state.micOn;
    try {
      await (next ? track.unmute() : track.mute());
      this.set({ micOn: next });
    } catch {
      // Keep what we had.
    }
  }

  async toggleCamera(): Promise<void> {
    const track = this.myVideo;
    if (!track || !this.hasMedia()) return;
    const next = !this.state.cameraOn;
    try {
      await (next ? track.unmute() : track.mute());
      this.set({ cameraOn: next });
    } catch {
      // Keep what we had.
    }
  }

  /** Front/back camera on phones: the same track restarts, nothing is republished. */
  async flipCamera(): Promise<void> {
    const track = this.myVideo;
    if (!track?.restartTrack || !this.hasMedia() || this.flipping) return;
    const facing = this.state.facing === 'user' ? 'environment' : 'user';
    this.flipping = true;
    try {
      await track.restartTrack({ facingMode: facing });
      this.set({ facing });
    } catch {
      // One camera, or the other one is busy.
    } finally {
      this.flipping = false;
    }
  }

  /** Lets the caller's sound play. Call from a tap when `audioBlocked`. */
  async startAudio(): Promise<void> {
    if (!this.room) return;
    await this.room.startAudio().catch(() => undefined);
    this.set({ audioBlocked: !this.room.canPlaybackAudio });
  }

  /** Publishes a chat line to the room (the app's shape); shown at once on our side and saved for late joiners. */
  sendChat(rawText: string): boolean {
    const text = sanitizeChatText(rawText);
    if (!text || !this.room || !this.live()) return false;
    const message: LiveChatMessage = {
      type: 'chat:message',
      messageId: newChatMessageId(this.opts.me.id, this.now()),
      senderId: this.opts.me.id,
      senderName: this.opts.me.name.trim() || 'Astrologer',
      text,
      sentAt: new Date(this.now()).toISOString(),
    };
    this.addMessage(message);
    void this.room.localParticipant.publishData(encodeLiveMessage(message), { reliable: true }).catch(() => undefined);
    return true;
  }

  async like(): Promise<void> {
    const room = this.state.room;
    if (this.state.hasLiked || !room || !this.live()) return;
    this.set({ hasLiked: true, likeCount: this.state.likeCount + 1 });
    try {
      const r = await this.opts.api.like(room.roomId);
      this.set({ likeCount: r.likeCount, hasLiked: r.hasLiked });
    } catch {
      this.set({ hasLiked: false, likeCount: Math.max(0, this.state.likeCount - 1) });
    }
  }

  /** Re-reads the call queue now. */
  async refreshQueue(): Promise<void> {
    const room = this.state.room;
    if (!room || !this.live() || this.queueInFlight) return;
    this.queueInFlight = true;
    const askedAt = this.now();
    try {
      const queue = await this.opts.api.queue(room.roomId);
      if (!this.ending) this.applyQueue(queue, askedAt);
    } catch (error) {
      // The room is gone (ended from another device, or away too long).
      if (!this.ending && classifyHostError(error) === 'not-live') await this.finish('room-ended', null);
    } finally {
      this.queueInFlight = false;
    }
  }

  /** Accept new callers on/off. */
  async toggleQueue(): Promise<void> {
    const room = this.state.room;
    if (!room || !this.live() || this.state.togglingQueue) return;
    this.set({ togglingQueue: true, error: null });
    try {
      const r = await this.opts.api.toggleQueue(room.roomId);
      if (this.ending) return;
      if (this.state.queue) this.set({ queue: { ...this.state.queue, isQueueOpen: r.isQueueOpen } });
      this.set({
        notice: r.isQueueOpen
          ? this.notice('Queue opened', 'Viewers can join the call queue again')
          : this.notice('Queue closed', 'New callers cannot join until you reopen the queue'),
      });
      void this.refreshQueue();
    } catch (error) {
      if (!this.ending) this.set({ error: this.describe(error, QUEUE_PROBLEM) });
    } finally {
      this.set({ togglingQueue: false });
    }
  }

  /** Ends the active caller's slot; they go back to watching. */
  async endCall(): Promise<void> {
    const room = this.state.room;
    if (!room || !this.state.call || this.state.endingCall || !this.live()) return;
    this.set({ endingCall: true, error: null });
    try {
      await this.opts.api.endCall(room.roomId);
      if (this.ending) return;
      this.callMessageAt = this.now();
      this.setCall(null);
      this.set({ notice: this.notice('Call ended', 'Caller has been returned to the stream') });
      void this.refreshQueue();
    } catch (error) {
      if (!this.ending) this.set({ error: this.describe(error, END_CALL_PROBLEM) });
    } finally {
      this.set({ endingCall: false });
    }
  }

  /** Removes a viewer for the rest of the stream. True when the server did it. */
  async kick(identity: string): Promise<boolean> {
    const room = this.state.room;
    if (!room || !this.live() || this.state.kicking) return false;
    this.set({ kicking: identity, error: null });
    try {
      await this.opts.api.kick(room.roomName, identity);
      return true;
    } catch (error) {
      if (!this.ending) this.set({ error: this.describe(error, KICK_PROBLEM) });
      return false;
    } finally {
      this.set({ kicking: null });
    }
  }

  clearNotice(): void {
    this.set({ notice: null });
  }

  clearError(): void {
    this.set({ error: null });
  }

  /** The stream that was in the way of Go Live is gone (it was ended from the page): a plain preview again. */
  clearConflict(): void {
    this.set({ alreadyLive: false, error: null });
  }

  // ---- Leaving ----

  /** Ends the stream for everyone. A failure keeps the stream running and says so. */
  async endLive(): Promise<void> {
    const phase = this.state.phase;
    if (phase !== 'live' && phase !== 'reconnecting') return;
    this.set({ phase: 'ending', error: null });
    try {
      await this.opts.api.endRoom();
    } catch (error) {
      if (this.ending) return;
      // 404 = it is over already: that is what was asked for.
      if (classifyHostError(error) !== 'not-live') {
        this.set({ phase: this.connected ? 'live' : 'reconnecting', error: this.describe(error, END_PROBLEM) });
        return;
      }
    }
    await this.finish('ended', null);
  }

  /**
   * Leaves without ending the stream (the page is going away): the room stays on the server, which closes it by
   * itself if the host stays away. Also closes a preview. Safe to call more than once and from anywhere.
   */
  leave(): Promise<void> {
    return this.finish('left', null);
  }

  // ---- Inside ----

  private live(): boolean {
    return this.state.phase === 'live' || this.state.phase === 'reconnecting';
  }

  /** Mic and camera buttons work in the preview and during the stream. */
  private hasMedia(): boolean {
    return this.state.phase === 'preview' || this.live();
  }

  private listen(room: LiveRoom): void {
    const on = (event: string, listener: (...args: never[]) => void) => {
      room.on(event, listener);
      this.detachers.push(() => room.off(event, listener));
    };
    const guard = (fn: (...args: never[]) => void) =>
      ((...args: never[]) => {
        if (!this.ending) fn(...args);
      }) as (...args: never[]) => void;

    on(
      LIVE_ROOM_EVENTS.ParticipantConnected,
      guard(((participant: LiveRemoteParticipant) => {
        this.noteJoin(participant);
        this.syncParticipants();
      }) as (...args: never[]) => void),
    );
    on(LIVE_ROOM_EVENTS.ParticipantDisconnected, guard(() => this.syncParticipants()));
    on(LIVE_ROOM_EVENTS.TrackPublished, guard(() => this.syncParticipants()));
    on(LIVE_ROOM_EVENTS.TrackUnpublished, guard(() => this.syncParticipants()));
    on(
      LIVE_ROOM_EVENTS.TrackSubscribed,
      guard(((track: LiveTrack, _publication: LiveRemotePublication, participant: LiveRemoteParticipant) => {
        this.remoteTracks.set(track, { identity: participant.identity, kind: track.kind });
        this.syncCallerMedia();
        this.syncParticipants();
      }) as (...args: never[]) => void),
    );
    on(
      LIVE_ROOM_EVENTS.TrackUnsubscribed,
      guard(((track: LiveTrack) => {
        this.remoteTracks.delete(track);
        this.syncCallerMedia();
        this.syncParticipants();
      }) as (...args: never[]) => void),
    );
    on(LIVE_ROOM_EVENTS.TrackMuted, guard(() => this.syncParticipants()));
    on(LIVE_ROOM_EVENTS.TrackUnmuted, guard(() => this.syncParticipants()));
    on(
      LIVE_ROOM_EVENTS.DataReceived,
      guard(((payload: Uint8Array) => {
        const message = decodeLiveMessage(payload);
        if (message) void this.onMessage(message);
      }) as (...args: never[]) => void),
    );
    on(
      LIVE_ROOM_EVENTS.Reconnecting,
      guard(() => {
        if (this.state.phase === 'live') this.set({ phase: 'reconnecting' });
      }),
    );
    on(
      LIVE_ROOM_EVENTS.Reconnected,
      guard(() => {
        if (this.state.phase === 'reconnecting') this.set({ phase: 'live' });
        this.syncParticipants();
        void this.refreshQueue();
      }),
    );
    on(LIVE_ROOM_EVENTS.Disconnected, ((reason?: number) => {
      if (this.ending || !this.connected) return;
      this.connected = false;
      void this.finish(
        reason === HOST_DISCONNECT.DuplicateIdentity
          ? 'other-device'
          : reason === HOST_DISCONNECT.RoomDeleted
            ? this.closedReason()
            : 'connection-lost',
        null,
      );
    }) as (...args: never[]) => void);
    on(LIVE_ROOM_EVENTS.AudioPlaybackStatusChanged, guard(() => this.set({ audioBlocked: !room.canPlaybackAudio })));
  }

  private async onMessage(message: LiveDataMessage): Promise<void> {
    switch (message.type) {
      case 'chat:message':
        this.addMessage(message);
        return;
      case 'gift:sent':
        this.set({ gifts: mergeGifts(this.state.gifts, [giftFromMessage(message)]) });
        this.scheduleSave();
        return;
      case 'react:sync':
        this.set({ likeCount: message.likeCount });
        return;
      case 'queue:open-changed':
        if (this.state.queue) this.set({ queue: { ...this.state.queue, isQueueOpen: message.isQueueOpen } });
        void this.refreshQueue();
        return;
      case 'queue:update':
      case 'queue:no-show':
        void this.refreshQueue();
        return;
      case 'call-mode:active':
        this.callMessageAt = this.now();
        this.setCall({
          mode: message.callType,
          callerId: message.callerId,
          callerName: message.callerName ?? null,
          kickAt: ms(message.kickAt),
        });
        void this.refreshQueue();
        return;
      case 'call-mode:cleared':
        this.callMessageAt = this.now();
        this.callEndedNotice();
        this.setCall(null);
        void this.refreshQueue();
        return;
      case 'room:ended':
        await this.finish(this.closedReason(), null);
        return;
      default:
        // Messages for viewers (your turn, accepted, kicked): nothing for the host.
        return;
    }
  }

  /** The room closed: my own End stream (the server's goodbye can beat the request's answer), or not my doing. */
  private closedReason(): HostEndReason {
    return this.state.phase === 'ending' ? 'ended' : 'room-ended';
  }

  /**
   * The call is over and I did not end it (End call says so itself). The room's message carries no reason, so the
   * slot's end time tells a finished slot from a caller who left early.
   */
  private callEndedNotice(): void {
    const call = this.state.call;
    if (!call || this.state.endingCall || this.ending) return;
    const timeUp = call.kickAt != null && this.now() >= call.kickAt - SLOT_END_SLACK_MS;
    this.set({
      notice: timeUp
        ? this.notice('Call time is over', 'Caller has been returned to the stream')
        : this.notice('Caller left the call', call.callerName?.trim() || ''),
    });
  }

  private setCall(call: LiveActiveCall | null): void {
    this.set({ call });
    this.syncCallerMedia();
    this.syncParticipants();
  }

  /** `askedAt`: when the request left, so an answer older than the latest room message doesn't undo it. */
  private applyQueue(queue: HostQueueList, askedAt: number): void {
    this.set({ queue });
    if (askedAt >= this.callMessageAt) {
      const active = queue.entries.find(e => e.status === 'active') ?? null;
      if (!active) this.callEndedNotice();
      this.setCall(
        active
          ? { mode: active.callType, callerId: active.userId, callerName: active.userName, kickAt: active.kickAt ? ms(active.kickAt) : null }
          : null,
      );
    }
    this.queueToasts(queue.entries);
  }

  /** The app's two host toasts: someone new is waiting, and the next caller was invited. Not for the first answer. */
  private queueToasts(entries: HostQueueEntry[]): void {
    const waiting = entries.filter(e => e.status === 'waiting');
    const waitingIds = new Set(waiting.map(e => e.userId));
    const called = entries.find(e => e.status === 'called') ?? null;
    const before = this.lastWaiting;
    const calledBefore = this.lastCalled;
    this.lastWaiting = waitingIds;
    this.lastCalled = called?.userId ?? null;
    if (!before) return;
    const fresh = waiting.find(e => !before.has(e.userId));
    if (called && called.userId !== calledBefore) {
      this.set({ notice: this.notice('Caller is up next', called.userName) });
    } else if (fresh && waitingIds.size > before.size) {
      this.set({ notice: this.notice('New caller joined the queue', `${fresh.userName} · #${fresh.position}`) });
    }
  }

  private addMessage(message: LiveChatMessage): void {
    if (this.state.messages.some(m => m.messageId === message.messageId)) return;
    this.set({ messages: dedupeMessages([...this.state.messages, message]) });
    this.scheduleSave();
  }

  /** "X joined" for someone we have not seen in this stream yet (the app shows these to the host only). */
  private noteJoin(participant: LiveRemoteParticipant): void {
    if (participant.identity === this.opts.me.id || this.knownParticipants.has(participant.identity)) return;
    this.knownParticipants.add(participant.identity);
    const sentAt = new Date(this.now()).toISOString();
    const join: HostJoin = {
      id: `join-${participant.identity}-${sentAt}`,
      name: firstName(participantName(participant)),
      sentAt,
    };
    this.set({ joins: [...this.state.joins, join].slice(-MAX_JOINS) });
  }

  // ---- Inside: chat history for late joiners ----

  private scheduleSave(): void {
    if (!this.live()) return;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveNow(false), HISTORY_SAVE_DELAY_MS);
  }

  private saveNow(isRetry: boolean): void {
    this.saveTimer = null;
    const room = this.state.room;
    if (!room || this.ending) return;
    const messages = this.state.messages
      .slice(-MAX_CHAT_MESSAGES)
      .map(({ messageId, senderId, senderName, text, sentAt }) => ({
        messageId,
        senderId,
        senderName: senderName.slice(0, SAVED_NAME_MAX),
        text,
        sentAt,
      }));
    const gifts: SavedGift[] = this.state.gifts.slice(-MAX_GIFTS).map(g => ({
      id: g.id,
      name: firstName(g.senderName).slice(0, SAVED_NAME_MAX),
      giftTitle: g.giftTitle,
      sentAt: g.sentAt,
      // One over-long link would make the server refuse the whole save.
      ...(g.giftImageUrl && g.giftImageUrl.length <= SAVED_IMAGE_URL_MAX ? { giftImageUrl: g.giftImageUrl } : {}),
    }));
    void this.opts.api.saveHistory(room.roomName, messages, gifts).catch(() => {
      // One retry with whatever is latest by then; a newer change replaces this timer anyway.
      if (isRetry || this.ending || this.saveTimer) return;
      this.saveTimer = setTimeout(() => this.saveNow(true), HISTORY_RETRY_MS);
    });
  }

  // ---- Inside: who is here, and the caller's media ----

  private callerId(): string | null {
    return this.state.call?.callerId ?? null;
  }

  /** Viewers (role `viewer`, like the app counts them) and what the caller is doing, from the room. */
  private syncParticipants(): void {
    const room = this.room;
    if (!room) return;
    const callerId = this.callerId();
    const viewers: HostViewer[] = [];
    let caller: LiveRemoteParticipant | undefined;
    for (const p of room.remoteParticipants.values()) {
      if (p.identity === this.opts.me.id) continue;
      if (roleOf(p) === 'viewer') viewers.push({ id: p.identity, name: participantName(p) });
      if (callerId && p.identity === callerId) caller = p;
    }
    this.set({
      viewers: sameViewers(this.state.viewers, viewers) ? this.state.viewers : viewers,
      viewerCount: viewers.length,
      caller: { present: !!caller, cameraOn: !!caller?.isCameraEnabled && !!this.callerVideoTrack },
    });
  }

  /** Plays the active caller's tracks and nothing else. Tracks that arrived before the call was known wait here. */
  private syncCallerMedia(): void {
    const callerId = this.callerId();
    let video: LiveTrack | null = null;
    for (const [track, owner] of this.remoteTracks) {
      const mine = !!callerId && owner.identity === callerId;
      if (owner.kind === 'video') {
        if (mine) video = track; // the newest one wins (an app caller who came back)
      } else if (owner.kind === 'audio') {
        const playing = this.audioElements.get(track);
        if (mine && !playing) {
          const el = track.attach();
          this.audioElements.set(track, el);
          this.elements.audio?.appendChild(el);
        } else if (!mine && playing) {
          this.dropAudio(track, playing);
        }
      }
    }
    for (const [track, el] of this.audioElements) if (!this.remoteTracks.has(track)) this.dropAudio(track, el);
    this.swapCallerVideo(video);
  }

  private dropAudio(track: LiveTrack, el: HTMLMediaElement): void {
    track.detach(el);
    el.remove();
    this.audioElements.delete(track);
  }

  private swapCallerVideo(track: LiveTrack | null): void {
    const current = this.callerVideoTrack;
    if (current === track) return;
    const element = this.elements.callerVideo;
    if (current && element) current.detach(element);
    if (track && element) track.attach(element);
    this.callerVideoTrack = track;
  }

  private moveTrack(
    track: LiveTrack | null,
    from: HTMLMediaElement | null | undefined,
    to: HTMLMediaElement | null | undefined,
  ): void {
    if (!track || from === to) return;
    if (from) track.detach(from);
    if (to) track.attach(to);
  }

  /**
   * The caller's camera is published but never reaches us (a LiveKit negotiation fault the app met in July 2026:
   * the subscription stays pending forever, with no event and no error). Asking again starts a new round.
   */
  private watchCallerVideo(): void {
    const room = this.room;
    const callerId = this.callerId();
    if (!room || !callerId || !this.live()) return;
    const caller = room.remoteParticipants.get(callerId);
    if (!caller) return;
    const now = this.now();
    for (const pub of caller.trackPublications.values()) {
      if (pub.kind !== 'video') continue;
      if (pub.isSubscribed) {
        this.stuckSince.delete(pub);
        this.unstickTries.delete(pub);
        continue;
      }
      const since = this.stuckSince.get(pub);
      if (since === undefined) {
        this.stuckSince.set(pub, now);
        continue;
      }
      const tries = this.unstickTries.get(pub) ?? 0;
      if (now - since < UNSTICK_AFTER_MS || tries >= UNSTICK_MAX_TRIES) continue;
      this.unstickTries.set(pub, tries + 1);
      this.stuckSince.set(pub, now);
      try {
        pub.setSubscribed(false);
      } catch {
        continue;
      }
      const timer = setTimeout(() => {
        this.unstickTimers.delete(timer);
        if (this.ending) return;
        try {
          pub.setSubscribed(true);
        } catch {
          // The caller left meanwhile.
        }
      }, UNSTICK_RESUBSCRIBE_MS);
      this.unstickTimers.add(timer);
    }
  }

  private startTimers(): void {
    const every = this.opts.queuePollMs ?? DEFAULT_QUEUE_POLL_MS;
    if (every > 0) this.queueTimer = setInterval(() => void this.refreshQueue(), every);
    this.watchTimer = setInterval(() => this.watchCallerVideo(), UNSTICK_POLL_MS);
  }

  private stopTimers(): void {
    if (this.queueTimer) clearInterval(this.queueTimer);
    if (this.watchTimer) clearInterval(this.watchTimer);
    if (this.saveTimer) clearTimeout(this.saveTimer);
    for (const timer of this.unstickTimers) clearTimeout(timer);
    this.unstickTimers.clear();
    this.queueTimer = this.watchTimer = this.saveTimer = null;
  }

  private notice(title: string, text: string): HostNotice {
    this.noticeSeq += 1;
    return { id: this.noticeSeq, title, text };
  }

  private describe(error: unknown, fallback: string): string {
    return this.opts.describeError?.(error, fallback) ?? fallback;
  }

  private async finish(reason: HostEndReason, error: string | null): Promise<void> {
    if (this.ending) return;
    this.ending = true;
    this.stopTimers();

    this.swapCallerVideo(null);
    for (const [track, el] of this.audioElements) {
      track.detach(el);
      el.remove();
    }
    this.audioElements.clear();
    this.remoteTracks.clear();

    const selfVideo = this.elements.selfVideo;
    if (this.myVideo && selfVideo) this.myVideo.detach(selfVideo);
    this.myVideo?.stop();
    this.myAudio?.stop();
    this.myVideo = this.myAudio = null;
    this.callLock?.release();
    this.callLock = null;

    this.set({
      phase: 'ended',
      endReason: reason,
      error,
      micOn: false,
      cameraOn: false,
      call: null,
      caller: { present: false, cameraOn: false },
      endingCall: false,
      togglingQueue: false,
      kicking: null,
    });

    const room = this.room;
    this.room = null;
    this.connected = false;
    if (room) {
      await room.disconnect().catch(() => undefined);
      for (const detach of this.detachers.splice(0)) detach();
    }
  }

  /** Object fields count as changed only when a value inside changed. */
  private set(patch: Partial<HostState>): void {
    let next: HostState | null = null;
    for (const key of Object.keys(patch) as Array<keyof HostState>) {
      if (sameValue(this.state[key], patch[key])) continue;
      next ??= { ...this.state };
      (next as Record<string, unknown>)[key] = patch[key];
    }
    if (!next) return;
    this.state = next;
    for (const listener of this.listeners) listener();
  }
}

function roleOf(participant: LiveRemoteParticipant): string {
  try {
    const meta = JSON.parse(participant.metadata ?? '{}') as { role?: string };
    return meta.role ?? 'viewer';
  } catch {
    return 'viewer';
  }
}

/** The app's getParticipantDisplayName: the display name, never an email address. */
export function participantName(participant: LiveRemoteParticipant): string {
  try {
    const meta = JSON.parse(participant.metadata ?? '{}') as { displayName?: string };
    const fromMeta = meta.displayName?.trim();
    if (fromMeta && !fromMeta.includes('@')) return fromMeta;
  } catch {
    // Malformed metadata: use the name.
  }
  const name = participant.name?.trim();
  if (name && name !== participant.identity && !name.includes('@')) return name;
  if (name && name.includes('@')) {
    const local = name
      .split('@')[0]
      ?.replace(/[._-]+/g, ' ')
      .trim();
    if (local) return local.charAt(0).toUpperCase() + local.slice(1);
  }
  return 'Viewer';
}

function sameViewers(a: HostViewer[], b: HostViewer[]): boolean {
  return a.length === b.length && a.every((v, i) => v.id === b[i].id && v.name === b[i].name);
}

function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) || Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  return ka.every(k => Object.is(ra[k], rb[k]) || (ra[k] !== null && typeof ra[k] === 'object' && sameValue(ra[k], rb[k])));
}

function ms(iso: string): number {
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : 0;
}
