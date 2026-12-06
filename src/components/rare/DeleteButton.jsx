import { useState, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { Trash2, Check, X, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * Delete Button with two-step inline confirmation.
 * Prevents accidental deletions without disruptive modals.
 */
export function DeleteButton({
  onConfirm,
  onCancel,
  'aria-label': ariaLabel = 'Delete item',
  timeoutMs = 3500,
  className
}) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const timerRef = useRef(null);

  const wrapper = useRef(null);
  const keyboardConfirm = useRef(false);
  useEffect(() => {
    if (!keyboardConfirm.current) return;
    wrapper.current.querySelector('button')?.focus();
    if (!isConfirming) keyboardConfirm.current = false;
  }, [isConfirming]);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimer();
  }, []);

  const handleClick = (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    if (isLoading) return;

    if (!isConfirming) {
      keyboardConfirm.current = e.detail === 0;
      setIsConfirming(true);
      clearTimer();
      if (keyboardConfirm.current) return;
      timerRef.current = setTimeout(() => {
        setIsConfirming(false);
        onCancel?.();
      }, timeoutMs);
    } else {
      clearTimer();
      setIsLoading(true);
      Promise.resolve(onConfirm?.(e))
        .catch(() => {})
        .finally(() => {
          setIsLoading(false);
          setIsConfirming(false);
        });
    }
  };

  const handleCancel = (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    clearTimer();
    setIsConfirming(false);
    onCancel?.();
  };

  return (
    <div
      ref={wrapper}
      onKeyDown={e => { if (isConfirming && e.key === "Escape") handleCancel(e); }}
      className={cn("inline-flex items-center relative z-20", className)}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
      onPointerDown={(e) => { e.stopPropagation(); }}
    >

        {!isConfirming ? (
          <button
            key="idle"
            type="button"
            onClick={handleClick}
            aria-label={ariaLabel}
            className="p-2 rounded-xl text-[#8C7B6B] hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors shadow-xs"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        ) : (
          <div
            key="confirming"
            className="flex items-center gap-1 p-1 rounded-xl bg-red-50 border border-red-200 shadow-sm"
          >
            <button
              type="button"
              disabled={isLoading}
              onClick={handleClick}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold shadow-xs transition-colors"
              aria-label={`Confirm ${ariaLabel}`}
            >
              {isLoading ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Check className="w-3 h-3" />
              )}
              <span>Confirm?</span>
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={handleCancel}
              className="p-1 rounded-lg text-red-600 hover:bg-red-100 transition-colors"
              aria-label="Cancel deletion"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

    </div>
  );
}

DeleteButton.propTypes = {
  onConfirm: PropTypes.func.isRequired,
  onCancel: PropTypes.func,
  'aria-label': PropTypes.string,
  timeoutMs: PropTypes.number,
  className: PropTypes.string
};
