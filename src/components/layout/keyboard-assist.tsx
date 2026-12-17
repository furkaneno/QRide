"use client";
import { useEffect } from "react";

/** Elements that open the on-screen keyboard. */
export const isTextEntry = (el: EventTarget | null): el is HTMLElement => {
  if (!(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  if (el instanceof HTMLInputElement) return !["checkbox", "radio", "button", "submit", "reset", "range", "file", "image", "color"].includes(el.type);
  return !!el.isContentEditable;
};

/** Keyboard height in px from the visual viewport (0 when closed). Small differences are browser toolbars, not a keyboard. */
export function keyboardHeight(layoutHeight: number, vv: { height: number; offsetTop: number } | null | undefined): number {
  if (!vv) return 0;
  const h = Math.round(layoutHeight - vv.height - vv.offsetTop);
  return h > 120 ? h : 0;
}

/**
 * Phone keyboards (iOS Safari above all) cover the lower part of the page and the autofill / accessory bar covers even more,
 * so labels, checkboxes and buttons ended up hidden or squashed behind them. This keeps two things true:
 *  1. `--kb` (CSS variable, see globals.css) always holds the keyboard height, so the page has that much extra room and
 *     everything can be scrolled above the keyboard;
 *  2. a field that gets focus is scrolled to the middle of the visible area, never left under the keyboard.
 */
export function KeyboardAssist() {
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    const update = () => root.style.setProperty("--kb", `${keyboardHeight(window.innerHeight, vv)}px`);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reveal = (el: HTMLElement) => {
      const view = window.visualViewport;
      const rect = el.getBoundingClientRect();
      const top = view?.offsetTop ?? 0, height = view?.height ?? window.innerHeight;
      const margin = 24;
      if (rect.top < top + margin || rect.bottom > top + height - margin) el.scrollIntoView({ block: "center", behavior: "smooth", inline: "nearest" });
    };
    const onFocusIn = (e: FocusEvent) => {
      if (!isTextEntry(e.target)) return;
      const el = e.target;
      update();
      clearTimeout(timer);
      timer = setTimeout(() => { update(); reveal(el); }, 320); // the keyboard animates in; measure after it is up
    };
    const onFocusOut = () => { clearTimeout(timer); timer = setTimeout(update, 120); };
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      clearTimeout(timer);
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      root.style.removeProperty("--kb");
    };
  }, []);
  return null;
}
