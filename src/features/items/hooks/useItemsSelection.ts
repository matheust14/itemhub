import React, { useRef, useState } from "react";

export function useItemsSelection(isMobile: boolean) {
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [expandedQuickActionsItemId, setExpandedQuickActionsItemId] = useState("");
  const longPressTimer = useRef<number | null>(null);
  const longPressActivatedItemId = useRef<string | null>(null);
  const touchStartPosition = useRef<{ x: number; y: number } | null>(null);

  const toggleItemSelection = (itemId: string) => {
    setIsSelectionMode(true);
    setSelectedItemIds((current) =>
      current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId]
    );
  };

  const clearLongPress = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const beginCardLongPress = (event: React.TouchEvent<HTMLDivElement>, itemId: string) => {
    clearLongPress();
    const target = event.target as HTMLElement;
    if (target.closest("a, button, input, textarea, select")) return;
    const touch = event.touches[0];
    touchStartPosition.current = { x: touch.clientX, y: touch.clientY };
    longPressTimer.current = window.setTimeout(() => {
      longPressActivatedItemId.current = itemId;
      toggleItemSelection(itemId);
    }, 550);
  };

  const moveCardTouch = (event: React.TouchEvent<HTMLDivElement>, itemId: string) => {
    const start = touchStartPosition.current;
    const touch = event.touches[0];
    if (!start) return;
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) > 10 || Math.abs(deltaY) > 10) {
      clearLongPress();
    }
    if (isMobile && Math.abs(deltaX) > 70 && Math.abs(deltaY) < 50) {
      setExpandedQuickActionsItemId(deltaX < 0 ? itemId : "");
      touchStartPosition.current = null;
    }
  };

  const endCardTouch = (itemId: string) => {
    clearLongPress();
    touchStartPosition.current = null;
    window.setTimeout(() => {
      if (longPressActivatedItemId.current === itemId) longPressActivatedItemId.current = null;
    }, 700);
  };

  const cancelCardTouch = () => {
    clearLongPress();
    touchStartPosition.current = null;
  };

  const handleCardClickCapture = (event: React.MouseEvent<HTMLDivElement>, itemId: string) => {
    if (longPressActivatedItemId.current === itemId) {
      event.preventDefault();
      event.stopPropagation();
      longPressActivatedItemId.current = null;
      return;
    }
    const target = event.target as HTMLElement;
    if (isSelectionMode && !target.closest("button, input, textarea, select")) {
      event.preventDefault();
      event.stopPropagation();
      toggleItemSelection(itemId);
    }
  };

  return {
    isSelectionMode,
    setIsSelectionMode,
    selectedItemIds,
    setSelectedItemIds,
    expandedQuickActionsItemId,
    setExpandedQuickActionsItemId,
    toggleItemSelection,
    beginCardLongPress,
    moveCardTouch,
    endCardTouch,
    cancelCardTouch,
    handleCardClickCapture,
  };
}
