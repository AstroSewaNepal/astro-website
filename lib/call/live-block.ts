/** Who a person is in a live stream that blocks a consultation call: the paid caller, or the astrologer hosting. */
export type LiveCallKind = 'caller' | 'host';

/**
 * Why a consultation call can't start right now (the app's two toasts in its chat screen): the same camera and
 * microphone would feed two rooms at once.
 */
export function liveCallBlockMessage(kind: LiveCallKind): string {
  return kind === 'host'
    ? "You're live streaming. End your live stream before starting a consultation call."
    : "You're in a live call. End the live call before starting a consultation call.";
}
