import { describe, expect, it } from "vitest";
import { detectPlatform, homePlan, planLaunch, WHATSAPP_SITE } from "@/lib/whatsapp-launch";
import { buildContactLink } from "@/lib/whatsapp-service";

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
  const owner = buildContactLink({ username: "", whatsappLink: "https://wa.me/message/ABC123", message: "hi" });
  const both = buildContactLink({ username: "furkan34", whatsappLink: "https://wa.me/furkan34", message: "hi" });
  const byName = buildContactLink({ username: "furkan34", message: "hi" });
  const none = buildContactLink({ message: "hi" });

  it("owner link is only used when there is no username -> that chat on every platform; only desktop uses a new tab", () => {
    expect(planLaunch("ios", owner)).toEqual({ kind: "chat", url: owner.url, newTab: false });
    expect(planLaunch("android", owner)).toEqual({ kind: "chat", url: owner.url, newTab: false });
    expect(planLaunch("desktop", owner)).toEqual({ kind: "chat", url: owner.url, newTab: true });
  });
  it("username AND owner link on file -> the username chat URL (never the wa.me link)", () => {
    for (const p of ["ios", "android", "desktop"] as const) expect(planLaunch(p, both).url).toBe("https://api.whatsapp.com/send/?text&username=furkan34&type=username&app_absent=0");
  });
  it("username only -> the username chat URL (https, so iOS/Android universal links can hand it to the app)", () => {
    for (const p of ["ios", "android", "desktop"] as const) {
      const plan = planLaunch(p, byName);
      expect(plan.kind).toBe("username");
      expect(plan.url).toBe("https://api.whatsapp.com/send/?text&username=furkan34&type=username&app_absent=0");
      expect(plan.newTab).toBe(p === "desktop");
    }
  });
  it("no username -> the WhatsApp HOME screen: iOS/desktop whatsapp://, Android an intent with a whatsapp.com fallback", () => {
    expect(planLaunch("ios", none)).toEqual({ kind: "home", url: "whatsapp://", newTab: false });
    expect(planLaunch("desktop", none)).toEqual({ kind: "home", url: "whatsapp://", newTab: false });
    const a = planLaunch("android", none);
    expect(a.kind).toBe("home");
    expect(a.url.startsWith("intent://send/#Intent;scheme=whatsapp;package=com.whatsapp;")).toBe(true);
    expect(a.url).toContain(`S.browser_fallback_url=${encodeURIComponent(WHATSAPP_SITE)}`);
    expect(homePlan("ios").url).toBe("whatsapp://");
  });
  it("NO plan ever uses a recipient-less send URL (it can open the visitor's own chat) or WhatsApp Web", () => {
    for (const p of ["ios", "android", "desktop"] as const) for (const c of [owner, byName, none]) {
      const u = planLaunch(p, c).url;
      expect(u).not.toMatch(/^whatsapp:\/\/send/);
      expect(u).not.toMatch(/web\.whatsapp\.com/);
      expect(u).not.toMatch(/phone=/);
    }
  });
});
