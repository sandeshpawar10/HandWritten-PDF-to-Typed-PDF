import { Panel } from '../Panel';
import { useState } from 'react';
import PropTypes from 'prop-types';
import { HelpCircle, X, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useTypedDocMotion, easeOutCurve, isKeyboardInput } from '../../lib/motion';
import { cn } from '../../lib/utils';
import { DEFAULT_FAQ_ITEMS } from '../../lib/rareUiConstants';

export { DEFAULT_FAQ_ITEMS };

export function FAQDrawer({ isOpen, onClose, className }) {
  const [openItem, setOpenItem] = useState(DEFAULT_FAQ_ITEMS[0]?.id || null);
  const { reduce } = useTypedDocMotion();

  return (
    <Panel open={isOpen} position="right" onClose={onClose} label="Frequently Asked Questions & Help">
      <div className={cn("flex flex-col h-full", className)}>
        {/* Header */}
        <div className="apple-glass-bar p-5 border-b border-black/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0071E3]/10 border border-[#0071E3]/20 flex items-center justify-center">
              <HelpCircle className="w-5 h-5 text-[#0071E3]" />
            </div>
            <div>
              <h3 className="font-sans font-semibold text-base text-[#1D1D1F] type-heading">Help & Documentation</h3>
              <p className="text-[11px] text-[#6E6E73]">Everything you need to know about TypedDoc</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help drawer"
            className="p-2 rounded-xl text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.05] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Accordion Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#F5F5F7]">
          {DEFAULT_FAQ_ITEMS.map((item) => {
            const isExpanded = openItem === item.id;
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-black/[0.08] bg-white overflow-hidden transition-shadow duration-150 shadow-2xs hover:shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setOpenItem(isExpanded ? null : item.id)}
                  aria-expanded={isExpanded}
                  className="w-full p-4 text-left flex items-center justify-between gap-3 font-semibold text-[13px] text-[#1D1D1F] hover:text-[#0071E3] transition-colors"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    className={cn(
                      "w-4 h-4 shrink-0 text-[#86868B] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
                      isExpanded && "rotate-180 text-[#0071E3]"
                    )}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={!reduce && !isKeyboardInput() ? { height: 0, opacity: 0 } : false}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={!reduce && !isKeyboardInput() ? { height: 0, opacity: 0 } : { opacity: 0 }}
                      transition={{
                        duration: isKeyboardInput() ? 0 : reduce ? 0.14 : 0.2,
                        ease: easeOutCurve
                      }}
                      className="overflow-hidden"
                    >
                      <div className="p-4 pt-0 text-[12px] text-[#6E6E73] leading-relaxed border-t border-black/[0.05] mt-1">
                        {item.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="apple-glass-bar p-4 border-t border-black/[0.08] text-center text-[11px] text-[#86868B]">
          <p>TypedDoc AI Engine v2.0 • Academic OCR Architecture</p>
        </div>
      </div>
    </Panel>
  );
}

FAQDrawer.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  className: PropTypes.string
};
