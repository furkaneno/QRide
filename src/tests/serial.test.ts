import { describe, expect, it } from "vitest";
import { displayStatus, formatSerial, matchesSerial, normalizeSerialQuery } from "@/lib/serial";
import { MASKED_CODE, stickerHeightMm } from "@/lib/sticker";

describe("serial number", () => {
  it("is '#' + the 12-character token as one block", () => {
    expect(formatSerial("UNYCSBAQPL94")).toBe("#UNYCSBAQPL94");
    expect(formatSerial("UNYCSBAQPL94")).not.toMatch(/\s/);
  });
  it.each(["#UNYCSBAQPL94", "UNYCSBAQPL94", "unycsbaqpl94", " #unyc sbaq-pl94 ", "#UNYC"])("search %j matches", (q) => expect(matchesSerial("UNYCSBAQPL94", q)).toBe(true));
  it.each(["#ZZZZ", "UNYCX", "#UNYCSBAQPL95"])("search %j does not match", (q) => expect(matchesSerial("UNYCSBAQPL94", q)).toBe(false));
  it("empty / '#'-only search matches everything", () => { expect(matchesSerial("UNYCSBAQPL94", "")).toBe(true); expect(matchesSerial("UNYCSBAQPL94", "#")).toBe(true); });
  it("normalises '#', spaces, dashes and case", () => expect(normalizeSerialQuery("# ab-c d")).toBe("ABCD"));
});

describe("display status", () => {
  it("maps stored status + revoked flag to what the admin sees", () => {
    expect(displayStatus({ status: "unclaimed", activationHash: "h" })).toBe("unclaimed");
    expect(displayStatus({ status: "unclaimed", activationHash: "h", codeRevoked: true })).toBe("code_revoked");
    expect(displayStatus({ status: "unclaimed", activationHash: null })).toBe("code_revoked"); // legacy revoke
    expect(displayStatus({ status: "active", activationHash: "h" })).toBe("active");
    expect(displayStatus({ status: "inactive", activationHash: "h" })).toBe("deactivated");
    expect(displayStatus({ status: "suspended", activationHash: "h" })).toBe("suspended");
  });
});

describe("card geometry", () => {
  it("every card carries the tear-off strip (constant 88 mm height) and the placeholder is never a plausible code", () => {
    expect(stickerHeightMm()).toBe(88);
    expect(stickerHeightMm(false)).toBe(88);
    expect(MASKED_CODE).toMatch(/^[•]{4}( [•]{4}){3}$/);
  });
});
