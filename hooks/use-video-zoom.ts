'use client';

import { useEffect, useState, type CSSProperties, type RefObject } from 'react';
import { videoZoom } from '@/lib/live/ui';

/** Put on a live <video> with `object-contain`: the picture fills the area up to the zoom limit (see videoZoom). */
export const VIDEO_ZOOM_CLASS = 'object-contain [transform:scale(var(--live-zoom,1))] lg:[transform:none]';
/** The same at every width: for the small floating window, which is small on desktop too. */
export const VIDEO_ZOOM_ALL_CLASS = 'object-contain [transform:scale(var(--live-zoom,1))]';

/**
 * Your own camera on a live screen (the parent must be positioned). Phones fill the area and crop the edges, the
 * 1-to-1 call's plain recipe: with the measured zoom an iPhone showed its own picture small, with bars on every
 * side. Desktop shows the whole picture.
 */
export const VIDEO_SELF_CLASS = 'absolute inset-0 h-full w-full object-cover lg:object-contain';
/** The same in the small floating window, where desktop keeps the measured zoom. */
export const VIDEO_SELF_ALL_CLASS =
  'absolute inset-0 h-full w-full object-cover lg:object-contain lg:[transform:scale(var(--live-zoom,1))]';

/**
 * The style that carries a live video's zoom. It follows the picture's own shape (a phone turning, a camera
 * switch) and the area's size (a call splitting the screen). Desktop layouts ignore it and show the whole picture
 * (VIDEO_ZOOM_CLASS); the small window uses it everywhere (VIDEO_ZOOM_ALL_CLASS).
 */
export function useVideoZoom(video: RefObject<HTMLVideoElement | null>): CSSProperties {
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const measure = () => setZoom(videoZoom(el.videoWidth, el.videoHeight, el.clientWidth, el.clientHeight));
    el.addEventListener('loadedmetadata', measure);
    el.addEventListener('resize', measure);
    // Also reports the first size, and a hidden video coming into view.
    const sizes = new ResizeObserver(measure);
    sizes.observe(el);
    return () => {
      el.removeEventListener('loadedmetadata', measure);
      el.removeEventListener('resize', measure);
      sizes.disconnect();
    };
  }, [video]);
  return { '--live-zoom': zoom } as CSSProperties;
}
