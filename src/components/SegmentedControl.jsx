import { useLayoutEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { cn } from '../lib/utils';

/**
 * Apple-style warm segmented control with a sliding active pill indicator.
 * Uses compositor-friendly CSS transform + width transitions (--ease-out 200ms)
 * and snaps immediately on keyboard navigation or reduced motion.
 */
export function SegmentedControl({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md', // 'sm' | 'md'
  className,
  buttonClassName
}) {
  const containerRef = useRef(null);
  const buttonRefs = useRef({});
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });

  useLayoutEffect(() => {
    const updateIndicator = () => {
      const container = containerRef.current;
      const activeBtn = buttonRefs.current[value];
      if (!container || !activeBtn) return;

      // Measure relative to padding box using offsetLeft/offsetWidth (zoom & scroll safe)
      const left = activeBtn.offsetLeft;
      const width = activeBtn.offsetWidth;
      if (width > 0) {
        setIndicator({ left, width, ready: true });
      }
    };

    updateIndicator();

    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateIndicator);
    observer.observe(container);
    return () => observer.disconnect();
  }, [value, options]);

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex items-center rounded-xl bg-[#E5E5EA]/75 border border-black/[0.04] select-none',
        size === 'sm' ? 'p-0.5 rounded-[10px]' : 'p-1',
        className
      )}
    >
      {/* Sliding pure-white Apple active pill */}
      {indicator.ready && (
        <span
          aria-hidden="true"
          className={cn(
            'absolute top-1 bottom-1 left-0 bg-white border border-black/[0.04] shadow-xs pointer-events-none',
            size === 'sm' ? 'top-0.5 bottom-0.5 rounded-[8px]' : 'rounded-[10px]',
            'transition-[transform,width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
            'motion-reduce:transition-none [html[data-input=keyboard]_&]:transition-none'
          )}
          style={{
            width: `${indicator.width}px`,
            transform: `translateX(${indicator.left}px)`
          }}
        />
      )}

      {options.map((opt) => {
        const isActive = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              if (el) buttonRefs.current[opt.value] = el;
            }}
            type="button"
            data-mode={opt.dataMode}
            aria-pressed={opt.ariaPressed ?? isActive}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative z-10 inline-flex items-center justify-center gap-1.5 font-medium transition-colors duration-150',
              size === 'sm'
                ? 'px-2.5 py-1 text-[11px] rounded-[8px] min-h-[28px] min-w-[44px]'
                : 'px-3 sm:px-3.5 py-1.5 text-[12px] rounded-[10px]',
              isActive ? 'text-[#1D1D1F] font-semibold' : 'text-[#6E6E73] hover:text-[#1D1D1F]',
              opt.hiddenClass,
              buttonClassName
            )}
          >
            {Icon && <Icon className={size === 'sm' ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0'} />}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

SegmentedControl.propTypes = {
  options: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.string.isRequired,
      label: PropTypes.node.isRequired,
      icon: PropTypes.elementType,
      title: PropTypes.string,
      dataMode: PropTypes.string,
      hiddenClass: PropTypes.string,
      ariaPressed: PropTypes.bool
    })
  ).isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  ariaLabel: PropTypes.string,
  size: PropTypes.oneOf(['sm', 'md']),
  className: PropTypes.string,
  buttonClassName: PropTypes.string
};
