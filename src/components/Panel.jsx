import { useLayoutEffect, useRef, useState } from 'react';
import { projectEndpoint, rubberband } from '../lib/fluidPhysics';

export function useDesktop() {
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  useLayoutEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const update = () => setDesktop(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return desktop;
}

// Native modal focus containment and restoration also work for nested panels.
// Bottom sheets support 1:1 pointer-capture drag-to-dismiss with velocity projection & rubber-banding.
export function Panel({ open, onClose, label, position = 'center', children }) {
  const ref = useRef(null);
  const dragStateRef = useRef(null);

  useLayoutEffect(() => {
    const panel = ref.current;
    if (!open || !panel) return;
    panel.style.transform = '';
    panel.style.transition = '';
    panel.showModal();
    return () => {
      if (panel.open) panel.close();
    };
  }, [open]);

  const handlePointerDown = (e) => {
    if (position !== 'bottom') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const panel = ref.current;
    if (!panel || !panel.open) return;

    // Respect reduced motion & keyboard mode
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (document.documentElement.dataset.input === 'keyboard') return;

    // Don't hijack drag when starting directly on an interactive control or scrolled body
    if (e.target.closest('button, input, textarea, select, a, [role="button"]')) return;
    if (panel.scrollTop > 2) return;

    dragStateRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      lastY: e.clientY,
      currentOffset: 0,
      active: false,
      samples: [{ y: e.clientY, t: performance.now() }]
    };
  };

  const handlePointerMove = (e) => {
    const state = dragStateRef.current;
    const panel = ref.current;
    if (!state || !panel || e.pointerId !== state.pointerId) return;

    const rawDelta = e.clientY - state.startY;
    if (!state.active) {
      // 8px hysteresis before committing to vertical sheet drag
      if (Math.abs(rawDelta) < 8) return;
      // If user is scrolling down inside content when upward drag starts, bail unless at top
      if (rawDelta < 0 && panel.scrollTop > 0) {
        dragStateRef.current = null;
        return;
      }
      state.active = true;
      try {
        panel.setPointerCapture(e.pointerId);
      } catch {
        // ignore capture errors on synthetic events
      }
      panel.style.transition = 'none';
    }

    const height = panel.getBoundingClientRect().height || 400;
    const visualOffset = rawDelta < 0
      ? rubberband(rawDelta, height, 0.55)
      : rawDelta;

    state.currentOffset = visualOffset;
    state.lastY = e.clientY;
    const now = performance.now();
    state.samples.push({ y: e.clientY, t: now });
    // Keep last ~80ms of pointer samples for velocity handoff
    state.samples = state.samples.filter((s) => now - s.t <= 80);

    panel.style.transform = `translateY(${visualOffset}px)`;
  };

  const finishDrag = (e) => {
    const state = dragStateRef.current;
    const panel = ref.current;
    dragStateRef.current = null;
    if (!state || !panel || !state.active) return;

    try {
      if (panel.hasPointerCapture?.(e.pointerId)) {
        panel.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    const samples = state.samples;
    let velocityY = 0; // px/s
    if (samples.length >= 2) {
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dt = Math.max(last.t - first.t, 1);
      velocityY = ((last.y - first.y) / dt) * 1000;
    }

    const height = panel.getBoundingClientRect().height || 400;
    const projected = state.currentOffset + projectEndpoint(velocityY, 0.998);
    const shouldDismiss =
      state.currentOffset > height * 0.38 ||
      (velocityY > 280 && state.currentOffset > 16) ||
      (projected > height * 0.45 && state.currentOffset > 24);

    if (shouldDismiss) {
      const anim = panel.animate(
        [
          { transform: `translateY(${state.currentOffset}px)` },
          { transform: 'translateY(100%)' }
        ],
        { duration: 220, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' }
      );
      anim.onfinish = () => {
        panel.style.transform = '';
        panel.style.transition = '';
        anim.cancel();
        onClose();
      };
    } else {
      const anim = panel.animate(
        [
          { transform: `translateY(${state.currentOffset}px)` },
          { transform: 'translateY(0px)' }
        ],
        { duration: 280, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
      );
      anim.onfinish = () => {
        panel.style.transform = '';
        panel.style.transition = '';
      };
    }
  };

  return (
    <dialog
      ref={ref}
      className={`panel panel-${position}`}
      aria-label={label}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) onClose();
      }}
    >
      {position === 'bottom' && (
        <div className="flex justify-center pt-1 pb-2.5 cursor-grab active:cursor-grabbing touch-none" aria-hidden="true">
          <div className="w-9 h-1 rounded-full bg-[#D4C9B8]" />
        </div>
      )}
      {children}
    </dialog>
  );
}
