import { animate, useMotionValue, useTransform } from 'motion/react';
import { PointerEvent, useEffect, useRef, useState } from 'react';

interface UseSheetDragOptions {
  open: boolean;
  onClose: () => void;
  dismissThreshold?: number;
  velocityThreshold?: number;
}

export function useSheetDrag({
  open,
  onClose,
  dismissThreshold = 80,
  velocityThreshold = 380,
}: UseSheetDragOptions) {
  const dragY = useMotionValue(0);
  const backdropOpacity = useTransform(dragY, [0, 280], [1, 0]);
  const [isDragging, setIsDragging] = useState(false);

  const startYRef = useRef(0);
  const startTimeRef = useRef(0);
  const pointerIdRef = useRef<number | null>(null);
  const closingRef = useRef(false);

  useEffect(() => {
    if (open) {
      closingRef.current = false;
      dragY.set(0);
      setIsDragging(false);
    }
  }, [open, dragY]);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    // Only primary mouse button or touch/pen
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Never hijack clicks on interactive controls inside the header
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea')) return;
    if (closingRef.current) return;

    pointerIdRef.current = e.pointerId;
    startYRef.current = e.clientY;
    startTimeRef.current = performance.now();
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic events
    }
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (pointerIdRef.current !== e.pointerId || closingRef.current) return;
    const delta = e.clientY - startYRef.current;
    // 1:1 tracking downward, gentle rubber-band upward
    dragY.set(delta >= 0 ? delta : delta * 0.16);
  };

  const finishDrag = (e: PointerEvent<HTMLElement>) => {
    if (pointerIdRef.current !== e.pointerId || closingRef.current) return;
    pointerIdRef.current = null;
    setIsDragging(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    const delta = e.clientY - startYRef.current;
    const elapsed = Math.max(16, performance.now() - startTimeRef.current);
    const velocity = (delta / elapsed) * 1000;

    if (delta > dismissThreshold || (delta > 28 && velocity > velocityThreshold)) {
      closingRef.current = true;
      animate(dragY, 540, {
        duration: 0.18,
        ease: [0.32, 0.72, 0, 1],
      }).then(() => {
        onClose();
      });
    } else {
      animate(dragY, 0, {
        type: 'spring',
        stiffness: 420,
        damping: 34,
      });
    }
  };

  return {
    dragY,
    backdropOpacity,
    isDragging,
    handleProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
    },
  };
}
