"use client";

import { useEffect } from "react";

/**
 * Shared modal keyboard and scroll-lock behavior: closes on Escape (unless
 * disabled during active network work) and locks document body scrolling.
 */
export function useModalBehavior(
  open: boolean,
  onClose: () => void,
  disableEscape = false
): void {
  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !disableEscape) {
        onClose();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, disableEscape]);
}
