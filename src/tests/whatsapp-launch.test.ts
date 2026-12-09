import { describe, expect, it } from "vitest";
import { detectPlatform, planLaunch, WHATSAPP_SITE, WHATSAPP_WEB } from "@/lib/whatsapp-launch";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15";
const WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36";

describe("platform detection", () => {
  it("iPhone, Android, desktop, and iPadOS (which reports as a Mac with touch)", () => {
    expect(detectPlatform(IPHONE)).toBe("ios");
    expect(detectPlatform(ANDROID)).toBe("android");
    expect(detectPlatform(WIN)).toBe("desktop");
    expect(detectPlatform(MAC, 0)).toBe("desktop");
    expect(detectPlatform(MAC, 5)).toBe("ios");
  });
});

describe("launch plan", () => {
  const chat = "https://wa.me/furkan34?text=hi";
  it("owner chat link wins on every platform; only desktop uses a new tab", () => {
    expect(planLaunch("ios", chat)).toEqual({ kind: "chat", url: chat, newTab: false });
    expect(planLaunch("android", chat)).toEqual({ kind: "chat", url: chat, newTab: false });
    expect(planLaunch("desktop", chat)).toEqual({ kind: "chat", url: chat, newTab: true });
  });
  it("username only: iOS launches the app scheme, Android uses an intent with a website fallback, desktop opens WhatsApp Web", () => {
    expect(planLaunch("ios", null)).toEqual({ kind: "app", url: "whatsapp://", newTab: false });
    const a = planLaunch("android", null);
    expect(a.kind).toBe("app");
    expect(a.url.startsWith("intent://send/#Intent;scheme=whatsapp;package=com.whatsapp;")).toBe(true);
    expect(a.url).toContain(`S.browser_fallback_url=${encodeURIComponent(WHATSAPP_SITE)}`);
    expect(planLaunch("desktop", null)).toEqual({ kind: "web", url: WHATSAPP_WEB, newTab: true });
  });
  it("never targets a chat for a username-only owner (no invented username URL)", () => {
    for (const p of ["ios", "android", "desktop"] as const) expect(planLaunch(p, null).url).not.toMatch(/wa\.me|phone=/);
  });
});
