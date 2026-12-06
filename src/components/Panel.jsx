import { useLayoutEffect, useRef, useState } from 'react';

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
export function Panel({ open, onClose, label, position = 'center', children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const panel = ref.current;
    if (!open) return;
    panel.showModal();
    return () => panel.close();
  }, [open]);

  return (
    <dialog ref={ref} className={`panel panel-${position}`} aria-label={label}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) onClose();
      }}>
      {children}
    </dialog>
  );
}
