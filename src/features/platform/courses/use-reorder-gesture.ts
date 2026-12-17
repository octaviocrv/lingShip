"use client";

import { useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from "react";

type Target = { id: string; after: boolean };
type Pointer = { id: string; pointerId: number; x: number; y: number; active: boolean };

/** Arraste na linha inteira. Um clique curto continua acionando os botões da linha. */
export function useReorderGesture({
  listRef,
  attribute,
  disabled,
  onDrop,
}: {
  listRef: RefObject<HTMLOListElement | null>;
  attribute: "data-lesson-id" | "data-module-id";
  disabled: boolean;
  onDrop: (id: string, target: Target) => void;
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<Target | null>(null);
  const pointer = useRef<Pointer | null>(null);
  const target = useRef<Target | null>(null);
  const suppressClick = useRef(false);

  const clear = () => {
    pointer.current = null;
    target.current = null;
    setDraggingId(null);
    setDropTarget(null);
  };

  const bind = (id: string) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (disabled || event.button !== 0 || (event.target as Element).closest("[data-no-drag]")) return;
      pointer.current = { id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, active: false };
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const drag = pointer.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      if (!drag.active) {
        if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 8) return;
        drag.active = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        setDraggingId(drag.id);
      }
      event.preventDefault();
      const element = document.elementFromPoint(event.clientX, event.clientY);
      const row = element?.closest<HTMLElement>(`[${attribute}]`);
      const siblings = [...(listRef.current?.children ?? [])];
      const fromIndex = siblings.findIndex((item) => item.getAttribute(attribute) === drag.id);
      const overIndex = row ? siblings.indexOf(row) : -1;
      const next = row && fromIndex >= 0 && overIndex >= 0 && fromIndex !== overIndex
        ? { id: row.getAttribute(attribute) as string, after: fromIndex < overIndex }
        : null;
      target.current = next;
      setDropTarget((current) => current?.id === next?.id && current?.after === next?.after ? current : next);
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      const drag = pointer.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const destination = target.current;
      if (drag.active) {
        suppressClick.current = true;
        window.setTimeout(() => { suppressClick.current = false; }, 0);
      }
      clear();
      if (drag.active && destination) onDrop(drag.id, destination);
    },
    onPointerCancel: clear,
    onClickCapture: (event: MouseEvent<HTMLElement>) => {
      if (!suppressClick.current) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick.current = false;
    },
  });

  return { bind, draggingId, dropTarget };
}
