import { useState, useEffect } from 'react';
import {
  easeOutCurve,
  easeInOutCurve,
  easeDrawerCurve,
  springUI,
  springMomentum,
  springCounter,
  rubberband,
  projectEndpoint
} from './fluidPhysics';

export {
  easeOutCurve,
  easeInOutCurve,
  easeDrawerCurve,
  springUI,
  springMomentum,
  springCounter,
  rubberband,
  projectEndpoint
};

/**
 * Backward-compatible motion presets aligned with Apple-style damping & response.
 */
export const springGentle = springUI;
export const springBouncy = springMomentum;
export const springSnappy = { type: 'spring', duration: 0.28, bounce: 0 };

/**
 * Returns true when the latest user interaction was via keyboard navigation.
 */
export function isKeyboardInput() {
  if (typeof document === 'undefined') return false;
  return document.documentElement.dataset.input === 'keyboard';
}

/**
 * Shared motion policy hook.
 * Adapts decorative and spatial transitions when prefers-reduced-motion is active.
 */
export function useTypedDocMotion() {
  const [reduce, setReduce] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReduce(e.matches);

    mediaQuery.addEventListener?.('change', onChange);
    return () => mediaQuery.removeEventListener?.('change', onChange);
  }, []);

  return {
    reduce,
    duration: reduce ? 0.14 : 0.22,
    spring: reduce ? { duration: 0.14 } : springUI,
    springBouncy: reduce ? { duration: 0.14 } : springMomentum,
    springSnappy: reduce ? { duration: 0.1 } : springSnappy,
    fade: reduce
      ? { duration: 0.14, ease: 'easeOut' }
      : { duration: 0.2, ease: easeOutCurve }
  };
}
