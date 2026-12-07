import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DisconnectReason } from 'livekit-client';

import { BackendError } from '@/lib/backend/client';
import type { HostQueueEntry, HostQueueList, LiveHostApi } from '@/lib/live/host-api';
import {
  HISTORY_RETRY_MS,
  HISTORY_SAVE_DELAY_MS,
  HOST_DISCONNECT,
  HostSession,
  MAX_JOINS,
  MEDIA_PROBLEM,
  OTHER_CALL_PROBLEM,
  UNSTICK_AFTER_MS,
  UNSTICK_MAX_TRIES,
  UNSTICK_POLL_MS,
  UNSTICK_RESUBSCRIBE_MS,
  participantName,
} from '@/lib/live/host-session';
import { encodeLiveMessage, type LiveDataMessage } from '@/lib/live/messages';
import {
  LIVE_ROOM_EVENTS,
  type LiveLocalTrack,
  type LiveRemoteParticipant,
  type LiveRemotePublication,
  type LiveRoom,
  type LiveTrack,
} from '@/lib/live/session';

type Listener = (...args: unknown[]) => void;

const element = (name: string) => ({ name }) as unknown as HTMLVideoElement;

function audioBox() {
  const children: unknown[] = [];
  return {
    children,
    appendChild(el: unknown) {
      children.push(el);
    },
  } as unknown as HTMLElement & { children: unknown[] };
}

class FakeTrack implements LiveTrack {
  attachedTo: unknown[] = [];
  removed = 0;
  constructor(readonly kind: string) {}
  attach(el?: HTMLMediaElement): HTMLMediaElement {
    const target = el ?? ({ remove: () => this.removed++, tag: 'audio' } as unknown as HTMLMediaElement);
    this.attachedTo.push(target);
    return target;
  }
  detach(el?: HTMLMediaElement) {
    this.attachedTo = this.attachedTo.filter(e => e !== el);
  }
}

class FakeLocalTrack extends FakeTrack implements LiveLocalTrack {
  muted = false;
  stopped = false;
  restarts: string[] = [];
  async mute() {
    this.muted = true;
  }
  async unmute() {
    this.muted = false;
  }
  stop() {
    this.stopped = true;
  }
  async restartTrack(options: { facingMode: 'user' | 'environment' }) {
    this.restarts.push(options.facingMode);
  }
}

class FakePublication implements LiveRemotePublication {
  isSubscribed = true;
  isMuted = false;
  setSubscribed = vi.fn((on: boolean) => {
    void on;
  });
  constructor(
    readonly trackSid: string,
    readonly kind: string,
    readonly source: string,
    public track: FakeTrack = new FakeTrack(kind),
  ) {}
}

class FakeParticipant implements LiveRemoteParticipant {
  trackPublications = new Map<string, FakePublication>();
  isCameraEnabled = false;
  isMicrophoneEnabled = false;
  constructor(
    readonly identity: string,
    readonly metadata?: string,
    readonly name?: string,
  ) {}
}

class FakeRoom implements LiveRoom {
  listeners = new Map<string, Listener[]>();
  remoteParticipants = new Map<string, FakeParticipant>();
  canPlaybackAudio = true;
  metadata?: string;
  connectedTo: string[] = [];
  disconnects = 0;
  failConnect = false;
  failPublish = false;
  sent: LiveDataMessage[] = [];
  log: string[] = [];
  private seq = 0;
  localParticipant = {
    identity: 'astro',
    permissions: { canPublish: true },
    publishTrack: vi.fn(async (track: LiveLocalTrack) => {
      if (this.failPublish) throw new Error('publish failed');
      this.log.push(`publish ${track.kind}`);
    }),
    unpublishTrack: vi.fn(async () => undefined),
    publishData: vi.fn(async (data: Uint8Array) => {
      this.sent.push(JSON.parse(new TextDecoder().decode(data)) as LiveDataMessage);
    }),
  };

  on(event: string, fn: (...args: never[]) => void) {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), fn as Listener]);
  }
  off(event: string, fn: (...args: never[]) => void) {
    this.listeners.set(
      event,
      (this.listeners.get(event) ?? []).filter(f => f !== fn),
    );
  }
  fire(event: string, ...args: unknown[]) {
    for (const fn of [...(this.listeners.get(event) ?? [])]) fn(...args);
  }
  listenerCount() {
    return [...this.listeners.values()].reduce((n, fns) => n + fns.length, 0);
  }
  async connect(url: string, token: string) {
    if (this.failConnect) throw new Error('could not connect');
    this.connectedTo.push(`${url}|${token}`);
    this.log.push('connect');
  }
  async disconnect() {
    this.disconnects += 1;
    this.log.push('disconnect');
  }
  async startAudio() {
    this.canPlaybackAudio = true;
  }

  // ---- what the room does ----
  join(identity: string, role: 'viewer' | 'caller' = 'viewer', name?: string) {
    const p = new FakeParticipant(identity, JSON.stringify({ role }), name);
    this.remoteParticipants.set(identity, p);
    this.fire(LIVE_ROOM_EVENTS.ParticipantConnected, p);
    return p;
  }
  /** Someone who was already in the room when the host connected. */
  seat(identity: string, name?: string) {
    const p = new FakeParticipant(identity, JSON.stringify({ role: 'viewer' }), name);
    this.remoteParticipants.set(identity, p);
    return p;
  }
  leave(identity: string) {
    const p = this.remoteParticipants.get(identity);
    if (!p) return;
    for (const pub of p.trackPublications.values()) this.fire(LIVE_ROOM_EVENTS.TrackUnsubscribed, pub.track, pub, p);
    this.remoteParticipants.delete(identity);
    this.fire(LIVE_ROOM_EVENTS.ParticipantDisconnected, p);
  }
  /** A participant publishes; with `subscribed` we get the track (autoSubscribe), as LiveKit reports it. */
  publishes(p: FakeParticipant, kind: 'video' | 'audio', subscribed = true) {
    this.seq += 1;
    const pub = new FakePublication(`${p.identity}-${kind}-${this.seq}`, kind, kind === 'video' ? 'camera' : 'microphone');
    pub.isSubscribed = subscribed;
    p.trackPublications.set(pub.trackSid, pub);
    if (kind === 'video') p.isCameraEnabled = true;
    else p.isMicrophoneEnabled = true;
    this.fire(LIVE_ROOM_EVENTS.TrackPublished, pub, p);
    if (subscribed) this.fire(LIVE_ROOM_EVENTS.TrackSubscribed, pub.track, pub, p);
    return pub;
  }
  message(m: LiveDataMessage) {
    this.fire(LIVE_ROOM_EVENTS.DataReceived, encodeLiveMessage(m));
  }
}

const NOW = new Date('2026-12-06T10:00:00Z').getTime();
const iso = (ms: number) => new Date(ms).toISOString();
const PRICES = { npr: 400, inr: 375, usd: 6 };
const ROOM = { roomId: 'room-1', roomName: 'live_astro_1', priceNpr: 400 };

function entry(over: Partial<HostQueueEntry> & { userId: string }): HostQueueEntry {
  return {
    queueId: `q-${over.userId}`,
    userName: `Name ${over.userId}`,
    position: 1,
    status: 'waiting',
    callType: 'public_video',
    ...over,
  };
}

function queueOf(entries: HostQueueEntry[] = [], over: Partial<HostQueueList> = {}): HostQueueList {
  return {
    roomId: 'room-1',
    waitingCount: entries.filter(e => e.status === 'waiting').length,
    maxWaiting: 5,
    isQueueOpen: true,
    entries,
    ...over,
  };
}

const callActive = (callerId: string, kickAt = NOW + 600_000): LiveDataMessage => ({
  type: 'call-mode:active',
  callType: 'public_video',
  callerId,
  callerName: 'Caller One',
  kickAt: iso(kickAt),
});

function setup(over: { api?: Partial<LiveHostApi>; lock?: 'free' | 'taken' } = {}) {
  const room = new FakeRoom();
  const tracks = { video: new FakeLocalTrack('video'), audio: new FakeLocalTrack('audio') };
  let queueAnswer = queueOf();
  const api: LiveHostApi = {
    activeRooms: vi.fn(async () => []),
    callPriceOptions: vi.fn(async () => ({
      presets: [],
      customLimits: { npr: { min: 400, max: 10000 }, inr: { min: 375, max: 10000 }, usd: { min: 6, max: 150 } },
    })),
    createRoom: vi.fn(async () => ({
      roomId: 'room-1',
      roomName: 'live_astro_1',
      token: 'host-token',
      liveKitUrl: 'wss://lk',
      callSlotPriceNpr: 400,
    })),
    hostToken: vi.fn(async () => ({ token: 'resume-token', liveKitUrl: 'wss://lk', roomName: 'live_astro_1' })),
    endRoom: vi.fn(async () => ({})),
    toggleQueue: vi.fn(async () => {
      queueAnswer = { ...queueAnswer, isQueueOpen: !queueAnswer.isQueueOpen };
      return { isQueueOpen: queueAnswer.isQueueOpen };
    }),
    queue: vi.fn(async () => queueAnswer),
    endCall: vi.fn(async () => {
      queueAnswer = queueOf();
      return {};
    }),
    kick: vi.fn(async () => ({})),
    saveHistory: vi.fn(async () => ({})),
    likeStatus: vi.fn(async () => ({ likeCount: 3, hasLiked: false })),
    like: vi.fn(async () => ({ likeCount: 4, hasLiked: true })),
    ...over.api,
  };
  const lock = { release: vi.fn() };
  const createTracks = vi.fn(async () => [tracks.video, tracks.audio] as LiveLocalTrack[]);
  const createRoom = vi.fn(() => room);
  const session = new HostSession({
    me: { id: 'astro', name: 'Guru Dev' },
    api,
    createRoom,
    createTracks,
    now: () => Date.now(),
    ...(over.lock ? { takeCallLock: async () => (over.lock === 'taken' ? null : lock) } : {}),
  });
  const els = { selfVideo: element('self'), callerVideo: element('caller'), audio: audioBox() };
  session.setMediaElements(els);
  return {
    session,
    room,
    api,
    tracks,
    els,
    lock,
    createTracks,
    createRoom,
    setQueue: (q: HostQueueList) => {
      queueAnswer = q;
    },
    /** The server starts a call: the queue has the active entry before the room hears about it. */
    call: (callerId: string) => {
      queueAnswer = queueOf([
        entry({ userId: callerId, userName: 'Caller One', status: 'active', kickAt: iso(NOW + 600_000) }),
      ]);
      room.message(callActive(callerId));
    },
    clearCall: () => {
      queueAnswer = queueOf();
      room.message({ type: 'call-mode:cleared' });
    },
    state: () => session.getState(),
  };
}

/** Lets pending promise chains settle (no timers move). */
const settle = () => vi.advanceTimersByTimeAsync(0);

async function live(over: Parameters<typeof setup>[0] = {}) {
  const t = setup(over);
  await t.session.openPreview();
  await t.session.goLive(PRICES);
  await settle();
  return t;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('HostSession', () => {
  it('uses the real LiveKit disconnect reasons', () => {
    expect(HOST_DISCONNECT.DuplicateIdentity).toBe(DisconnectReason.DUPLICATE_IDENTITY);
    expect(HOST_DISCONNECT.RoomDeleted).toBe(DisconnectReason.ROOM_DELETED);
  });

  describe('preview', () => {
    it('opens camera and mic and shows my camera, without asking the server anything', async () => {
      const t = setup({ lock: 'free' });
      await t.session.openPreview();
      expect(t.state().phase).toBe('preview');
      expect(t.state().micOn && t.state().cameraOn).toBe(true);
      expect(t.tracks.video.attachedTo).toEqual([t.els.selfVideo]);
      expect(t.api.createRoom).not.toHaveBeenCalled();
      expect(t.createRoom).not.toHaveBeenCalled();
    });

    it('a blocked camera says so, frees the lock, and the same call is the retry', async () => {
      const t = setup({ lock: 'free' });
      t.createTracks.mockRejectedValueOnce(new Error('NotAllowedError'));
      await t.session.openPreview();
      expect(t.state().phase).toBe('idle');
      expect(t.state().error).toBe(MEDIA_PROBLEM);
      expect(t.lock.release).toHaveBeenCalledTimes(1);
      await t.session.openPreview();
      expect(t.state().phase).toBe('preview');
      expect(t.state().error).toBeNull();
    });

    it('does not open the camera while another call holds this browser', async () => {
      const t = setup({ lock: 'taken' });
      await t.session.openPreview();
      expect(t.state().phase).toBe('idle');
      expect(t.state().error).toBe(OTHER_CALL_PROBLEM);
      expect(t.createTracks).not.toHaveBeenCalled();
    });

    it('mic and camera can be set before going live, and stay that way', async () => {
      const t = setup();
      await t.session.openPreview();
      await t.session.toggleMic();
      expect(t.tracks.audio.muted).toBe(true);
      await t.session.goLive(PRICES);
      expect(t.state().phase).toBe('live');
      expect(t.state().micOn).toBe(false);
      expect(t.tracks.audio.muted).toBe(true);
    });

    it('leaving the preview closes the camera and frees the lock', async () => {
      const t = setup({ lock: 'free' });
      await t.session.openPreview();
      await t.session.leave();
      expect(t.tracks.video.stopped && t.tracks.audio.stopped).toBe(true);
      expect(t.lock.release).toHaveBeenCalledTimes(1);
      expect(t.state().phase).toBe('ended');
      expect(t.api.endRoom).not.toHaveBeenCalled();
    });
  });

  describe('going live', () => {
    it('creates the room, connects once, and publishes camera then mic', async () => {
      const t = await live();
      expect(t.api.createRoom).toHaveBeenCalledWith(PRICES);
      expect(t.room.connectedTo).toEqual(['wss://lk|host-token']);
      expect(t.room.log).toEqual(['connect', 'publish video', 'publish audio']);
      expect(t.state().phase).toBe('live');
      expect(t.state().room).toEqual(ROOM);
      expect(t.state().resumed).toBe(false);
      expect(t.api.queue).toHaveBeenCalledWith('room-1');
      expect(t.state().likeCount).toBe(3);
    });

    it('does nothing before the preview', async () => {
      const t = setup();
      await t.session.goLive(PRICES);
      expect(t.api.createRoom).not.toHaveBeenCalled();
      expect(t.state().phase).toBe('idle');
    });

    it('a stream that is already running is offered for resuming, with the camera kept open', async () => {
      const t = setup({
        api: { createRoom: vi.fn(async () => Promise.reject(new BackendError('You already have an active live stream.', 409))) },
      });
      await t.session.openPreview();
      await t.session.goLive(PRICES);
      expect(t.state().phase).toBe('preview');
      expect(t.state().alreadyLive).toBe(true);
      expect(t.tracks.video.stopped).toBe(false);
      expect(t.createRoom).not.toHaveBeenCalled();
    });

    it('says when going live is not switched on for the account', async () => {
      const t = setup({
        api: {
          createRoom: vi.fn(async () =>
            Promise.reject(new BackendError('Live streaming is not enabled for your account', 403)),
          ),
        },
      });
      await t.session.openPreview();
      await t.session.goLive(PRICES);
      expect(t.state().notEnabled).toBe(true);
      expect(t.state().phase).toBe('preview');
    });

    it('a room that could not be joined is taken down again', async () => {
      const t = setup();
      t.room.failConnect = true;
      await t.session.openPreview();
      await t.session.goLive(PRICES);
      expect(t.state().phase).toBe('preview');
      expect(t.state().error).toMatch(/Could not start/);
      expect(t.api.endRoom).toHaveBeenCalledTimes(1);
      expect(t.tracks.video.stopped).toBe(false);
      expect(t.room.listenerCount()).toBe(0);
    });

    it('a failed publish also ends in the preview, with the room taken down', async () => {
      const t = setup();
      t.room.failPublish = true;
      await t.session.openPreview();
      await t.session.goLive(PRICES);
      expect(t.state().phase).toBe('preview');
      expect(t.api.endRoom).toHaveBeenCalledTimes(1);
      expect(t.room.disconnects).toBe(1);
    });
  });

  describe('resuming', () => {
    it('joins the running room with a host token and never creates a second one', async () => {
      const t = setup();
      t.room.metadata = JSON.stringify({
        liveChat: {
          messages: [{ messageId: 'm1', senderId: 'v1', senderName: 'Sita', text: 'Namaste', sentAt: iso(NOW - 5000) }],
          gifts: [{ id: 'gift-v1-x', name: 'Sita', giftTitle: 'Rose', sentAt: iso(NOW - 4000) }],
        },
      });
      t.room.seat('v1', 'Sita Sharma');
      await t.session.openPreview();
      await t.session.resume(ROOM);
      await settle();
      expect(t.api.createRoom).not.toHaveBeenCalled();
      expect(t.api.hostToken).toHaveBeenCalledWith('live_astro_1');
      expect(t.room.connectedTo).toEqual(['wss://lk|resume-token']);
      expect(t.state().phase).toBe('live');
      expect(t.state().resumed).toBe(true);
      expect(t.state().messages.map(m => m.text)).toEqual(['Namaste']);
      expect(t.state().gifts.map(g => g.origin)).toEqual(['history']);
      // People who were already watching are not announced again.
      expect(t.state().joins).toEqual([]);
      expect(t.state().viewerCount).toBe(1);
    });

    it('a stream that ended meanwhile goes back to the preview without an error', async () => {
      const t = setup({
        api: { hostToken: vi.fn(async () => Promise.reject(new BackendError('Active live room not found', 404))) },
      });
      await t.session.openPreview();
      await t.session.resume(ROOM);
      expect(t.state().phase).toBe('preview');
      expect(t.state().error).toBeNull();
    });

    it('a failed rejoin leaves the running room alone', async () => {
      const t = setup();
      t.room.failConnect = true;
      await t.session.openPreview();
      await t.session.resume(ROOM);
      expect(t.state().phase).toBe('preview');
      expect(t.state().error).toMatch(/Could not rejoin/);
      expect(t.api.endRoom).not.toHaveBeenCalled();
    });

    it('a caller already on the call is picked up once the queue names them', async () => {
      const t = setup();
      const caller = t.room.seat('c1', 'Caller One');
      await t.session.openPreview();
      t.setQueue(queueOf([entry({ userId: 'c1', status: 'active', kickAt: iso(NOW + 300_000) })]));
      let answer: (q: HostQueueList) => void = () => {};
      (t.api.queue as ReturnType<typeof vi.fn>).mockImplementationOnce(() => new Promise<HostQueueList>(r => (answer = r)));
      await t.session.resume(ROOM);
      // Their tracks arrive before we know who the caller is: held, not played.
      const video = t.room.publishes(caller, 'video');
      t.room.publishes(caller, 'audio');
      expect(video.track.attachedTo).toEqual([]);
      expect(t.els.audio.children).toHaveLength(0);
      answer(queueOf([entry({ userId: 'c1', status: 'active', kickAt: iso(NOW + 300_000) })]));
      await settle();
      expect(t.state().call?.callerId).toBe('c1');
      expect(video.track.attachedTo).toEqual([t.els.callerVideo]);
      expect(t.els.audio.children).toHaveLength(1);
      expect(video.setSubscribed).not.toHaveBeenCalled();
    });
  });

  describe('the caller', () => {
    it('is found by identity: a web caller publishes on the connection they already have', async () => {
      const t = await live();
      const viewer = t.room.join('c1', 'viewer', 'Caller One');
      t.call('c1');
      const video = t.room.publishes(viewer, 'video');
      const audio = t.room.publishes(viewer, 'audio');
      expect(t.state().call).toEqual({ mode: 'public_video', callerId: 'c1', callerName: 'Caller One', kickAt: NOW + 600_000 });
      expect(video.track.attachedTo).toEqual([t.els.callerVideo]);
      expect(t.els.audio.children).toHaveLength(1);
      expect(audio.track.attachedTo).toHaveLength(1);
      expect(t.state().caller).toEqual({ present: true, cameraOn: true });
      // Nothing is asked of LiveKit: the tracks simply arrive.
      expect(video.setSubscribed).not.toHaveBeenCalled();
      // A web caller keeps the viewer role, so they still count as watching (doc 10, decision A).
      expect(t.state().viewerCount).toBe(1);
    });

    it('an app caller who leaves and comes back as a new participant lands in the same video element', async () => {
      const t = await live();
      t.room.join('c1', 'viewer');
      t.call('c1');
      t.room.leave('c1');
      expect(t.state().caller.present).toBe(false);
      const back = t.room.join('c1', 'caller');
      const video = t.room.publishes(back, 'video');
      t.room.publishes(back, 'audio');
      expect(video.track.attachedTo).toEqual([t.els.callerVideo]);
      expect(t.state().caller).toEqual({ present: true, cameraOn: true });
      expect(t.els.audio.children).toHaveLength(1);
      // The rejoin is not announced as a new viewer.
      expect(t.state().joins).toHaveLength(1);
    });

    it("nobody else's tracks are ever played", async () => {
      const t = await live();
      const other = t.room.join('x1');
      t.room.join('c1');
      t.call('c1');
      const stray = t.room.publishes(other, 'video');
      const strayAudio = t.room.publishes(other, 'audio');
      expect(stray.track.attachedTo).toEqual([]);
      expect(strayAudio.track.attachedTo).toEqual([]);
      expect(t.els.audio.children).toHaveLength(0);
    });

    it('the end of the call takes their video and sound away, and the next caller gets the same elements', async () => {
      const t = await live();
      const first = t.room.join('c1');
      t.call('c1');
      const v1 = t.room.publishes(first, 'video');
      const a1 = t.room.publishes(first, 'audio');
      t.clearCall();
      expect(t.state().call).toBeNull();
      expect(v1.track.attachedTo).toEqual([]);
      expect(a1.track.attachedTo).toEqual([]);
      expect(t.state().caller).toEqual({ present: false, cameraOn: false });

      const second = t.room.join('c2');
      t.call('c2');
      const v2 = t.room.publishes(second, 'video');
      expect(v2.track.attachedTo).toEqual([t.els.callerVideo]);
    });

    it('asks again for a caller video that never arrives, up to three times', async () => {
      const t = await live();
      const caller = t.room.join('c1');
      t.call('c1');
      const video = t.room.publishes(caller, 'video', false);
      // Seen stuck at the first check, asked again once it has been stuck for the full wait.
      await vi.advanceTimersByTimeAsync(UNSTICK_POLL_MS + UNSTICK_AFTER_MS);
      expect(video.setSubscribed.mock.calls).toEqual([[false]]);
      await vi.advanceTimersByTimeAsync(UNSTICK_RESUBSCRIBE_MS);
      expect(video.setSubscribed.mock.calls).toEqual([[false], [true]]);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(video.setSubscribed.mock.calls.filter(c => c[0] === false)).toHaveLength(UNSTICK_MAX_TRIES);
    });

    it('leaves a video that arrived alone', async () => {
      const t = await live();
      const caller = t.room.join('c1');
      t.call('c1');
      const video = t.room.publishes(caller, 'video');
      await vi.advanceTimersByTimeAsync(30_000);
      expect(video.setSubscribed).not.toHaveBeenCalled();
    });

    it('End call tells the server and clears the call', async () => {
      const t = await live();
      t.room.join('c1');
      t.call('c1');
      await t.session.endCall();
      expect(t.api.endCall).toHaveBeenCalledWith('room-1');
      expect(t.state().call).toBeNull();
      expect(t.state().notice?.title).toBe('Call ended');
      expect(t.state().endingCall).toBe(false);
    });

    it('says the caller left when the call ends early without End call', async () => {
      const t = await live();
      t.room.join('c1');
      t.call('c1');
      await settle();
      t.clearCall();
      expect(t.state().call).toBeNull();
      expect(t.state().notice).toMatchObject({ title: 'Caller left the call', text: 'Caller One' });
    });

    it('says the time is over when the slot ran out', async () => {
      const t = await live();
      t.room.join('c1');
      t.call('c1');
      await settle();
      await vi.advanceTimersByTimeAsync(600_000 - 1_000);
      t.clearCall();
      expect(t.state().notice?.title).toBe('Call time is over');
    });

    it('says so too when only the queue shows the call is gone', async () => {
      const t = await live();
      t.room.join('c1');
      t.call('c1');
      await settle();
      t.setQueue(queueOf());
      await t.session.refreshQueue();
      expect(t.state().call).toBeNull();
      expect(t.state().notice?.title).toBe('Caller left the call');
    });

    it('End call keeps its own message when the room hears first', async () => {
      const holder: { t?: Awaited<ReturnType<typeof live>> } = {};
      const t = await live({
        api: {
          endCall: vi.fn(async () => {
            holder.t?.clearCall();
            return {};
          }),
        },
      });
      holder.t = t;
      t.room.join('c1');
      t.call('c1');
      await settle();
      await t.session.endCall();
      expect(t.state().notice?.title).toBe('Call ended');
    });

    it('a refused End call keeps the call and says why', async () => {
      const t = await live({ api: { endCall: vi.fn(async () => Promise.reject(new Error('offline'))) } });
      t.room.join('c1');
      t.call('c1');
      await t.session.endCall();
      expect(t.state().call?.callerId).toBe('c1');
      expect(t.state().error).toBe('Could not end the call.');
    });
  });

  describe('viewers', () => {
    it('lists people watching by name and announces new ones', async () => {
      const t = await live();
      t.room.join('v1', 'viewer', 'Sita Sharma');
      t.room.join('v2', 'viewer', 'ram@example.com');
      expect(t.state().viewers).toEqual([
        { id: 'v1', name: 'Sita Sharma' },
        { id: 'v2', name: 'Ram' },
      ]);
      expect(t.state().viewerCount).toBe(2);
      expect(t.state().joins.map(j => j.name)).toEqual(['Sita', 'Ram']);
      t.room.leave('v1');
      expect(t.state().viewerCount).toBe(1);
    });

    it('keeps only the newest join lines', async () => {
      const t = await live();
      for (let i = 0; i < MAX_JOINS + 3; i++) t.room.join(`v${i}`, 'viewer', `Viewer${i}`);
      expect(t.state().joins).toHaveLength(MAX_JOINS);
      expect(t.state().joins.at(-1)?.name).toBe(`Viewer${MAX_JOINS + 2}`);
    });

    it('removes a viewer through the server', async () => {
      const t = await live();
      t.room.join('v1');
      expect(await t.session.kick('v1')).toBe(true);
      expect(t.api.kick).toHaveBeenCalledWith('live_astro_1', 'v1');
      expect(t.state().kicking).toBeNull();
    });

    it('a refused removal says why', async () => {
      const t = await live({ api: { kick: vi.fn(async () => Promise.reject(new Error('offline'))) } });
      expect(await t.session.kick('v1')).toBe(false);
      expect(t.state().error).toBe('Could not remove this viewer.');
    });

    it('reads a display name from the metadata first and never shows an email', () => {
      const p = (name?: string, displayName?: string) =>
        new FakeParticipant('id-1', JSON.stringify({ role: 'viewer', displayName }), name);
      expect(participantName(p('x@y.com', 'Hari Bahadur'))).toBe('Hari Bahadur');
      expect(participantName(p('hari.bahadur@y.com'))).toBe('Hari bahadur');
      expect(participantName(p('id-1'))).toBe('Viewer');
    });
  });

  describe('chat history', () => {
    it('my line goes to the room at once and to the history shortly after', async () => {
      const t = await live();
      expect(t.session.sendChat('  Welcome everyone  ')).toBe(true);
      expect(t.room.sent).toHaveLength(1);
      expect(t.room.sent[0]).toMatchObject({ type: 'chat:message', senderId: 'astro', senderName: 'Guru Dev', text: 'Welcome everyone' });
      expect(t.api.saveHistory).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(HISTORY_SAVE_DELAY_MS);
      expect(t.api.saveHistory).toHaveBeenCalledTimes(1);
      const [roomName, messages, gifts] = (t.api.saveHistory as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(roomName).toBe('live_astro_1');
      expect(messages).toEqual([
        { messageId: expect.any(String), senderId: 'astro', senderName: 'Guru Dev', text: 'Welcome everyone', sentAt: iso(NOW) },
      ]);
      expect(gifts).toEqual([]);
    });

    it('several quick changes are one save', async () => {
      const t = await live();
      t.session.sendChat('one');
      await vi.advanceTimersByTimeAsync(100);
      t.room.message({ type: 'chat:message', messageId: 'v-1', senderId: 'v1', senderName: 'Sita', text: 'two', sentAt: iso(NOW) });
      await vi.advanceTimersByTimeAsync(HISTORY_SAVE_DELAY_MS);
      expect(t.api.saveHistory).toHaveBeenCalledTimes(1);
      expect((t.api.saveHistory as ReturnType<typeof vi.fn>).mock.calls[0][1]).toHaveLength(2);
    });

    it('gifts are saved in the shape the app reads, without a link the server would refuse', async () => {
      const t = await live();
      t.room.message({ type: 'gift:sent', giftTitle: 'Rose', senderName: 'Sita Sharma', senderId: 'v1', sentAt: iso(NOW), giftImageUrl: 'https://cdn/rose.png' });
      t.room.message({ type: 'gift:sent', giftTitle: 'Crown', senderName: 'Ram', senderId: 'v2', sentAt: iso(NOW + 1), giftImageUrl: `https://cdn/${'x'.repeat(600)}` });
      await vi.advanceTimersByTimeAsync(HISTORY_SAVE_DELAY_MS);
      const gifts = (t.api.saveHistory as ReturnType<typeof vi.fn>).mock.calls[0][2];
      expect(gifts).toEqual([
        { id: `gift-v1-${iso(NOW)}`, name: 'Sita', giftTitle: 'Rose', sentAt: iso(NOW), giftImageUrl: 'https://cdn/rose.png' },
        { id: `gift-v2-${iso(NOW + 1)}`, name: 'Ram', giftTitle: 'Crown', sentAt: iso(NOW + 1) },
      ]);
      expect(t.state().gifts.map(g => g.origin)).toEqual(['live', 'live']);
    });

    it('a failed save is tried once more', async () => {
      const saveHistory = vi.fn(async () => Promise.reject(new Error('offline')));
      const t = await live({ api: { saveHistory } });
      t.session.sendChat('hello');
      await vi.advanceTimersByTimeAsync(HISTORY_SAVE_DELAY_MS);
      expect(saveHistory).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(HISTORY_RETRY_MS);
      expect(saveHistory).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(HISTORY_RETRY_MS * 3);
      expect(saveHistory).toHaveBeenCalledTimes(2);
    });

    it('the same line twice is shown once', async () => {
      const t = await live();
      const line: LiveDataMessage = { type: 'chat:message', messageId: 'v-1', senderId: 'v1', senderName: 'Sita', text: 'hi', sentAt: iso(NOW) };
      t.room.message(line);
      t.room.message(line);
      expect(t.state().messages).toHaveLength(1);
    });

    it('likes follow the room', async () => {
      const t = await live();
      t.room.message({ type: 'react:sync', likeCount: 12 });
      expect(t.state().likeCount).toBe(12);
    });
  });

  describe('the queue', () => {
    it('toasts a new waiting caller and the next one being invited, but not what was there at the start', async () => {
      const t = setup();
      t.setQueue(queueOf([entry({ userId: 'u1' })]));
      await t.session.openPreview();
      await t.session.goLive(PRICES);
      await settle();
      expect(t.state().queue?.entries).toHaveLength(1);
      expect(t.state().notice).toBeNull();

      t.setQueue(queueOf([entry({ userId: 'u1' }), entry({ userId: 'u2', position: 2 })]));
      t.room.message({ type: 'queue:update', waitingCount: 2, positions: { u1: 1, u2: 2 } });
      await settle();
      expect(t.state().notice).toMatchObject({ title: 'New caller joined the queue', text: 'Name u2 · #2' });

      t.setQueue(queueOf([entry({ userId: 'u1', status: 'called' }), entry({ userId: 'u2', position: 1 })]));
      t.room.message({ type: 'queue:update', waitingCount: 1, positions: { u2: 1 } });
      await settle();
      expect(t.state().notice).toMatchObject({ title: 'Caller is up next', text: 'Name u1' });
    });

    it('is read again every ten seconds', async () => {
      const t = await live();
      expect(t.api.queue).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(10_000);
      expect(t.api.queue).toHaveBeenCalledTimes(2);
    });

    it('an answer that left before the call started cannot undo it', async () => {
      const t = await live();
      let answer: (q: HostQueueList) => void = () => {};
      (t.api.queue as ReturnType<typeof vi.fn>).mockImplementationOnce(() => new Promise<HostQueueList>(r => (answer = r)));
      void t.session.refreshQueue();
      await vi.advanceTimersByTimeAsync(50);
      t.room.join('c1');
      t.call('c1');
      answer(queueOf());
      await settle();
      expect(t.state().call?.callerId).toBe('c1');
    });

    it('closing and opening the queue', async () => {
      const t = await live();
      await t.session.toggleQueue();
      expect(t.api.toggleQueue).toHaveBeenCalledWith('room-1');
      expect(t.state().queue?.isQueueOpen).toBe(false);
      expect(t.state().notice?.title).toBe('Queue closed');
      expect(t.state().togglingQueue).toBe(false);
    });

    it('a room that is gone ends the session', async () => {
      const t = await live();
      (t.api.queue as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new BackendError('Active live room not found', 404));
      await t.session.refreshQueue();
      expect(t.state().phase).toBe('ended');
      expect(t.state().endReason).toBe('room-ended');
    });
  });

  describe('ending', () => {
    it('End stream closes the room on the server, then everything here', async () => {
      const t = await live({ lock: 'free' });
      await t.session.endLive();
      expect(t.api.endRoom).toHaveBeenCalledTimes(1);
      expect(t.state().phase).toBe('ended');
      expect(t.state().endReason).toBe('ended');
      expect(t.tracks.video.stopped && t.tracks.audio.stopped).toBe(true);
      expect(t.lock.release).toHaveBeenCalledTimes(1);
      expect(t.room.disconnects).toBe(1);
      expect(t.room.listenerCount()).toBe(0);
    });

    it('a stream that could not be ended keeps running and says so', async () => {
      const t = await live({ api: { endRoom: vi.fn(async () => Promise.reject(new Error('offline'))) } });
      await t.session.endLive();
      expect(t.state().phase).toBe('live');
      expect(t.state().error).toMatch(/Could not end the stream/);
      expect(t.tracks.video.stopped).toBe(false);
    });

    it("the server's goodbye arriving before the answer is still my ending", async () => {
      let done: () => void = () => {};
      const t = await live({ api: { endRoom: vi.fn(() => new Promise<unknown>(r => (done = () => r({})))) } });
      const ending = t.session.endLive();
      await settle();
      expect(t.state().phase).toBe('ending');
      t.room.fire(LIVE_ROOM_EVENTS.Disconnected, HOST_DISCONNECT.RoomDeleted);
      done();
      await ending;
      expect(t.state().endReason).toBe('ended');
    });

    it('leaving the page keeps the stream on the server', async () => {
      const t = await live();
      await t.session.leave();
      await t.session.leave();
      expect(t.api.endRoom).not.toHaveBeenCalled();
      expect(t.state().endReason).toBe('left');
      expect(t.tracks.video.stopped).toBe(true);
      expect(t.room.disconnects).toBe(1);
    });

    it('tells apart another device, a closed room and a lost connection', async () => {
      const a = await live();
      a.room.fire(LIVE_ROOM_EVENTS.Disconnected, HOST_DISCONNECT.DuplicateIdentity);
      expect(a.state().endReason).toBe('other-device');

      const b = await live();
      b.room.message({ type: 'room:ended' });
      await settle();
      expect(b.state().endReason).toBe('room-ended');

      const c = await live();
      c.room.fire(LIVE_ROOM_EVENTS.Disconnected, 0);
      expect(c.state().endReason).toBe('connection-lost');
      expect(c.tracks.video.stopped).toBe(true);
    });

    it('nothing is saved or polled after the end', async () => {
      const t = await live();
      t.session.sendChat('last words');
      await t.session.endLive();
      await vi.advanceTimersByTimeAsync(60_000);
      expect(t.api.saveHistory).not.toHaveBeenCalled();
      expect(t.api.queue).toHaveBeenCalledTimes(1);
    });
  });

  describe('camera and mic', () => {
    it('mute is a track mute; nothing is republished', async () => {
      const t = await live();
      await t.session.toggleCamera();
      await t.session.toggleMic();
      expect(t.tracks.video.muted && t.tracks.audio.muted).toBe(true);
      expect(t.state().cameraOn || t.state().micOn).toBe(false);
      await t.session.toggleCamera();
      expect(t.tracks.video.muted).toBe(false);
      expect(t.room.localParticipant.publishTrack).toHaveBeenCalledTimes(2);
      expect(t.room.localParticipant.unpublishTrack).not.toHaveBeenCalled();
    });

    it('flip restarts the same track', async () => {
      const t = await live();
      await t.session.flipCamera();
      expect(t.tracks.video.restarts).toEqual(['environment']);
      expect(t.state().facing).toBe('environment');
      expect(t.room.localParticipant.publishTrack).toHaveBeenCalledTimes(2);
    });

    it('goes to "reconnecting" and back by itself', async () => {
      const t = await live();
      t.room.fire(LIVE_ROOM_EVENTS.Reconnecting);
      expect(t.state().phase).toBe('reconnecting');
      t.room.fire(LIVE_ROOM_EVENTS.Reconnected);
      expect(t.state().phase).toBe('live');
    });
  });
});
