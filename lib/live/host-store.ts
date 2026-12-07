import type { HostSession, HostState } from '@/lib/live/host-session';

export type HostSnapshot = {
  session: HostSession | null;
  state: HostState | null;
  /** The go-live page is on screen (it shows the stream itself; elsewhere the small window does). */
  pageShown: boolean;
};

export const NO_HOST: HostSnapshot = { session: null, state: null, pageShown: false };

/** The stream is running (or being ended): the phases in which leaving the page must not leave the room. */
export function isHostLive(state: Pick<HostState, 'phase'> | null): boolean {
  return !!state && (state.phase === 'live' || state.phase === 'reconnecting' || state.phase === 'ending');
}

/**
 * Holds the site's one host session above the pages (doc 18, "Small window while live"), so moving between pages
 * keeps the stream: the same connection and the same published camera. Rules:
 * - the go-live page makes the session and says when it is on screen;
 * - leaving that page keeps a running stream (the small window takes over) and lets go of anything else
 *   (a camera preview, an ended stream);
 * - closing never ends the stream on the server: it leaves the room, and the astrologer can continue (decision A).
 */
export class HostStore {
  private snapshot: HostSnapshot = NO_HOST;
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

  /** A new session takes the place of the old one (which leaves its room). */
  open(session: HostSession): void {
    this.close();
    this.unsubscribe = session.subscribe(() => this.publish(session));
    this.publish(session);
  }

  /** Lets the session go: it leaves the room, the stream stays on the server until it is continued or times out. */
  close(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    const old = this.snapshot.session;
    if (old) void old.leave();
    this.snapshot = { ...NO_HOST, pageShown: this.pages > 0 };
    this.emit();
  }

  /** The go-live page came on screen. Returns what to call when it goes. */
  showPage(): () => void {
    this.pages += 1;
    this.refresh();
    let gone = false;
    return () => {
      if (gone) return;
      gone = true;
      this.pages -= 1;
      if (this.pages > 0) return;
      if (isHostLive(this.snapshot.state)) this.refresh();
      else this.close();
    };
  }

  private publish(session: HostSession): void {
    if (this.snapshot.session !== session && this.snapshot.session) return;
    this.snapshot = { session, state: session.getState(), pageShown: this.pages > 0 };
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
