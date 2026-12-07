'use client';

import { useEffect, useState, type CSSProperties, type RefObject } from 'react';
import { videoZoom } from '@/lib/live/ui';

/** Put on a live <video> with `object-contain`: the picture fills the area up to the zoom limit (see videoZoom). */
export const VIDEO_ZOOM_CLASS = 'object-contain [transform:scale(var(--live-zoom,1))] lg:[transform:none]';
/** The same at every width: for the small floating window, which is small on desktop too. */
export const VIDEO_ZOOM_ALL_CLASS = 'object-contain [transform:scale(var(--live-zoom,1))]';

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
