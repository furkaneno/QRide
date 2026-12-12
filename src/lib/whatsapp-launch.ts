import type { ContactResolution } from "./whatsapp-service";

/**
 * How "Open WhatsApp" leaves the page. Pure planning (testable); the click handler executes the plan.
 *  - chat:     the owner's own wa.me link, message pre-filled via ?text=
 *  - username: https://api.whatsapp.com/send/?text&username=…&type=username (message is only on the clipboard)
 *  - home:     last resort / "didn't open?" button: the WhatsApp home screen. Never a recipient-less send URL.
 * None of this has been exercised on real devices yet (see docs/DEVICE_TESTING.md).
 */
export type Platform = "ios" | "android" | "desktop";
export const WHATSAPP_SITE = "https://www.whatsapp.com/";

export function detectPlatform(ua: string, maxTouchPoints = 0): Platform {
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1)) return "ios"; // iPadOS reports as Mac
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

export interface LaunchPlan { kind: "chat" | "username" | "home"; url: string; newTab: boolean }

/** The WhatsApp home screen. */
export function homePlan(platform: Platform): LaunchPlan {
  if (platform === "android") {
    // Chrome intent URL: opens the app if installed, otherwise Chrome itself goes to the fallback page.
    return { kind: "home", url: `intent://send/#Intent;scheme=whatsapp;package=com.whatsapp;S.browser_fallback_url=${encodeURIComponent(WHATSAPP_SITE)};end`, newTab: false };
  }
  return { kind: "home", url: "whatsapp://", newTab: false }; // iOS, and the desktop app if installed
}

export function planLaunch(platform: Platform, contact: ContactResolution): LaunchPlan {
  const newTab = platform === "desktop"; // keep the visitor page open on desktop
  if (contact.kind === "owner-link") return { kind: "chat", url: contact.url, newTab };
  if (contact.kind === "username-link") return { kind: "username", url: contact.url, newTab };
  return homePlan(platform);
}
