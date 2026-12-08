import type { LiveRoomSummary } from '@/lib/live/api';
import type { LiveSession, LiveState } from '@/lib/live/session';

export type ViewerSnapshot = {
  session: LiveSession | null;
  state: LiveState | null;
  /** The stream the session is for (name and photo for the small window and the review). */
  room: LiveRoomSummary | null;
  /** The live page is on screen (it shows the stream itself; elsewhere the small window does). */
  pageShown: boolean;
};

export const NO_VIEWER: ViewerSnapshot = { session: null, state: null, room: null, pageShown: false };

/**
 * I am the paid caller right now (or joining, or my call's connection is coming back): the phases in which leaving
 * the live page must not leave the room. A slot waiting for a tap after a reload is not a call yet.
 */
export function isMyLiveCall(state: Pick<LiveState, 'phase' | 'me' | 'resumeNeeded'> | null): boolean {
  if (!state) return false;
  if (state.phase === 'in-call' || state.phase === 'joining-call') return true;
  return state.phase === 'reconnecting' && state.me?.status === 'active' && !state.resumeNeeded;
}

/**
 * Holds the site's one live viewer session above the pages (doc 18, "Small window while live", the active caller), so
 * a paid caller can move between pages without losing the call: the same connection and the same published camera.
 * Rules:
 * - the live page makes the session (one per stream; a swipe replaces it) and says when it is on screen;
 * - leaving that page keeps a call (the small window takes over) and leaves the room otherwise: a passive viewer who
 *   leaves the page simply leaves (the app's rule);
 * - closing ends the session (leaves the room). A call left that way keeps its slot on the server, as before.
 */
export class ViewerStore {
  private snapshot: ViewerSnapshot = NO_VIEWER;
  private readonly listeners = new Set<() => void>();
  private unsubscribe: (() => void) | null = null;
  // A count: the page can briefly be mounted twice while navigating.
  private pages = 0;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.snapshot;

  /** A new session takes the place of the old one (which leaves its room) and starts. */
  open(session: LiveSession, room: LiveRoomSummary): void {
    this.close();
    this.unsubscribe = session.subscribe(() => this.publish(session));
    this.snapshot = { session, state: session.getState(), room, pageShown: this.pages > 0 };
    this.emit();
    void session.start();
  }

  /** Lets the session go: it leaves the room. */
  close(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    const old = this.snapshot.session;
    if (old) void old.end();
    this.snapshot = { ...NO_VIEWER, pageShown: this.pages > 0 };
    this.emit();
  }

  /** The live page came on screen. Returns what to call when it goes. */
  showPage(): () => void {
    this.pages += 1;
    this.refresh();
    let gone = false;
    return () => {
      if (gone) return;
      gone = true;
      this.pages -= 1;
      if (this.pages > 0) return;
      if (isMyLiveCall(this.snapshot.state)) this.refresh();
      else this.close();
    };
  }

  private publish(session: LiveSession): void {
    if (this.snapshot.session !== session) return;
    this.snapshot = { ...this.snapshot, state: session.getState() };
    this.emit();
  }

  private refresh(): void {
    const pageShown = this.pages > 0;
    if (this.snapshot.pageShown === pageShown) return;
    this.snapshot = { ...this.snapshot, pageShown };
    this.emit();
  }

  private emit(): void {
    for (const l of this.listeners) l();
  }
}
