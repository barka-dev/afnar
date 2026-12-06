"use client";

import { useEffect } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keyboard focus for a modal panel (menu, cart, size guide, lightbox), per WCAG 2.4.3:
 * on open, focus moves into the panel (give it tabIndex={-1}); Tab and Shift+Tab stay inside it;
 * on close, focus returns to the element that opened it.
 */
export function useDialogFocus(open: boolean, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const panel = ref.current;
    if (!open || !panel) return;
    const opener = document.activeElement as HTMLElement | null;
    // The panel's `visibility` may still be transitioning to visible, and a hidden element can't take focus:
    // retry for a moment until it does.
    let tries = 0;
    let timer = 0;
    const focusIn = () => {
      panel.focus({ preventScroll: true });
      if (!panel.contains(document.activeElement) && ++tries < 20) timer = window.setTimeout(focusIn, 25);
    };
    const raf = requestAnimationFrame(focusIn);

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (items.length === 0) return e.preventDefault();
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !panel.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [open, ref]);
}
