/**
 * How "Open WhatsApp" leaves the page. Pure planning (testable); the click handler executes the plan.
 *  - Owner has a verified chat link: open it (message is filled in via ?text=).
 *  - Username only: there is NO verified deep link to a username chat, so we only launch WhatsApp itself; the message
 *    is already on the clipboard and the visitor searches the username and pastes.
 * None of this has been exercised on real devices yet (see docs/DEVICE_TESTING.md).
 */
export type Platform = "ios" | "android" | "desktop";
export const WHATSAPP_SITE = "https://www.whatsapp.com/";
export const WHATSAPP_WEB = "https://web.whatsapp.com/";

export function detectPlatform(ua: string, maxTouchPoints = 0): Platform {
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1)) return "ios"; // iPadOS reports as Mac
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

export interface LaunchPlan { kind: "chat" | "app" | "web"; url: string; newTab: boolean }

export function planLaunch(platform: Platform, chatUrl: string | null): LaunchPlan {
  const newTab = platform === "desktop"; // keep the page open on desktop
  if (chatUrl) return { kind: "chat", url: chatUrl, newTab };
  if (platform === "ios") return { kind: "app", url: "whatsapp://", newTab: false };
  if (platform === "android") {
    // Chrome intent URL: opens the app if installed, otherwise Chrome itself goes to the fallback page.
    return { kind: "app", url: `intent://send/#Intent;scheme=whatsapp;package=com.whatsapp;S.browser_fallback_url=${encodeURIComponent(WHATSAPP_SITE)};end`, newTab: false };
  }
  return { kind: "web", url: WHATSAPP_WEB, newTab: true };
}
