import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, set } from '../core/animate';
import type { AnimateOptions, KeyframeProps } from '../core/types';
import { animateEnter, animateExit, type TransitionPreset, type TransitionPresetName } from '../spa/presence';

export interface KineMotionProps extends React.HTMLAttributes<HTMLElement> {
  as?: keyof React.JSX.IntrinsicElements;
  initial?: KeyframeProps;
  animate?: KeyframeProps;
  transition?: AnimateOptions;
  children?: React.ReactNode;
}

/**
 * Declarative React motion wrapper that animates on mount and whenever `animate` props update.
 */
export const KineMotion: React.FC<KineMotionProps> = ({
  as = 'div',
  initial,
  animate: animateProps,
  transition,
  children,
  ...rest
}) => {
  const elRef = useRef<HTMLElement | null>(null);
  const mountedRef = useRef(false);

  useLayoutEffect(() => {
    if (!mountedRef.current && elRef.current && initial) {
      set(elRef.current, initial);
    }
    mountedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!elRef.current || !animateProps) return;
    const ctrl = animate(elRef.current, animateProps, transition);
    return () => ctrl.cancel();
  }, [animateProps, transition]);

  return React.createElement(as, { ...rest, ref: elRef }, children);
};

export interface KinePresenceProps {
  /** Whether the child content is mounted and visible */
  show: boolean;
  /** Transition preset name or custom enter/exit definition. Default: 'fade-up' */
  preset?: TransitionPresetName | TransitionPreset;
  /** Additional animation options */
  options?: AnimateOptions;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

/**
 * Keeps its children mounted while playing a Kine exit animation before unmounting.
 */
export const KinePresence: React.FC<KinePresenceProps> = ({
  show,
  preset = 'fade-up',
  options,
  className,
  style,
  children,
}) => {
  const [rendered, setRendered] = useState(show);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (show) {
      setRendered(true);
    }
  }, [show]);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    let cancelled = false;

    if (show && rendered) {
      animateEnter(el, { preset, ...options });
    } else if (!show && rendered) {
      animateExit(el, { preset, ...options }).then(() => {
        if (!cancelled) setRendered(false);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [show, rendered, preset, options]);

  if (!rendered) return null;

  return (
    <div ref={wrapperRef} className={className} style={style}>
      {children}
    </div>
  );
};
