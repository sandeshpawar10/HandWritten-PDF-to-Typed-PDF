import { Panel } from './Panel';
import { AlertTriangle, X } from 'lucide-react';
import { cn } from '../lib/utils';

/**
 * Issue #10: Professional confirmation dialog to replace browser confirm()
 */
export function ConfirmDialog({ isOpen, onClose, onConfirm, onCancel, title, message, confirmText = 'Confirm', cancelText = 'Cancel', variant = 'default' }) {
  const handleCancel = onCancel || onClose;

  const handleConfirm = () => {
    onConfirm?.();
    if (onClose) onClose();
    else if (onCancel) onCancel();
  };

  return (
    <Panel open={isOpen} label={title} onClose={handleCancel}>
      <div className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            {variant === 'danger' && (
              <div className="w-10 h-10 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
            )}
            <h3 className="text-lg font-sans font-semibold tracking-[-0.015em] text-[#1D1D1F]">{title}</h3>
          </div>
          <button
            onClick={handleCancel}
            className="p-1.5 rounded-xl hover:bg-black/[0.05] transition-colors text-[#6E6E73]"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#6E6E73] leading-relaxed mb-6">{message}</p>

        <div className="flex gap-3">
          <button
            onClick={handleCancel}
            className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[#1D1D1F] font-medium hover:bg-[#F5F5F7] transition-colors"
          >
            {cancelText}
          </button>
          <button
            onClick={handleConfirm}
            className={cn(
              "flex-1 px-4 py-2.5 rounded-xl font-medium transition-colors",
              variant === 'danger'
                ? "bg-[#FF3B30] text-white hover:bg-red-600"
                : "bg-[#0071E3] text-white hover:bg-[#0077ED]"
            )}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </Panel>
  );
}
