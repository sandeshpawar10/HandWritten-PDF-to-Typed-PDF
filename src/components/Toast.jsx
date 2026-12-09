/**
 * Toast Notification System
 * Replaces browser alert() with warm translucent toast notifications
 * featuring symmetric entrance/exit paths and swipe-to-dismiss gestures.
 */
import { useState, useEffect, useRef } from 'react';
import { X, CheckCircle2, AlertCircle, AlertTriangle, Info } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { isKeyboardInput, easeOutCurve } from '../lib/motion';

const toastStore = {
  listeners: [],
  toasts: [],

  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  },

  notify() {
    this.listeners.forEach(listener => listener(this.toasts));
  },

  add(toastItem) {
    const id = Math.random().toString(36).substring(2, 11);
    const newToast = { id, ...toastItem, createdAt: Date.now() };
    this.toasts = [...this.toasts, newToast];
    this.notify();

    // Auto-remove after duration
    if (toastItem.duration !== Infinity) {
      setTimeout(() => this.remove(id), toastItem.duration || 5000);
    }

    return id;
  },

  remove(id) {
    this.toasts = this.toasts.filter(t => t.id !== id);
    this.notify();
  }
};

// Toast API
export const toast = {
  clear() { toastStore.toasts = []; toastStore.notify(); },
  success: (message, options = {}) =>
    toastStore.add({ type: 'success', message, ...options }),

  error: (message, options = {}) =>
    toastStore.add({ type: 'error', message, ...options }),

  warning: (message, options = {}) =>
    toastStore.add({ type: 'warning', message, ...options }),

  info: (message, options = {}) =>
    toastStore.add({ type: 'info', message, ...options }),

  dismiss: (id) => toastStore.remove(id)
};

// Toast Container Component
export function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    return toastStore.subscribe(setToasts);
  }, []);

  return (
    <div className="toast-stack fixed top-4 right-4 z-[9999] pointer-events-none" aria-live="polite" role="status">
      <AnimatePresence initial={false}>
        {toasts.map(item => (
          <Toast key={item.id} toast={item} onDismiss={() => toastStore.remove(item.id)} />
        ))}
      </AnimatePresence>
    </div>
  );
}

function Toast({ toast: item, onDismiss }) {
  const reduceMotion = useReducedMotion();
  const dragStartRef = useRef(null);
  const cardRef = useRef(null);

  const config = {
    success: {
      icon: CheckCircle2,
      bgClass: 'bg-[#F4FAF4]/92 border-[#5B8C5A]/30',
      iconClass: 'text-[#5B8C5A]',
      textClass: 'text-[#2D472C]'
    },
    error: {
      icon: AlertCircle,
      bgClass: 'bg-[#FDF4F3]/92 border-[#C25B4E]/30',
      iconClass: 'text-[#C25B4E]',
      textClass: 'text-[#6E2C24]'
    },
    warning: {
      icon: AlertTriangle,
      bgClass: 'bg-[#FFF8EE]/94 border-[#C4853C]/35',
      iconClass: 'text-[#C4853C]',
      textClass: 'text-[#5C3D24]'
    },
    info: {
      icon: Info,
      bgClass: 'bg-white/95 border-black/[0.08]',
      iconClass: 'text-[#0071E3]',
      textClass: 'text-[#1D1D1F]'
    }
  };

  const { icon: Icon, bgClass, iconClass, textClass } = config[item.type] || config.info;

  const handlePointerDown = (e) => {
    if (reduceMotion || isKeyboardInput()) return;
    if (e.target.closest('button')) return;
    dragStartRef.current = { x: e.clientX, t: performance.now(), offset: 0, active: false, id: e.pointerId };
  };

  const handlePointerMove = (e) => {
    const drag = dragStartRef.current;
    const el = cardRef.current;
    if (!drag || !el || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.active && Math.abs(dx) < 8) return;
    if (!drag.active) {
      drag.active = true;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      el.style.transition = 'none';
    }
    drag.offset = dx;
    const opacity = Math.max(0.25, 1 - Math.abs(dx) / 220);
    el.style.transform = `translateX(${dx}px)`;
    el.style.opacity = String(opacity);
  };

  const handlePointerEnd = (e) => {
    const drag = dragStartRef.current;
    const el = cardRef.current;
    dragStartRef.current = null;
    if (!drag || !el || !drag.active) return;

    try {
      if (el.hasPointerCapture?.(e.pointerId)) {
        el.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    const elapsedMs = Math.max(performance.now() - drag.t, 1);
    const velocity = Math.abs(drag.offset) / elapsedMs; // px/ms

    if (Math.abs(drag.offset) >= 88 || velocity > 0.11) {
      onDismiss();
    } else {
      el.style.transition = 'transform 220ms cubic-bezier(0.23, 1, 0.32, 1), opacity 220ms ease';
      el.style.transform = 'translateX(0px)';
      el.style.opacity = '1';
    }
  };

  const instant = isKeyboardInput();
  const initialState = reduceMotion
    ? { opacity: 0 }
    : { opacity: 0, transform: 'translateY(-12px) scale(0.96)' };
  const exitState = reduceMotion
    ? { opacity: 0 }
    : { opacity: 0, transform: 'translateY(-12px) scale(0.96)' };

  return (
    <motion.div
      initial={instant ? false : initialState}
      animate={{ opacity: 1, transform: 'translateY(0px) scale(1)' }}
      exit={instant ? { opacity: 0 } : exitState}
      transition={{ duration: instant ? 0 : reduceMotion ? 0.14 : 0.24, ease: easeOutCurve }}
      className="mb-3 pointer-events-auto w-96 max-w-full"
    >
      <div
        ref={cardRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className={`${bgClass} border rounded-2xl shadow-lg backdrop-blur-xl p-4 flex items-start gap-3 touch-pan-y select-none`}
        style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.75), var(--shadow-lg)' }}
      >
        <Icon className={`w-5 h-5 ${iconClass} shrink-0 mt-0.5`} />
        <p className={`flex-1 text-sm font-medium ${textClass} leading-relaxed`}>
          {item.message}
        </p>
        <button
          type="button"
          onClick={onDismiss}
          className={`${iconClass} hover:opacity-70 transition-opacity shrink-0 p-1 rounded-lg`}
          aria-label="Dismiss notification"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  );
}
