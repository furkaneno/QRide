import type { ContactResolution } from "./whatsapp-service";

/**
 * How "Open WhatsApp" leaves the page. Pure planning (testable); the click handler executes the plan.
 *  - username: https://api.whatsapp.com/send/?text&username=…&type=username&app_absent=0 (message is on the clipboard). Always preferred.
 *  - chat:     only when there is no usable username: the owner's own wa.me link, message pre-filled via ?text=
 *  - home:     last resort when no chat URL exists at all: the WhatsApp home screen. Never a recipient-less send URL.
 * There is exactly ONE button on the visitor page; it uses this plan. (See docs/DEVICE_TESTING.md.)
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
