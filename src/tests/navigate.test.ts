import { describe, expect, it, vi } from "vitest";
import { openNewTab } from "@/lib/navigate";

describe("openNewTab", () => {
  it("opens a new tab, severs the opener and leaves the current page alone", () => {
    const tab = { opener: "something" as unknown };
    const win = { open: vi.fn(() => tab), location: { assign: vi.fn() } };
    openNewTab("https://web.whatsapp.com/", win);
    expect(win.open).toHaveBeenCalledWith("https://web.whatsapp.com/", "_blank");
    expect(tab.opener).toBeNull();
    expect(win.location.assign).not.toHaveBeenCalled();
  });
  it("never passes 'noopener' to window.open (it would always return null and navigate this tab too)", () => {
    const win = { open: vi.fn(() => ({ opener: null as unknown })), location: { assign: vi.fn() } };
    openNewTab("https://x.test/", win);
    expect(win.open.mock.calls[0]).toHaveLength(2);
  });
  it("only falls back to same-tab navigation when the popup is really blocked", () => {
    const win = { open: vi.fn(() => null), location: { assign: vi.fn() } };
    openNewTab("https://web.whatsapp.com/", win);
    expect(win.location.assign).toHaveBeenCalledWith("https://web.whatsapp.com/");
  });
});
