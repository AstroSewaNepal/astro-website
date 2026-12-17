/**
 * Whether to open the system share sheet: phones and tablets only (a touch screen). On computers the buttons copy
 * the link and say so instead: Chrome on macOS has a share sheet, but it opens away from the button or not at all,
 * so a tap looked like it did nothing (boss's Mac, 2026-12-17).
 */
export function canUseShareSheet(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof window !== 'undefined' &&
    window.matchMedia('(pointer: coarse)').matches
  );
}
