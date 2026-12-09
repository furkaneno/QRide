import { describe, expect, it } from "vitest";
import { parseQrId, formatCode, generateActivationCode, generateQrToken, hashCode, isValidCodeShape, isValidTokenShape, normalizeCode } from "@/lib/token";
import { cleanMessage, normalizeUsername, validateUsername, validateWhatsappLink } from "@/lib/validation";
import { buildContactLink } from "@/lib/whatsapp-service";

describe("tokens", () => {
  it("generates unique, well-formed QR tokens", () => {
    const set = new Set(Array.from({ length: 2000 }, generateQrToken));
    expect(set.size).toBe(2000);
    for (const t of set) expect(isValidTokenShape(t)).toBe(true);
  });
  it("generates activation codes that normalize and hash deterministically", async () => {
    const code = generateActivationCode();
    expect(code).toMatch(/^[A-Z0-9]{4}( [A-Z0-9]{4}){3}$/);
    expect(isValidCodeShape(code)).toBe(true);
    expect(await hashCode(code)).toBe(await hashCode(code.toLowerCase().replace(/ /g, "-")));
    expect(await hashCode(code)).toBe(await hashCode(code.replace(/ /g, "")));
    expect(normalizeCode("ab-cd")).toBe("ABCD");
    expect(await hashCode(code)).toHaveLength(64);
  });
});

describe("username", () => {
  it("normalizes", () => expect(normalizeUsername("  @Furkan 34 ")).toBe("furkan34"));
  it("accepts valid", () => expect(validateUsername("@furkan34")).toEqual({ ok: true, value: "furkan34" }));
  it.each(["ab", "1abc", "a..b", "a-b", "www.abc", "name.com", "a".repeat(36)])("rejects %s", (u) => expect(validateUsername(u).ok).toBe(false));
});

describe("whatsapp link validation", () => {
  it("accepts empty", () => expect(validateWhatsappLink("")).toEqual({ ok: true, value: null }));
  it("accepts wa.me username link", () => expect(validateWhatsappLink("https://wa.me/furkan34").ok).toBe(true));
  it("rejects phone-number links", () => {
    expect(validateWhatsappLink("https://wa.me/905551234567").ok).toBe(false);
    expect(validateWhatsappLink("https://api.whatsapp.com/send?phone=905551234567").ok).toBe(false);
  });
  it("rejects other hosts and http", () => {
    expect(validateWhatsappLink("https://evil.com/x").ok).toBe(false);
    expect(validateWhatsappLink("http://wa.me/abc").ok).toBe(false);
  });
});

describe("contact link construction", () => {
  const message = "Aracınız çıkışı kapatıyor 🚗";
  it("uses the owner link with encoded text", () => {
    const r = buildContactLink({ username: "furkan34", whatsappLink: "https://wa.me/furkan34", message, experimentalUsernameLink: false });
    expect(r.kind).toBe("owner-link");
    expect(new URL(r.url!).searchParams.get("text")).toBe(message);
  });
  it("returns none without a link when experiment is off", () => {
    expect(buildContactLink({ username: "furkan34", message, experimentalUsernameLink: false }).kind).toBe("none");
  });
  it("builds username link only when experiment is on", () => {
    const r = buildContactLink({ username: "furkan34", message: "hi", experimentalUsernameLink: true });
    expect(r).toEqual({ kind: "username-link", url: "https://wa.me/furkan34?text=hi" });
  });
  it("never produces a phone based URL", () => {
    const r = buildContactLink({ username: "x", whatsappLink: "https://wa.me/905551234567", message: "hi", experimentalUsernameLink: false });
    expect(r.kind).toBe("none");
  });
});

describe("message cleaning", () => {
  it("trims, collapses and limits", () => {
    expect(cleanMessage("  merhaba   dünya \u0000 ")).toBe("merhaba dünya");
    expect(cleanMessage("x".repeat(500))).toHaveLength(300);
  });
});

describe("link validation (hardened)", () => {
  it.each([
    "https://wa.me/",
    "https://wa.me/+90 555 123 45 67",
    "https://wa.me/90-555-123-4567",
    "https://wa.me/furkan34?phone=905551234567",
    "https://api.whatsapp.com/send?phone=905551234567",
    "https://api.whatsapp.com/send?text=hi",
    "https://wa.me.evil.com/furkan34",
    "https://wa.me:8443/furkan34",
    "javascript:alert(1)",
    "https://user:pass@evil.com/x",
  ])("rejects %s", (u) => expect(validateWhatsappLink(u).ok).toBe(false));
  it("accepts wa.me username and business short links, drops fragments", () => {
    expect(validateWhatsappLink("https://wa.me/furkan34#x")).toEqual({ ok: true, value: "https://wa.me/furkan34" });
    expect(validateWhatsappLink("https://wa.me/message/ABC123XYZ").ok).toBe(true);
  });
  it("overrides any text param in the owner link", () => {
    const r = buildContactLink({ whatsappLink: "https://wa.me/furkan34?text=evil", message: "hello", experimentalUsernameLink: false });
    expect(new URL(r.url!).searchParams.getAll("text")).toEqual(["hello"]);
  });
});

describe("activation code formatting (4-4-4-4)", () => {
  it("formats any input into four groups of four and caps at 16 characters", () => {
    expect(formatCode("abcd-efgh ijkl_mnop")).toBe("ABCD EFGH IJKL MNOP");
    expect(formatCode("abcdefghijklmnopqrstuv")).toBe("ABCD EFGH IJKL MNOP");
    expect(formatCode("abc")).toBe("ABC");
    expect(formatCode("abcde")).toBe("ABCD E");
  });
  it("accepts pasted codes with dashes, spaces or lowercase as valid", () => {
    for (const v of ["ABCD EFGH JKMN PQRS", "abcd-efgh-jkmn-pqrs", " abcdefghjkmnpqrs "]) expect(isValidCodeShape(v)).toBe(true);
    expect(isValidCodeShape("ABCD EFGH JKMN")).toBe(false);
  });
});

describe("parseQrId (QR ID printed under the QR, or a pasted link)", () => {
  it.each([
    ["A8X9 2KB7 Y3MN", "A8X92KB7Y3MN"],
    ["a8x9-2kb7-y3mn", "A8X92KB7Y3MN"],
    ["  A8X92KB7Y3MN ", "A8X92KB7Y3MN"],
    ["https://qride.example/q/A8X92KB7Y3MN", "A8X92KB7Y3MN"],
    ["https://qride.example/activate/A8X92KB7Y3MN?x=1", "A8X92KB7Y3MN"],
  ])("%s", (input, want) => expect(parseQrId(input)).toBe(want));
  it.each(["", "A8X9", "A8X92KB7Y3M1", "../../admins", "https://x.com/q/short"])("rejects %j", (input) => expect(parseQrId(input)).toBeNull());
});
