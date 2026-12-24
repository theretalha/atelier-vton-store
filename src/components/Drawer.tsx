"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** CSS width, capped at the viewport. */
  width?: string;
  children: React.ReactNode;
  testId?: string;
}

/** Slide-over on native <dialog>: focus trap, Esc, inert page and focus return come from the browser. */
export function Drawer({ open, onClose, title, width = "28rem", children, testId }: DrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const titleId = `${testId}-title`;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  // Click-outside for browsers without `closedby` (Safari). Measures the pointer rather than the
  // target, and needs press and release outside, so dragging a slider out never dismisses.
  const outside = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  return (
    <dialog
      ref={ref}
      className="drawer"
      style={{ "--drawer-width": width } as React.CSSProperties}
      aria-labelledby={titleId}
      data-testid={testId}
      onClose={onClose}
      onPointerDown={(e) => {
        pressedOutside.current = outside(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutside.current && outside(e)) ref.current?.close();
      }}
    >
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-line pr-2 pl-5">
        <h1 id={titleId} className="font-display text-2xl">
          {title}
        </h1>
        <button type="button" onClick={onClose} aria-label={`Close ${title}`} className="grid size-11 place-items-center">
          <X size={22} strokeWidth={1.6} aria-hidden />
        </button>
      </div>
      {children}
    </dialog>
  );
}
