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
            <h3 className="text-lg font-serif font-black text-[#3D2E1C]">{title}</h3>
          </div>
          <button
            onClick={handleCancel}
            className="p-1.5 rounded-xl hover:bg-[#E8DFD0] transition-colors text-[#8C7B6B]"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#6B5D4F] leading-relaxed mb-6">{message}</p>

        <div className="flex gap-3">
          <button
            onClick={handleCancel}
            className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-[#E8DFD0] text-[#3D2E1C] font-medium hover:bg-[#F5F0E8] transition-colors"
          >
            {cancelText}
          </button>
          <button
            onClick={handleConfirm}
            className={cn(
              "flex-1 px-4 py-2.5 rounded-xl font-medium transition-colors",
              variant === 'danger'
                ? "bg-red-600 text-white hover:bg-red-700"
                : "bg-[#8B5E3C] text-white hover:bg-[#7A5133]"
            )}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </Panel>
  );
}
