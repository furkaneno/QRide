import { cleanMessage, normalizeUsername, validateUsername, validateWhatsappLink } from "./validation";

/**
 * ALL WhatsApp URL knowledge lives here.
 *
 *  1. The owner pasted their own WhatsApp-generated link (validated: https://wa.me/…, never phone based): use it and
 *     put the message in ?text=.
 *  2. Otherwise, with only a username: https://api.whatsapp.com/send/?text&username=<user>&type=username&app_absent=0.
 *     `text` is intentionally EMPTY (the message is on the clipboard and the visitor pastes it).
 *     UNVERIFIED: this is the format supplied by the product owner; it has not been tested on real iPhone/Android
 *     devices and is not in WhatsApp's public documentation. If WhatsApp changes it, change usernameChatUrl() only.
 *  3. Otherwise no chat URL exists: the page copies the message and opens the WhatsApp home screen (see whatsapp-launch.ts).
 *
 * Never used: whatsapp://send?text=… without a recipient (on iOS it can open the visitor's own chat), and any
 * phone-number URL (the product never stores phone numbers).
 */
export type ContactResolution =
  | { kind: "owner-link" | "username-link"; url: string }
  | { kind: "none"; url: null };

export function usernameChatUrl(username?: string | null): string | null {
  if (!username) return null;
  const u = validateUsername(username);
  if (!u.ok) return null;
  return `https://api.whatsapp.com/send/?text&username=${encodeURIComponent(u.value)}&type=username&app_absent=0`;
}

export function buildContactLink(opts: { username?: string | null; whatsappLink?: string | null; message: string }): ContactResolution {
  const message = cleanMessage(opts.message);
  if (opts.whatsappLink) {
    const check = validateWhatsappLink(opts.whatsappLink);
    if (check.ok && check.value) {
      const url = new URL(check.value);
      url.searchParams.set("text", message);
      return { kind: "owner-link", url: url.toString() };
    }
  }
  const byName = usernameChatUrl(opts.username);
  if (byName) return { kind: "username-link", url: byName };
  return { kind: "none", url: null };
}

export const displayUsername = (u: string) => `@${normalizeUsername(u)}`;
