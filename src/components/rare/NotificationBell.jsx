import { useState, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { Bell, CheckCheck, Trash2, X, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  subscribeNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  clearAllNotifications
} from '../../lib/notifications';
import { useTypedDocMotion, easeOutCurve, isKeyboardInput } from '../../lib/motion';
import { cn } from '../../lib/utils';

function formatRelativeTime(ts) {
  if (!ts) return '';
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export function NotificationBell({ onSelectDoc, userId, className }) {
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef(null);
  const { reduce } = useTypedDocMotion();

  useEffect(() => {
    const unsubscribe = subscribeNotifications(setNotifications, userId);
    return unsubscribe;
  }, [userId]);

  // Close popover when clicking outside
  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const handleItemClick = (n) => {
    markNotificationAsRead(n.id, userId);
    if (n.docId && onSelectDoc) {
      onSelectDoc(n.docId);
      setIsOpen(false);
    }
  };

  return (
    <div className={cn("inline-block", className)} ref={popoverRef}
      onKeyDown={event => {
        if (event.key === 'Escape' && isOpen) {
          event.preventDefault();
          setIsOpen(false);
          popoverRef.current.querySelector('button').focus();
        }
      }}>
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={isOpen}
        className={cn(
          "relative p-2 rounded-xl bg-white border border-black/[0.08] hover:bg-[#F5F5F7] transition-colors shadow-2xs text-[#1D1D1F]",
          isOpen && "ring-2 ring-[#0071E3]/25 border-[#0071E3]/40"
        )}
      >
        <Bell className="w-4 h-4 text-[#1D1D1F]" />

        {unreadCount > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#0071E3] text-white text-[10px] font-bold flex items-center justify-center shadow-xs tabular-nums"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Flyout Popover (anchored to bell trigger at top-right) */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            style={{ transformOrigin: 'top right' }}
            initial={
              isKeyboardInput()
                ? false
                : reduce
                  ? { opacity: 0 }
                  : { opacity: 0, transform: 'scale(0.96) translateY(-4px)' }
            }
            animate={{ opacity: 1, transform: 'scale(1) translateY(0px)' }}
            exit={
              isKeyboardInput()
                ? { opacity: 0 }
                : reduce
                  ? { opacity: 0 }
                  : { opacity: 0, transform: 'scale(0.96) translateY(-4px)' }
            }
            transition={{
              duration: isKeyboardInput() ? 0 : reduce ? 0.14 : 0.18,
              ease: easeOutCurve
            }}
            className="notification-list apple-glass-popover absolute inset-x-2 top-full rounded-2xl border border-black/[0.08] z-50 overflow-hidden font-sans text-xs"
          >
            {/* Header */}
            <div className="apple-glass-bar flex items-center justify-between p-3.5 border-b border-black/[0.06]">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#1D1D1F] text-sm">Notifications</span>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#0071E3]/10 text-[#0071E3] font-mono text-[10px] font-semibold tabular-nums">
                    {unreadCount} new
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllNotificationsAsRead(userId)}
                    title="Mark all as read"
                    className="p-1 rounded-lg text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.05] transition-colors"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                  </button>
                )}
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={() => clearAllNotifications(userId)}
                    title="Clear all"
                    className="p-1 rounded-lg text-[#6E6E73] hover:text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1 rounded-lg text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.05] transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* List */}
            <div className="max-h-80 overflow-y-auto divide-y divide-black/[0.05]">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-[#6E6E73]">
                  <p className="font-medium">No recent notifications</p>
                  <p className="text-[11px] mt-1 opacity-75">OCR events and PDF downloads will appear here.</p>
                </div>
              ) : (
                notifications.map((n) => {
                  const Icon = n.type === 'success'
                    ? CheckCircle2
                    : n.type === 'error'
                      ? AlertTriangle
                      : n.type === 'warning'
                        ? AlertTriangle
                        : Info;

                  const colorClass = n.type === 'success'
                    ? 'text-emerald-600'
                    : n.type === 'error'
                      ? 'text-red-600'
                      : n.type === 'warning'
                        ? 'text-amber-600'
                        : 'text-[#0071E3]';

                  return (
                    <button type="button"
                      key={n.id}
                      onClick={() => handleItemClick(n)}
                      className={cn(
                        "w-full text-left p-3 transition-colors flex items-start gap-2.5 cursor-pointer",
                        n.read ? "bg-transparent hover:bg-black/[0.03]" : "bg-white hover:bg-[#F5F5F7]"
                      )}
                    >
                      <div className="mt-0.5 shrink-0">
                        <Icon className={cn("w-4 h-4", colorClass)} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className={cn("font-semibold text-[12px] truncate", n.read ? "text-[#6E6E73]" : "text-[#1D1D1F]")}>
                            {n.title}
                          </span>
                          <span className="text-[10px] text-[#86868B] font-mono shrink-0">
                            {formatRelativeTime(n.timestamp)}
                          </span>
                        </div>
                        {n.message && (
                          <p className="text-[11px] text-[#6E6E73] line-clamp-2 leading-relaxed">
                            {n.message}
                          </p>
                        )}
                      </div>

                      {!n.read && (
                        <div className="w-2 h-2 rounded-full bg-[#0071E3] shrink-0 mt-1.5" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

NotificationBell.propTypes = {
  onSelectDoc: PropTypes.func,
  userId: PropTypes.string,
  className: PropTypes.string
};

