/** The only places that leave the app (WhatsApp). Mockable in tests. */
export function openExternal(url: string) {
  window.location.assign(url);
}

type Win = { open: (url: string, target?: string) => { opener: unknown } | null; location: { assign: (url: string) => void } };

/**
 * Open in a new tab and keep this page. NOTE: do not pass "noopener" in the features string: it makes window.open()
 * return null even on success, which would look like a blocked popup and navigate this tab away as well.
 * Instead open normally and sever the opener afterwards.
 */
export function openNewTab(url: string, win: Win = window as unknown as Win) {
  const w = win.open(url, "_blank");
  if (w) w.opener = null;
  else win.location.assign(url); // genuinely blocked: fall back to same-tab navigation
}
