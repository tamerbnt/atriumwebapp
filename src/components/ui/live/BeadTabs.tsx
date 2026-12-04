import React, {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { BeadTabsController, wakeBeadBody } from './beadPhysics';
import { Motion } from '../../../utils/atriumSprings';

export interface BeadTabOption {
  value?: string;
  id?: string;
  label?: React.ReactNode;
  icon?: React.ReactNode;
  count?: number | string;
  tooltip?: string;
  disabled?: boolean;
  'aria-label'?: string;
  'data-testid'?: string;
}

export interface BeadTabsProps {
  options: BeadTabOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (val: string) => void;
  onChange?: (val: string) => void;
  variant?: 'default' | 'compact';
  'aria-label'?: string;
  className?: string;
  trackClassName?: string;
  style?: React.CSSProperties;
}

const getOptVal = (o?: BeadTabOption): string => (o ? (o.value ?? o.id ?? '') : '');

export const BeadTabs = React.memo(
  forwardRef<HTMLDivElement, BeadTabsProps>(function BeadTabs(
    {
      options,
      value: controlledValue,
      defaultValue,
      onValueChange,
      onChange,
      variant = 'default',
      'aria-label': ariaLabel,
      className = '',
      trackClassName = '',
      style,
    },
    ref
  ) {
    const rawId = useId();
    const gooFilterId = `atr-bead-goo-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

    const isControlled = controlledValue !== undefined;
    const firstEnabled = getOptVal(options.find((o) => !o.disabled)) || getOptVal(options[0]);
    const [internalValue, setInternalValue] = useState<string>(
      defaultValue !== undefined ? defaultValue : firstEnabled
    );
    const currentValue = isControlled ? controlledValue : internalValue;

    const selectedIndex = Math.max(
      0,
      options.findIndex((o) => getOptVal(o) === currentValue)
    );

    const scrollRef = useRef<HTMLDivElement>(null);
    const rowRef = useRef<HTMLDivElement>(null);
    const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const bdsRef = useRef<SVGPathElement>(null);
    const hvbRef = useRef<SVGPathElement>(null);
    const railRef = useRef<SVGPathElement>(null);
    const filterRef = useRef<SVGFilterElement>(null);
    const ctrlRef = useRef<BeadTabsController | null>(null);
    const scrubRef = useRef(false);

    const indexRef = useRef(selectedIndex);
    indexRef.current = selectedIndex;

    const optionsRef = useRef(options);
    optionsRef.current = options;

    useImperativeHandle(ref, () => scrollRef.current as HTMLDivElement);

    const updateOverflowEdges = useCallback(() => {
      const el = scrollRef.current;
      if (!el) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 2) {
        el.removeAttribute('data-fade-left');
        el.removeAttribute('data-fade-right');
        return;
      }
      const dirRtl = typeof getComputedStyle === 'function' && getComputedStyle(el).direction === 'rtl';
      const sl = el.scrollLeft;
      let hasLeft = false;
      let hasRight = false;
      if (dirRtl) {
        // Browsers report either negative or positive scrollLeft in RTL; check absolute distance
        const abs = Math.abs(sl);
        hasLeft = abs < maxScroll - 2;
        hasRight = abs > 2;
      } else {
        hasLeft = sl > 2;
        hasRight = sl < maxScroll - 2;
      }
      if (hasLeft) el.setAttribute('data-fade-left', 'true');
      else el.removeAttribute('data-fade-left');
      if (hasRight) el.setAttribute('data-fade-right', 'true');
      else el.removeAttribute('data-fade-right');
    }, []);

    const scrollActiveIntoView = useCallback((idx: number, smooth: boolean) => {
      const scroller = scrollRef.current;
      const btn = tabRefs.current[idx];
      if (!scroller || !btn) return;
      if (scroller.scrollWidth <= scroller.clientWidth + 2) return;

      const sRect = scroller.getBoundingClientRect();
      const bRect = btn.getBoundingClientRect();
      const pad = 20;
      let delta = 0;
      if (bRect.left < sRect.left + pad) {
        delta = bRect.left - (sRect.left + pad);
      } else if (bRect.right > sRect.right - pad) {
        delta = bRect.right - (sRect.right - pad);
      }
      if (Math.abs(delta) > 1) {
        scroller.scrollTo({
          left: scroller.scrollLeft + delta,
          behavior: smooth && !Motion.isReduced ? 'smooth' : 'auto',
        });
      }
    }, []);

    const commitSelect = useCallback(
      (idx: number, focus: boolean) => {
        const opt = optionsRef.current[idx];
        if (!opt || opt.disabled) return;
        const val = getOptVal(opt);
        if (!isControlled) {
          setInternalValue(val);
        }
        if (val !== currentValue) {
          onValueChange?.(val);
          onChange?.(val);
        }
        ctrlRef.current?.setIndex(idx, true);
        if (focus) {
          tabRefs.current[idx]?.focus({ preventScroll: true });
        }
        scrollActiveIntoView(idx, true);
      },
      [currentValue, isControlled, onChange, onValueChange, scrollActiveIntoView]
    );

    const optionsLayoutKey = options
      .map((o) => `${getOptVal(o)}_${String(o.label)}_${o.count ?? ''}_${o.icon ? 1 : 0}`)
      .join('|');

    useLayoutEffect(() => {
      const row = rowRef.current;
      const bds = bdsRef.current;
      const hvb = hvbRef.current;
      const rail = railRef.current;
      if (!row || !bds || !hvb || !rail) return;

      const controller = new BeadTabsController(
        row,
        bds,
        hvb,
        rail,
        filterRef.current,
        indexRef.current
      );
      ctrlRef.current = controller;

      const tabEls = tabRefs.current.slice(0, options.length).filter(Boolean) as HTMLButtonElement[];
      controller.bindTabs(tabEls);
      controller.sync();
      updateOverflowEdges();
      scrollActiveIntoView(indexRef.current, false);

      let ro: ResizeObserver | undefined;
      let resizeRaf = 0;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(() => {
          if (resizeRaf) return;
          resizeRaf = requestAnimationFrame(() => {
            resizeRaf = 0;
            controller.sync();
            updateOverflowEdges();
          });
        });
        ro.observe(row);
        if (scrollRef.current) ro.observe(scrollRef.current);
      }

      let io: IntersectionObserver | undefined;
      if (typeof IntersectionObserver !== 'undefined') {
        io = new IntersectionObserver((entries) => {
          for (const e of entries) {
            if (e.target === row) {
              controller.vis = e.isIntersecting;
              if (controller.vis) wakeBeadBody(controller);
            }
          }
        });
        io.observe(row);
      }

      let mounted = true;
      if (
        typeof document !== 'undefined' &&
        document.fonts &&
        document.fonts.status !== 'loaded' &&
        document.fonts.ready
      ) {
        document.fonts.ready.then(() => {
          if (mounted) {
            controller.sync();
            updateOverflowEdges();
          }
        });
      }

      return () => {
        mounted = false;
        ro?.disconnect();
        io?.disconnect();
        if (resizeRaf) cancelAnimationFrame(resizeRaf);
        controller.dispose();
        ctrlRef.current = null;
      };
    }, [options.length, variant, scrollActiveIntoView, updateOverflowEdges]);

    useLayoutEffect(() => {
      const ctrl = ctrlRef.current;
      if (!ctrl) return;
      const tabEls = tabRefs.current.slice(0, options.length).filter(Boolean) as HTMLButtonElement[];
      ctrl.bindTabs(tabEls);
      ctrl.sync();
      updateOverflowEdges();
    }, [optionsLayoutKey, options.length, updateOverflowEdges]);

    useEffect(() => {
      const ctrl = ctrlRef.current;
      if (!ctrl) return;
      ctrl.setIndex(selectedIndex, true);
      scrollActiveIntoView(selectedIndex, true);
    }, [selectedIndex, scrollActiveIntoView]);

    // Clean global pointerup/pointercancel teardown for pointer scrubbing
    useEffect(() => {
      const handlePointerEnd = () => {
        scrubRef.current = false;
        ctrlRef.current?.setPress(false);
      };
      window.addEventListener('pointerup', handlePointerEnd);
      window.addEventListener('pointercancel', handlePointerEnd);
      return () => {
        window.removeEventListener('pointerup', handlePointerEnd);
        window.removeEventListener('pointercancel', handlePointerEnd);
      };
    }, []);

    const handleRowPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!scrubRef.current) return;
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const btn = hit?.closest('button.atr-bead-tab') as HTMLButtonElement | null;
      if (!btn) return;
      const idx = tabRefs.current.indexOf(btn);
      if (idx >= 0 && idx < options.length && idx !== indexRef.current && !options[idx]?.disabled) {
        commitSelect(idx, false);
      }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      const n = options.length;
      if (n === 0) return;

      const isRtl =
        scrollRef.current &&
        typeof getComputedStyle === 'function' &&
        getComputedStyle(scrollRef.current).direction === 'rtl';

      let step = 0;
      let target = -1;

      if (e.key === 'ArrowRight') {
        step = isRtl ? -1 : 1;
      } else if (e.key === 'ArrowLeft') {
        step = isRtl ? 1 : -1;
      } else if (e.key === 'ArrowDown') {
        step = 1;
      } else if (e.key === 'ArrowUp') {
        step = -1;
      } else if (e.key === 'Home') {
        target = 0;
        step = 1;
      } else if (e.key === 'End') {
        target = n - 1;
        step = -1;
      } else {
        return;
      }

      e.preventDefault();
      if (target < 0) {
        target = (indexRef.current + step + n) % n;
      }
      for (let attempts = 0; attempts < n; attempts++) {
        if (!options[target]?.disabled) {
          commitSelect(target, true);
          return;
        }
        target = (target + step + n) % n;
      }
    };

    return (
      <div
        ref={scrollRef}
        className={['atr-bead-scroll', className].filter(Boolean).join(' ')}
        onScroll={updateOverflowEdges}
        style={style}
      >
        <div
          ref={rowRef}
          role="tablist"
          aria-label={ariaLabel}
          data-variant={variant}
          className={['atr-bead-tl', trackClassName].filter(Boolean).join(' ')}
          onPointerMove={handleRowPointerMove}
          onKeyDown={handleKeyDown}
        >
          {options.map((opt, idx) => {
            const val = getOptVal(opt);
            const isSelected = idx === selectedIndex;
            const hasCount = opt.count !== undefined && opt.count !== null;
            return (
              <button
                key={val || idx}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                data-no-liquid="true"
                data-testid={opt['data-testid']}
                aria-selected={isSelected}
                aria-label={opt['aria-label']}
                title={opt.tooltip}
                disabled={opt.disabled}
                tabIndex={isSelected ? 0 : -1}
                className="atr-bead-tab"
                onPointerEnter={() => {
                  if (!opt.disabled) ctrlRef.current?.setHover(idx);
                }}
                onPointerLeave={() => {
                  ctrlRef.current?.setHover(-1);
                }}
                onPointerDown={() => {
                  if (opt.disabled) return;
                  scrubRef.current = true;
                  ctrlRef.current?.setPress(true);
                }}
                onClick={() => {
                  if (!opt.disabled) commitSelect(idx, false);
                }}
              >
                {opt.icon && (
                  <span className="atr-bead-ico" aria-hidden="true">
                    {opt.icon}
                  </span>
                )}
                <span className="atr-bead-lab">
                  <span>{opt.label}</span>
                  {hasCount && <span className="atr-bead-count">{opt.count}</span>}
                </span>
              </button>
            );
          })}

          <svg className="atr-bead-svg" aria-hidden="true">
            <defs>
              <filter
                ref={filterRef}
                id={gooFilterId}
                filterUnits="userSpaceOnUse"
                x="-40"
                y="0"
                width="1600"
                height="56"
              >
                <feGaussianBlur in="SourceGraphic" stdDeviation="2.1" result="b" />
                <feColorMatrix
                  in="b"
                  mode="matrix"
                  values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8"
                />
              </filter>
            </defs>
            <path ref={railRef} className="atr-bead-rail" d="M0 0" />
            <g filter={`url(#${gooFilterId})`}>
              <path ref={bdsRef} className="atr-bead-drops" d="M0 0" />
            </g>
            <path ref={hvbRef} className="atr-bead-hover" d="M0 0" opacity="0.42" />
          </svg>
        </div>
      </div>
    );
  })
);

BeadTabs.displayName = 'BeadTabs';
