import { SITE } from "@/config/site";
import { cleanMessage, normalizeUsername, validateUsername, validateWhatsappLink } from "./validation";

/**
 * ALL WhatsApp URL knowledge lives here.
 *
 * Verified: https://wa.me/<phone>?text=… is officially documented, but it needs a phone number, which this
 * product never stores. WhatsApp usernames launched in 2026; several third-party sources describe
 * https://wa.me/<username>, but I could not find it in WhatsApp's own click-to-chat page, and one developer
 * report found it not resolving. So:
 *   1. Preferred: the owner's own WhatsApp-generated link (validated, never phone based) + ?text=
 *   2. Optional, OFF by default: https://wa.me/<username>?text= (NEXT_PUBLIC_ENABLE_EXPERIMENTAL_USERNAME_LINK=true)
 *   3. Otherwise: no URL. The UI shows the username to copy and search in WhatsApp.
 */
export type ContactResolution =
  | { kind: "owner-link" | "username-link"; url: string }
  | { kind: "none"; url: null };

export function buildContactLink(opts: {
  username?: string | null;
  whatsappLink?: string | null;
  message: string;
  experimentalUsernameLink?: boolean;
}): ContactResolution {
  const message = cleanMessage(opts.message);
  if (opts.whatsappLink) {
    const check = validateWhatsappLink(opts.whatsappLink);
    if (check.ok && check.value) {
      const url = new URL(check.value);
      url.searchParams.set("text", message);
      return { kind: "owner-link", url: url.toString() };
    }
  }
  const allowExperimental = opts.experimentalUsernameLink ?? SITE.experimentalUsernameLink;
  if (allowExperimental && opts.username) {
    const u = validateUsername(opts.username);
    if (u.ok) return { kind: "username-link", url: `https://wa.me/${encodeURIComponent(u.value)}?text=${encodeURIComponent(message)}` };
  }
  return { kind: "none", url: null };
}

export const displayUsername = (u: string) => `@${normalizeUsername(u)}`;
