import { describe, expect, it } from "vitest";
import { parseQrId, formatCode, generateActivationCode, generateQrToken, hashCode, isValidCodeShape, isValidTokenShape, normalizeCode } from "@/lib/token";
import { cleanMessage, normalizeUsername, validateUsername, validateWhatsappLink } from "@/lib/validation";
import { buildContactLink, defaultStyleFor, parseStyle, usernameChatUrl } from "@/lib/whatsapp-service";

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
  const NAME_URL = (u: string) => `https://api.whatsapp.com/send/?text&username=${u}&type=username&app_absent=0`;
  it("a valid username ALWAYS wins, even when the owner pasted a wa.me link", () => {
    const r = buildContactLink({ username: "furkan34", whatsappLink: "https://wa.me/furkan34", message });
    expect(r).toEqual({ kind: "username-link", url: NAME_URL("furkan34") });
  });
  it("the owner's wa.me link is only a fallback when there is no usable username, with the message URL-encoded in ?text=", () => {
    const r = buildContactLink({ username: "", whatsappLink: "https://wa.me/message/ABC123", message });
    expect(r.kind).toBe("owner-link");
    expect(new URL(r.url!).searchParams.get("text")).toBe(message);
  });
  it("test style 'wame' gives https://wa.me/<username>; the default stays the api.whatsapp.com URL", () => {
    expect(usernameChatUrl("@Sureyya.Erenazra", undefined, "wame")).toBe("https://wa.me/sureyya.erenazra");
    expect(buildContactLink({ username: "furkan34", message, style: "wame" })).toEqual({ kind: "username-link", url: "https://wa.me/furkan34" });
    expect(buildContactLink({ username: "furkan34", message }).url).toBe(NAME_URL("furkan34"));
  });
  it("link styles: scheme form, per-platform defaults, and safe parsing of the test switch", () => {
    expect(usernameChatUrl("sureyya.eren1", undefined, "scheme")).toBe("whatsapp://send/?text&username=sureyya.eren1&type=username&app_absent=0");
    expect(defaultStyleFor("ios")).toBe("wame");
    expect(defaultStyleFor("android")).toBe("api");
    expect(defaultStyleFor("desktop")).toBe("api");
    expect(parseStyle("wame")).toBe("wame"); expect(parseStyle("api")).toBe("api"); expect(parseStyle("scheme")).toBe("scheme");
    expect(parseStyle("x")).toBeNull(); expect(parseStyle(null)).toBeNull(); expect(parseStyle("")).toBeNull();
  });
  it("works for any valid username: leading @ stripped, lower-cased, dots and underscores kept", () => {
    expect(usernameChatUrl("@Sureyya.Erenazra")).toBe("https://api.whatsapp.com/send/?text&username=sureyya.erenazra&type=username&app_absent=0");
    expect(usernameChatUrl("furkan3furkan")).toBe("https://api.whatsapp.com/send/?text&username=furkan3furkan&type=username&app_absent=0");
    expect(usernameChatUrl("a_b.c9")).toBe("https://api.whatsapp.com/send/?text&username=a_b.c9&type=username&app_absent=0");
  });
  it("with only a username: the username chat URL in exactly the requested format, with an EMPTY text parameter", () => {
    const r = buildContactLink({ username: "@Furkan34", message });
    expect(r).toEqual({ kind: "username-link", url: NAME_URL("furkan34") });
    expect(r.url).toContain("?text&username=");          // bare "text", no value
    expect(new URL(r.url!).searchParams.get("text")).toBe("");
    expect(r.url).not.toContain(encodeURIComponent(message)); // the message is on the clipboard, never in the URL
  });
  it("an invalid owner link does not block the username URL", () => {
    expect(buildContactLink({ username: "furkan34", whatsappLink: "https://evil.example/x", message }).url).toBe(NAME_URL("furkan34"));
  });
  it("never produces a phone based URL or a recipient-less send URL", () => {
    const r = buildContactLink({ username: "x", whatsappLink: "https://wa.me/905551234567", message: "hi" }); // "x" is not a valid username
    expect(r).toEqual({ kind: "none", url: null });
    for (const input of [{ username: "furkan34", message }, { username: "a.b_c9", message }, { whatsappLink: "https://wa.me/message/ABC123", message }]) {
      const u = buildContactLink(input).url!;
      expect(u).not.toMatch(/whatsapp:\/\/send/);
      expect(u).not.toMatch(/phone=/);
    }
  });
  it("no username and no link -> none (the page then opens the WhatsApp home screen)", () => {
    expect(buildContactLink({ message }).kind).toBe("none");
    expect(usernameChatUrl("")).toBeNull(); expect(usernameChatUrl("1bad")).toBeNull();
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
    const r = buildContactLink({ whatsappLink: "https://wa.me/furkan34?text=evil", message: "hello" });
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
