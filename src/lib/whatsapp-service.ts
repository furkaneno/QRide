import { cleanMessage, normalizeUsername, validateUsername, validateWhatsappLink } from "./validation";

/**
 * ALL WhatsApp URL knowledge lives here.
 *
 *  1. A valid username ALWAYS wins. Android / desktop: https://api.whatsapp.com/send/?text&username=<user>&type=username&app_absent=0
 *     (verified on real devices); iPhone: https://wa.me/<user> (see UsernameLinkStyle). `text` stays EMPTY: the message is
 *     copied to the clipboard and the visitor pastes it. Only change usernameChatUrl() if WhatsApp changes these formats.
 *  2. Only when there is no usable username (cannot happen for activated QRs, usernames are required) the owner's own
 *     validated https://wa.me/… link is used, with the message in ?text=.
 *  3. Otherwise no chat URL exists: the page copies the message and opens the WhatsApp home screen (see whatsapp-launch.ts).
 *
 * Why the username comes first: the owner's optional wa.me link used to take priority. A pasted `wa.me/<username>` link
 * is not a working WhatsApp chat link, so WhatsApp opened on the visitor's own home screen instead of the owner's chat.
 *
 * Never used: whatsapp://send?text=… without a recipient (on iOS it can open the visitor's own chat), and any
 * phone-number URL (the product never stores phone numbers).
 */
export type ContactResolution =
  | { kind: "owner-link" | "username-link"; url: string }
  | { kind: "none"; url: null };

/**
 * Put the message into the username link as well (`text=<encoded message>`)? OFF on purpose: the reference link that is
 * known to open the right chat has an empty `text`, and it is not verified that WhatsApp keeps username routing when a
 * text is present. The message is always on the clipboard anyway. Flip to true only after testing on real phones.
 */
export const INCLUDE_TEXT_IN_USERNAME_LINK = false;

/**
 * "api":    https://api.whatsapp.com/send/?text&username=<user>&type=username&app_absent=0
 *           Verified by the product owner on Android and on desktop (opens the exact username chat). On an iPhone the
 *           WhatsApp app opened but stayed on its home screen.
 * "wame":   https://wa.me/<user>, the username link format WhatsApp's own help page documents ("Your username creates a
 *           direct link (wa.me/YourUsername)"). This is the link the iPhone app itself produces and understands.
 * "scheme": whatsapp://send/?text&username=<user>&type=username&app_absent=0 (the same query as "api" through the app's own URL scheme)
 *
 * Defaults (defaultStyleFor): iPhone / iPad -> "wame", everything else -> "api".
 * The visitor page accepts `?wa=api|wame|scheme` in the address bar to try another style on a real phone without redeploying.
 */
export type UsernameLinkStyle = "api" | "wame" | "scheme";
export const defaultStyleFor = (platform: "ios" | "android" | "desktop"): UsernameLinkStyle => (platform === "ios" ? "wame" : "api");
export const parseStyle = (v: string | null | undefined): UsernameLinkStyle | null => (v === "api" || v === "wame" || v === "scheme" ? v : null);

export function usernameChatUrl(username?: string | null, message?: string, style: UsernameLinkStyle = "api"): string | null {
  if (!username) return null;
  const u = validateUsername(username);
  if (!u.ok) return null;
  if (style === "wame") return `https://wa.me/${encodeURIComponent(u.value)}`;
  if (style === "scheme") return `whatsapp://send/?text&username=${encodeURIComponent(u.value)}&type=username&app_absent=0`;
  const text = INCLUDE_TEXT_IN_USERNAME_LINK && message ? `text=${encodeURIComponent(cleanMessage(message))}` : "text";
  return `https://api.whatsapp.com/send/?${text}&username=${encodeURIComponent(u.value)}&type=username&app_absent=0`;
}

export function buildContactLink(opts: { username?: string | null; whatsappLink?: string | null; message: string; style?: UsernameLinkStyle }): ContactResolution {
  const message = cleanMessage(opts.message);
  const byName = usernameChatUrl(opts.username, message, opts.style);
  if (byName) return { kind: "username-link", url: byName };
  if (opts.whatsappLink) {
    const check = validateWhatsappLink(opts.whatsappLink);
    if (check.ok && check.value) {
      const url = new URL(check.value);
      url.searchParams.set("text", message);
      return { kind: "owner-link", url: url.toString() };
    }
  }
  return { kind: "none", url: null };
}

export const displayUsername = (u: string) => `@${normalizeUsername(u)}`;
