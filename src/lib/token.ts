// Cryptographically secure tokens. Alphabet has exactly 32 symbols (no I, O, 0, 1) so
// mapping a random byte with `% 32` introduces no modulo bias.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function randomString(length: number): string {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % 32];
  return out;
}

/** Public QR token: 12 chars ≈ 60 bits, safe for URLs. */
export const generateQrToken = () => randomString(12);

/** Activation / transfer code: 16 chars ≈ 80 bits, shown in four groups of four: XXXX XXXX XXXX XXXX. */
export const formatCode = (raw: string) => normalizeCode(raw).slice(0, 16).replace(/(.{4})(?=.)/g, "$1 ");
export const generateActivationCode = () => formatCode(randomString(16));

/** Accepts spaces, dashes or any separators and lower case. */
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

export const isValidCodeShape = (code: string) => new RegExp(`^[${ALPHABET}]{16}$`).test(normalizeCode(code));

export const isValidTokenShape = (t: string) => new RegExp(`^[${ALPHABET}]{12}$`).test(t);

/** SHA-256 hex of the normalized code. The hash is the Firestore document id of the code record. */
export async function hashCode(code: string): Promise<string> {
  const data = new TextEncoder().encode(`qride:v1:${normalizeCode(code)}`);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Accepts the 12-character QR ID printed under the QR (spaces/dashes/lower case fine) or a pasted QR/activation link,
 * and returns the token, or null if it is not a valid token.
 */
export function parseQrId(input: string): string | null {
  const text = input.trim();
  let candidate = text;
  try {
    const url = new URL(text);
    candidate = url.pathname.split("/").filter(Boolean).pop() ?? "";
  } catch { /* not a URL: treat as a typed id */ }
  const t = normalizeCode(candidate);
  return isValidTokenShape(t) ? t : null;
}
