import type { TouchEventHandler } from "react";
import { useCallback, useRef } from "react";

export function usePullToRefresh(onRefresh: () => void): {
  onTouchStart: TouchEventHandler<HTMLElement>;
  onTouchEnd: TouchEventHandler<HTMLElement>;
  onTouchCancel: TouchEventHandler<HTMLElement>;
} {
  const startY = useRef<number | null>(null);

  const onTouchStart = useCallback<TouchEventHandler<HTMLElement>>((event) => {
    const scrollContainer = event.currentTarget.closest("main");
    startY.current =
      scrollContainer && scrollContainer.scrollTop <= 0 ? (event.touches[0]?.clientY ?? null) : null;
  }, []);

  const onTouchEnd = useCallback<TouchEventHandler<HTMLElement>>(
    (event) => {
      if (startY.current === null) return;
      const endY = event.changedTouches[0]?.clientY;
      const distance = endY === undefined ? 0 : endY - startY.current;
      startY.current = null;
      if (distance >= 80) onRefresh();
    },
    [onRefresh]
  );

  const onTouchCancel = useCallback<TouchEventHandler<HTMLElement>>(() => {
    startY.current = null;
  }, []);

  return { onTouchStart, onTouchEnd, onTouchCancel };
}
