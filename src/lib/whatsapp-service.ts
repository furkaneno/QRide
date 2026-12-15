import { cleanMessage, normalizeUsername, validateUsername, validateWhatsappLink } from "./validation";

/**
 * ALL WhatsApp URL knowledge lives here.
 *
 *  1. A valid username ALWAYS wins:
 *       https://api.whatsapp.com/send/?text&username=<user>&type=username&app_absent=0
 *     This is the exact pattern that opens the owner's chat on real iPhone / Android devices. `text` is intentionally
 *     EMPTY (just like the reference link): the message is copied to the clipboard and the visitor pastes it.
 *     Only change usernameChatUrl() if WhatsApp changes this format.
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
 * "api" (default): https://api.whatsapp.com/send/?text&username=<user>&type=username&app_absent=0
 * "wame": https://wa.me/<user>, the short form WhatsApp's help page documents.
 * Only the default is used in production. The visitor page accepts `?wa=wame` in the address bar so a link style can be
 * tried on a real iPhone / Android without redeploying (see docs/DEVICE_TESTING.md).
 */
export type UsernameLinkStyle = "api" | "wame";

export function usernameChatUrl(username?: string | null, message?: string, style: UsernameLinkStyle = "api"): string | null {
  if (!username) return null;
  const u = validateUsername(username);
  if (!u.ok) return null;
  if (style === "wame") return `https://wa.me/${encodeURIComponent(u.value)}`;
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
