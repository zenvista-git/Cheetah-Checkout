import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/**
 * Renders arched or flat multi-layer stepped 3D extruded typography
 * in CheetahCheckout's #CFB37F / #A76F2E / #2B1600 palette with an
 * elastic magnetic ripple effect on hover and optional load/scroll/idle sweeps.
 */
export default function ArchedExtrudedText({
  text,
  arch = true,
  wrap = false,
  align = 'center',
  className = '',
  fontClass = 'font-arch',
  small = false,
  medium = false,
  introOnMount = false,
  sweepOnView = false,
  repeatCount = 1,
  idleRepeatMs = 0,
}) {
  const containerRef = useRef(null);
  const timersRef = useRef([]);
  const isHoveredRef = useRef(false);
  const isInViewRef = useRef(introOnMount);
  const isMountedRef = useRef(true);

  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [autoIdx, setAutoIdx] = useState(null);
  const chars = useMemo(() => Array.from(text), [text]);
  const lastIdx = Math.max(1, chars.length - 1);
  const nonSpaceCount = useMemo(() => chars.filter((ch) => ch !== ' ').length, [chars]);

  const wordGroups = useMemo(() => {
    const groups = [];
    let currentWord = [];
    let visibleOrder = 0;

    chars.forEach((ch, idx) => {
      if (ch === ' ') {
        if (currentWord.length > 0) {
          groups.push({ type: 'word', chars: currentWord, key: `w-${idx}` });
          currentWord = [];
        }
        groups.push({ type: 'space', key: `sp-${idx}` });
      } else {
        currentWord.push({ ch, idx, charOrder: visibleOrder });
        visibleOrder += 1;
      }
    });

    if (currentWord.length > 0) {
      groups.push({ type: 'word', chars: currentWord, key: `w-end` });
    }
    return groups;
  }, [chars]);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const isVisibleInWindow = useCallback(() => {
    if (typeof document !== 'undefined' && document.hidden) return false;
    if (!isInViewRef.current) return false;
    let el = containerRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return false;
    while (el && el !== document.body) {
      if (parseFloat(window.getComputedStyle(el).opacity) < 0.5) return false;
      el = el.parentElement;
    }
    return true;
  }, []);

  const runSweepPasses = useCallback(
    (initialDelayMs, totalPasses, onDone) => {
      const schedulePass = (delayMs, passNum) => {
        const startId = window.setTimeout(() => {
          if (!isMountedRef.current || isHoveredRef.current) return;
          let idx = 0;

          const advance = () => {
            if (!isMountedRef.current || isHoveredRef.current) {
              setAutoIdx(null);
              return;
            }
            while (idx < chars.length && chars[idx] === ' ') {
              idx += 1;
            }
            if (idx >= chars.length) {
              setAutoIdx(null);
              if (passNum < totalPasses) {
                schedulePass(180, passNum + 1);
              } else if (onDone) {
                onDone();
              }
              return;
            }
            setAutoIdx(idx);
            idx += 1;
            const stepId = window.setTimeout(advance, 40);
            timersRef.current.push(stepId);
          };

          advance();
        }, delayMs);
        timersRef.current.push(startId);
      };

      schedulePass(initialDelayMs, 1);
    },
    [chars]
  );

  const scheduleIdleLoop = useCallback(() => {
    if (idleRepeatMs <= 0) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const loopId = window.setTimeout(() => {
      if (!isMountedRef.current) return;
      if (!isHoveredRef.current && isVisibleInWindow()) {
        runSweepPasses(0, 1, scheduleIdleLoop);
      } else {
        scheduleIdleLoop();
      }
    }, idleRepeatMs);
    timersRef.current.push(loopId);
  }, [idleRepeatMs, isVisibleInWindow, runSweepPasses]);

  useEffect(() => {
    isMountedRef.current = true;
    const node = containerRef.current;

    const observer = node
      ? new IntersectionObserver(
          (entries) => {
            const visible = entries.some((entry) => entry.isIntersecting);
            isInViewRef.current = visible;
          },
          { threshold: 0.25 }
        )
      : null;

    if (observer && node) {
      observer.observe(node);
    }

    if (
      (!introOnMount && !sweepOnView && idleRepeatMs <= 0) ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return () => {
        isMountedRef.current = false;
        observer?.disconnect();
        clearAllTimers();
      };
    }

    if (introOnMount) {
      const settleDelayMs = Math.max(0, nonSpaceCount - 1) * 24 + 280;
      runSweepPasses(settleDelayMs, Math.max(1, repeatCount), scheduleIdleLoop);
    } else if (sweepOnView && node) {
      let playedInitial = false;
      const viewObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting) && !playedInitial) {
            playedInitial = true;
            runSweepPasses(180, Math.max(1, repeatCount), scheduleIdleLoop);
            viewObserver.disconnect();
          }
        },
        { threshold: 0.35 }
      );
      viewObserver.observe(node);

      return () => {
        isMountedRef.current = false;
        observer?.disconnect();
        viewObserver.disconnect();
        clearAllTimers();
      };
    } else if (idleRepeatMs > 0) {
      scheduleIdleLoop();
    }

    return () => {
      isMountedRef.current = false;
      observer?.disconnect();
      clearAllTimers();
    };
  }, [
    introOnMount,
    sweepOnView,
    repeatCount,
    idleRepeatMs,
    nonSpaceCount,
    runSweepPasses,
    scheduleIdleLoop,
    clearAllTimers,
  ]);

  const activeIdx = hoveredIdx !== null ? hoveredIdx : autoIdx;
  const strokeClass = small
    ? 'extrude-layer-sm'
    : medium
      ? 'extrude-layer-md'
      : 'extrude-layer';
  const stepOffset = small
    ? [1.5, 3, 4.5]
    : medium
      ? [2.4, 4.8, 7.2]
      : [3.5, 7, 10.5];

  const renderChar = ({ ch, idx, charOrder }) => {
    const t = (idx / lastIdx) * 2 - 1;
    const baseRotate = arch ? t * 13.5 : 0;
    const baseDrop = arch ? t * t * 26 : 0;

    let hoverLift = 0;
    let hoverScale = 1;
    let frontLift = 0;

    if (activeIdx !== null) {
      const dist = Math.abs(idx - activeIdx);
      if (dist === 0) {
        hoverLift = small ? -6 : medium ? -9 : -12;
        hoverScale = small ? 1.1 : 1.14;
        frontLift = small ? -3 : -6;
      } else if (dist === 1) {
        hoverLift = small ? -3 : medium ? -5 : -7;
        hoverScale = 1.07;
        frontLift = small ? -1.5 : -3;
      } else if (dist === 2) {
        hoverLift = -2;
        hoverScale = 1.03;
        frontLift = -1;
      }
    }

    const isHot = activeIdx === idx;
    const isScript = fontClass === 'font-script';

    return (
      <span
        key={`${ch}-${idx}`}
        onMouseEnter={() => {
          isHoveredRef.current = true;
          clearAllTimers();
          setAutoIdx(null);
          setHoveredIdx(idx);
        }}
        className={`${fontClass} relative inline-block cursor-pointer ${
          isScript ? 'font-normal tracking-[-0.015em]' : 'font-black tracking-[-0.03em]'
        }`}
        style={{
          transform: `translateY(${((baseDrop + hoverLift) / 16).toFixed(3)}rem) rotate(${baseRotate.toFixed(2)}deg) scale(${hoverScale}) scaleX(${isScript ? 1 : 0.88})`,
          transition: 'transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)',
          zIndex: isHot ? 20 : 1,
        }}
      >
        <span
          className={`relative inline-block ${introOnMount ? 'char-bubble-in' : ''}`}
          style={introOnMount ? { animationDelay: `${charOrder * 24}ms` } : undefined}
        >
          {isHot && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-2 rounded-full blur-md transition-opacity duration-200"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,231,181,0.55) 0%, rgba(207,179,127,0.18) 55%, transparent 75%)',
              }}
            />
          )}

          <span
            aria-hidden="true"
            className={`${strokeClass} pointer-events-none absolute inset-0 text-[#2B1600]`}
            style={{ transform: `translate(-0.09375rem, ${(stepOffset[2] / 16).toFixed(3)}rem)` }}
          >
            {ch}
          </span>

          <span
            aria-hidden="true"
            className={`${strokeClass} pointer-events-none absolute inset-0 text-[#7A4B18]`}
            style={{ transform: `translate(-0.0625rem, ${(stepOffset[1] / 16).toFixed(3)}rem)` }}
          >
            {ch}
          </span>

          <span
            aria-hidden="true"
            className={`${strokeClass} pointer-events-none absolute inset-0 text-[#A76F2E]`}
            style={{ transform: `translate(-0.03125rem, ${(stepOffset[0] / 16).toFixed(3)}rem)` }}
          >
            {ch}
          </span>

          <span
            className={`${strokeClass} relative block transition-all duration-200`}
            style={{
              color: isHot ? '#FFE7B5' : '#DFC289',
              transform: `translateY(${(frontLift / 16).toFixed(3)}rem)`,
            }}
          >
            {ch}
          </span>
        </span>
      </span>
    );
  };

  return (
    <span
      ref={containerRef}
      className={`${
        wrap
          ? `inline-flex flex-wrap items-baseline gap-x-[0.22em] gap-y-2 ${
              align === 'left' ? 'justify-start' : 'justify-center'
            }`
          : 'inline-flex flex-nowrap whitespace-nowrap items-center justify-center'
      } select-none ${className}`}
      onMouseLeave={() => {
        isHoveredRef.current = false;
        setHoveredIdx(null);
        if (idleRepeatMs > 0) {
          clearAllTimers();
          scheduleIdleLoop();
        }
      }}
    >
      {wrap
        ? wordGroups
            .filter((group) => group.type === 'word')
            .map((group) => (
              <span key={group.key} className="inline-flex flex-nowrap whitespace-nowrap items-center">
                {group.chars.map(renderChar)}
              </span>
            ))
        : wordGroups.map((group) =>
            group.type === 'space' ? (
              <span key={group.key} className="inline-block w-[0.26em]" aria-hidden="true" />
            ) : (
              group.chars.map(renderChar)
            )
          )}
    </span>
  );
}
