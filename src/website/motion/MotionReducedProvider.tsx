import React, { createContext, useContext, useEffect, useState } from 'react';

interface MotionContextValue {
  reducedMotion: boolean;
  setReducedMotionOverride: (value: boolean | null) => void;
  toggleReducedMotion: () => void;
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
}

const MotionReducedContext = createContext<MotionContextValue>({
  reducedMotion: false,
  setReducedMotionOverride: () => {},
  toggleReducedMotion: () => {},
});

export const MotionReducedProvider: React.FC<{
  children: React.ReactNode;
  forcedReduced?: boolean;
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
}> = ({ children, forcedReduced, scrollContainerRef }) => {
  const [systemReduced, setSystemReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [override, setOverride] = useState<boolean | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setSystemReduced(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const reducedMotion = forcedReduced ?? override ?? systemReduced;

  return (
    <MotionReducedContext.Provider
      value={{
        reducedMotion,
        setReducedMotionOverride: setOverride,
        toggleReducedMotion: () =>
          setOverride((prev) => !(prev ?? systemReduced)),
        scrollContainerRef,
      }}
    >
      {children}
    </MotionReducedContext.Provider>
  );
};

export function useWebsiteMotion(): MotionContextValue {
  return useContext(MotionReducedContext);
}
