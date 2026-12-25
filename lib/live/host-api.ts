// Backend routes for going live, host side (astro-sewa-backend src/live-stream/controllers/live-stream.controller.ts).
// Every route here is for astrologers only; the viewer side is lib/live/api.ts.

import { BackendError, type BackendClient } from '@/lib/backend/client';
import type { LiveQueueEntryStatus, LiveRoomSummary, LiveToken } from '@/lib/live/api';
import type { LiveCallType, LiveChatMessage } from '@/lib/live/messages';

/** A room's three call-slot prices, set when going live and fixed for the stream (major units). */
export type CallSlotPrices = { npr: number; inr: number; usd: number };

export type PriceKey = keyof CallSlotPrices;

/** The go-live sheet's choices, served by the backend so they change without a release. */
export type CallPriceOptions = {
  presets: { id: string; prices: CallSlotPrices }[];
  customLimits: Record<PriceKey, { min: number; max: number }>;
};

export type HostRoom = {
  roomId: string;
  roomName: string;
  token: string;
  liveKitUrl: string;
  callSlotPriceNpr?: number;
  callSlotPrices?: CallSlotPrices;
};

export type HostQueueEntry = {
  queueId: string;
  userId: string;
  userName: string;
  position: number;
  status: LiveQueueEntryStatus;
  callType: LiveCallType;
  turnExpiresAt?: string;
  secondsRemaining?: number;
  /** Tapped Join and is allowing the camera and microphone. */
  isJoining?: boolean;
  kickAt?: string;
};

export type HostQueueList = {
  roomId: string;
  waitingCount: number;
  maxWaiting: number;
  isQueueOpen: boolean;
  entries: HostQueueEntry[];
};

/** A chat line and a gift as the room's metadata keeps them (the app's shapes). */
export type SavedChatMessage = Omit<LiveChatMessage, 'type'>;
export type SavedGift = { id: string; name: string; giftTitle: string; sentAt: string; giftImageUrl?: string };

export type LiveHostApi = {
  activeRooms(): Promise<LiveRoomSummary[]>;
  callPriceOptions(): Promise<CallPriceOptions>;
  /** Starts the stream. Refused with 409 when this astrologer already has one running. */
  createRoom(prices: CallSlotPrices): Promise<HostRoom>;
  /** A new host token for the stream that is already running (page reloaded, connection lost, live on the phone). */
  hostToken(roomName: string): Promise<LiveToken>;
  endRoom(): Promise<unknown>;
  toggleQueue(roomId: string): Promise<{ isQueueOpen: boolean }>;
  queue(roomId: string): Promise<HostQueueList>;
  /** Ends the active caller's slot. */
  endCall(roomId: string): Promise<unknown>;
  /** Removes a viewer for the rest of the stream. */
  kick(roomName: string, identity: string): Promise<unknown>;
  saveHistory(roomName: string, messages: SavedChatMessage[], gifts: SavedGift[]): Promise<unknown>;
  likeStatus(roomId: string): Promise<{ likeCount: number; hasLiked: boolean }>;
  like(roomId: string): Promise<{ likeCount: number; hasLiked: boolean }>;
};

export function liveHostApi(backend: BackendClient): LiveHostApi {
  const room = (name: string) => `/live/rooms/${encodeURIComponent(name)}`;
  return {
    activeRooms: async () => (await backend.get<{ rooms?: LiveRoomSummary[] }>('/live/rooms/active')).rooms ?? [],
    callPriceOptions: () => backend.get<CallPriceOptions>('/live/call-price-options'),
    createRoom: prices => backend.post<HostRoom>('/live/rooms/create', { callSlotPrices: prices }),
    hostToken: roomName => backend.post<LiveToken>('/live/token', { role: 'host', roomName }),
    endRoom: () => backend.post('/live/rooms/end', {}),
    toggleQueue: roomId => backend.patch<{ isQueueOpen: boolean }>('/live/rooms/queue-toggle', { roomId }),
    queue: roomId => backend.get<HostQueueList>(`/live/queue/host?roomId=${encodeURIComponent(roomId)}`),
    endCall: roomId => backend.post('/live/queue/host-end', { roomId }),
    kick: (roomName, identity) => backend.patch(`${room(roomName)}/kick/${encodeURIComponent(identity)}`, {}),
    saveHistory: (roomName, messages, gifts) => backend.patch(`${room(roomName)}/chat-history`, { messages, gifts }),
    likeStatus: roomId =>
      backend.get<{ likeCount: number; hasLiked: boolean }>(`/live/rooms/${encodeURIComponent(roomId)}/reactions`),
    like: roomId =>
      backend.post<{ likeCount: number; hasLiked: boolean }>(`/live/rooms/${encodeURIComponent(roomId)}/reactions/like`, {}),
  };
}

/** What a refused go-live request means. */
export type HostRefusal = 'already-live' | 'not-enabled' | 'not-live' | 'other';

export function classifyHostError(error: unknown): HostRefusal {
  if (error instanceof BackendError) {
    const text = error.message.toLowerCase();
    if (error.status === 409) return 'already-live';
    if (error.status === 403 && text.includes('not enabled')) return 'not-enabled';
    if (error.status === 404) return 'not-live';
  }
  return 'other';
}

export const NOT_ENABLED_MESSAGE =
  'Live streaming is not switched on for your account yet. Please contact AstroSewa support to have it enabled.';
