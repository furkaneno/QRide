import { z } from "zod";
import { MAX_CUSTOM_MESSAGE } from "@/config/site";

/** Trim, drop whitespace, remove leading @, lowercase. */
export function normalizeUsername(input: string): string {
  return input.replace(/\s+/g, "").replace(/^@+/, "").toLowerCase();
}

const BLOCKED_ENDINGS = [".com", ".net", ".org", ".io", ".co", ".app", ".me"];

/**
 * Username rules as publicly described for WhatsApp usernames (3–35 chars, starts with a letter,
 * letters/digits/underscore/period, no consecutive periods, at least one letter, no www. prefix or
 * domain-like ending). These rules are third-party summaries: re-check WhatsApp's Help Center
 * and update this one function if they change.
 */
export function validateUsername(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const v = normalizeUsername(raw);
  if (v.length < 3 || v.length > 35) return { ok: false, error: "Username must be 3–35 characters." };
  if (!/^[a-z]/.test(v)) return { ok: false, error: "Username must start with a letter." };
  if (!/^[a-z0-9_.]+$/.test(v)) return { ok: false, error: "Use only letters, numbers, underscores and periods." };
  if (v.includes("..")) return { ok: false, error: "Username cannot contain two periods in a row." };
  if (v.startsWith("www.") || BLOCKED_ENDINGS.some((e) => v.endsWith(e))) return { ok: false, error: "Username cannot look like a web address." };
  return { ok: true, value: v };
}

/**
 * Owner supplied WhatsApp communication link. Only https://wa.me/<something> is accepted (the one host verified as a
 * WhatsApp chat-link domain). It must NOT embed a phone number: a path with no letters and 6+ digits (with or without
 * "+", dashes or spaces) or any ?phone= parameter is rejected, because the product never stores or shows phone numbers.
 */
export function validateWhatsappLink(raw: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const text = raw.trim();
  if (!text) return { ok: true, value: null };
  if (text.length > 300) return { ok: false, error: "Link is too long." };
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { ok: false, error: "Enter a full link starting with https://" };
  }
  if (url.protocol !== "https:" || url.hostname !== "wa.me" || url.port !== "") return { ok: false, error: "Only https://wa.me/… links are accepted." };
  let path = url.pathname;
  try { path = decodeURIComponent(path); } catch { return { ok: false, error: "This link is not valid." }; }
  if (path.replace(/\//g, "").length === 0) return { ok: false, error: "This link does not point to a chat." };
  if (url.searchParams.has("phone") || (!/[a-z]/i.test(path) && path.replace(/\D/g, "").length >= 6)) {
    return { ok: false, error: "This link contains a phone number. Use a username-based link so your number stays private." };
  }
  return { ok: true, value: url.origin + url.pathname + url.search };
}

export function cleanMessage(input: string): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/[ \t]+/g, " ").trim().slice(0, MAX_CUSTOM_MESSAGE);
}

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
});

export const registerSchema = loginSchema.extend({
  displayName: z.string().trim().min(1, "Enter your name.").max(60),
});

export const profileSchema = z.object({
  username: z.string().refine((v) => validateUsername(v).ok, { message: "Invalid WhatsApp username." }),
  link: z.string().refine((v) => validateWhatsappLink(v).ok, { message: "Invalid WhatsApp link." }).optional().or(z.literal("")),
  displayName: z.string().trim().max(60).optional().or(z.literal("")),
  vehicleNickname: z.string().trim().max(60).optional().or(z.literal("")),
  description: z.string().trim().max(160).optional().or(z.literal("")),
});
export type ProfileInput = z.infer<typeof profileSchema>;
