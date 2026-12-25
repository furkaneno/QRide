// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const svc = vi.hoisted(() => ({
  listQrs: vi.fn(), listAllQrs: vi.fn(), generateBatch: vi.fn(), adminSetStatus: vi.fn(async () => undefined), revokeActivationCode: vi.fn(async () => null),
  reissueActivationCodes: vi.fn(), deleteQrs: vi.fn(async (r: unknown[]) => r.length), deleteAllQrs: vi.fn(async () => ({ deleted: 5, kept: 2 })), countAllQrs: vi.fn(async () => 7),
  getQrDetails: vi.fn(), adminResetToUnclaimed: vi.fn(), adminUpdateProfile: vi.fn(async () => undefined), saveAdminNote: vi.fn(async () => undefined),
  setProtected: vi.fn(async () => undefined), checkRules: vi.fn(async () => [] as string[]), getAdminCodes: vi.fn(async () => new Map<string, { code: string; hash: string }>()),
  isKept: (r: { ownerId: string | null; adminProtected?: boolean }, uid: string) => r.ownerId === uid || r.adminProtected === true,
}));
const stk = vi.hoisted(() => ({ renderSticker: vi.fn((input: unknown, scale?: number) => (void input, void scale, "data:image/png;base64,AAAA")), renderStickers: vi.fn(async (i: unknown[]) => i.map(() => "data:image/png;base64,AAAA")) }));
const ui = vi.hoisted(() => ({ downloadBlob: vi.fn(), downloadCsv: vi.fn(), downloadXlsx: vi.fn(), downloadDataUrl: vi.fn() }));
const sf = vi.hoisted(() => ({ touch: false, canShare: true, saveImage: vi.fn<(...a: unknown[]) => Promise<"downloaded">>(async () => "downloaded"), printImage: vi.fn<(...a: unknown[]) => Promise<"printed">>(async () => "printed"), shareFile: vi.fn<(...a: unknown[]) => Promise<"shared" | "cancelled" | "failed">>(async () => "shared"), openFile: vi.fn<(...a: unknown[]) => boolean>(() => true), downloadFile: vi.fn() }));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: { uid: "admin1" }, isAdmin: true, loading: false }) }));
vi.mock("@/lib/admin-service", () => svc);
vi.mock("@/lib/sticker", () => ({ renderSticker: stk.renderSticker, renderStickers: stk.renderStickers, stickerHeightMm: () => 88 }));
vi.mock("@/lib/sticker-vector", () => ({ buildVectorCardsPdf: vi.fn(async () => new Blob(["pdf"], { type: "application/pdf" })) }));
vi.mock("@/lib/utils", async (orig) => ({ ...(await orig<typeof import("@/lib/utils")>()), ...ui }));
vi.mock("@/lib/save-file", async (orig) => ({ ...(await orig<typeof import("@/lib/save-file")>()), isTouchDevice: () => sf.touch, canShareFile: () => sf.canShare, saveImage: sf.saveImage, printImage: sf.printImage, shareFile: sf.shareFile, openFile: sf.openFile, downloadFile: sf.downloadFile }));

import Inventory from "@/app/admin/inventory/page";
import { buildVectorCardsPdf as buildStickerPdf } from "@/lib/sticker-vector";

const ts = (iso: string) => ({ toDate: () => new Date(iso) });
const base = { batchId: "b1", pendingTransferHash: null, createdAt: ts("2026-12-01T10:00:00"), activatedAt: null, updatedAt: ts("2026-12-01T10:00:00") };
// Same timestamp for all -> running numbers follow the token order: B7Y3=1, C5Z8=2, D2E3=3, E9K2=4, F3H4=5, G2N3=6, UNYC=7
const R = {
  b: { ...base, token: "B7Y3MNA8X92K", ownerId: null, status: "unclaimed", activationHash: "H2" },
  c: { ...base, token: "C5Z8PQRSTUVW", ownerId: "u1", status: "active", activationHash: "H3", activatedAt: ts("2026-12-02T10:00:00") },
  d: { ...base, token: "D2E3F4G5H6J7", ownerId: null, status: "unclaimed", activationHash: "H4", codeRevoked: true },
  e: { ...base, token: "E9K2M3N4P5Q6", ownerId: "u2", status: "inactive", activationHash: "H5", activatedAt: ts("2026-12-02T10:00:00") },
  f: { ...base, token: "F3H4J5K6L7M8", ownerId: "admin1", status: "active", activationHash: "H6", activatedAt: ts("2026-12-02T10:00:00") }, // the admin's OWN QR
  g: { ...base, token: "G2N3P4Q5R6S7", ownerId: "u3", status: "active", activationHash: "H7", adminProtected: true, activatedAt: ts("2026-12-02T10:00:00") },
  a: { ...base, token: "UNYCSBAQPL94", ownerId: null, status: "unclaimed", activationHash: "H1" },
};
const rowOf = (serial: string) => screen.getByText(serial).closest("tr")!;
const seqOf = (serial: string) => within(rowOf(serial)).getByTestId("seq").textContent;

beforeEach(() => {
  Object.values(svc).forEach((f) => typeof f === "function" && "mockClear" in f && (f as ReturnType<typeof vi.fn>).mockClear());
  Object.values(ui).forEach((f) => f.mockClear()); toast.error.mockClear(); toast.success.mockClear();
  svc.listQrs.mockResolvedValue(Object.values(R)); svc.listAllQrs.mockResolvedValue(Object.values(R));
  svc.getQrDetails.mockResolvedValue({ profile: { whatsappUsername: "furkan34", whatsappLink: "https://wa.me/furkan34" }, owner: { uid: "u1", email: "can@example.com", displayName: "Can" }, note: "called on Monday", adminCode: null });
  svc.reissueActivationCodes.mockImplementation(async (rs: { token: string }[]) => rs.map((r, i) => ({ token: r.token, code: `AAAA BBBB CCCC DDD${i}` })));
  svc.adminResetToUnclaimed.mockResolvedValue("ZZZZ YYYY XXXX WWWW");
  svc.checkRules.mockResolvedValue([]);
  vi.mocked(buildStickerPdf).mockClear(); stk.renderSticker.mockClear(); stk.renderStickers.mockClear();
  svc.getAdminCodes.mockResolvedValue(new Map());
  sf.touch = false; sf.canShare = true; [sf.saveImage, sf.printImage, sf.shareFile, sf.openFile, sf.downloadFile].forEach((f) => f.mockClear());
});
afterEach(cleanup);

async function open() { render(<Inventory />); await screen.findByText("#UNYCSBAQPL94"); }

describe("inventory: running numbers, serials and search", () => {
  it("shows a 1-based running number for every QR (oldest = 1) next to its #serial, and the right statuses", async () => {
    await open();
    expect(seqOf("#B7Y3MNA8X92K")).toBe("1"); expect(seqOf("#UNYCSBAQPL94")).toBe("7"); expect(seqOf("#D2E3F4G5H6J7")).toBe("3");
    expect(screen.getAllByTestId("seq").map((n) => Number(n.textContent)).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(within(rowOf("#UNYCSBAQPL94")).getByText("Unclaimed")).toBeTruthy();
    expect(within(rowOf("#E9K2M3N4P5Q6")).getByText("Deactivated")).toBeTruthy();
    expect(within(rowOf("#D2E3F4G5H6J7")).getByText("Code revoked")).toBeTruthy();
    expect(within(rowOf("#F3H4J5K6L7M8")).getByText("Yours")).toBeTruthy();
    expect(within(rowOf("#G2N3P4Q5R6S7")).getByLabelText("Protected")).toBeTruthy();
  });
  it("can show 1, 2, 3… from the top, or newest first", async () => {
    await open();
    const order = () => screen.getAllByTestId("seq").map((n) => Number(n.textContent));
    expect(order()).toEqual([7, 6, 5, 4, 3, 2, 1]);
    await userEvent.setup().selectOptions(screen.getByLabelText("Order"), "old");
    expect(order()).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
  it.each(["#UNYCSBAQPL94", "UNYCSBAQPL94", "#unycsbaqpl94", "unyc"])("search %j finds the card", async (q) => {
    await open();
    await userEvent.setup().type(screen.getByLabelText(/search serial or number/i), q);
    expect(screen.getByText("#UNYCSBAQPL94")).toBeTruthy();
    expect(screen.queryByText("#C5Z8PQRSTUVW")).toBeNull();
  });
  it("a plain number also finds the QR with that running number", async () => {
    await open();
    await userEvent.setup().type(screen.getByLabelText(/search serial or number/i), "7");
    expect(screen.getByText("#UNYCSBAQPL94")).toBeTruthy(); // No. 7
  });
  it("warns loudly when QR codes would point at localhost", async () => {
    await open();
    expect(screen.getAllByRole("alert").map((a) => a.textContent).join(" ")).toMatch(/only works on your own computer/i);
  });
});

describe("inventory: details / edit", () => {
  it("shows linked user, WhatsApp details, status, number and dates, and saves status, details and note", async () => {
    await open();
    const user = userEvent.setup();
    await user.click(within(rowOf("#C5Z8PQRSTUVW")).getByRole("button", { name: /details/i }));
    const dlg = await screen.findByRole("dialog");
    expect(await within(dlg).findByText(/can@example.com/)).toBeTruthy();
    expect(within(dlg).getByText("No. 2")).toBeTruthy();
    expect(within(dlg).getByLabelText("WhatsApp username")).toHaveProperty("value", "furkan34");
    expect(within(dlg).getByLabelText("Status")).toHaveProperty("value", "active");
    expect(within(dlg).getByRole("button", { name: /update status/i }).hasAttribute("disabled")).toBe(true);
    await user.selectOptions(within(dlg).getByLabelText("Status"), "suspended");
    await user.click(within(dlg).getByRole("button", { name: /update status/i }));
    await waitFor(() => expect(svc.adminSetStatus).toHaveBeenCalledWith("C5Z8PQRSTUVW", "suspended", "admin1"));
    await user.clear(within(dlg).getByLabelText("WhatsApp username")); await user.type(within(dlg).getByLabelText("WhatsApp username"), "newname");
    await user.click(within(dlg).getByRole("button", { name: /save details/i }));
    await waitFor(() => expect(svc.adminUpdateProfile).toHaveBeenCalledWith("C5Z8PQRSTUVW", { username: "newname" }));
    expect(within(dlg).getByLabelText(/^note$/i)).toHaveProperty("value", "called on Monday");
    await user.click(within(dlg).getByRole("button", { name: /save note/i }));
    await waitFor(() => expect(svc.saveAdminNote).toHaveBeenCalledWith("C5Z8PQRSTUVW", "called on Monday", "admin1"));
  });
  it("protecting a QR from bulk deletion is one tick", async () => {
    await open();
    const user = userEvent.setup();
    await user.click(within(rowOf("#C5Z8PQRSTUVW")).getByRole("button", { name: /details/i }));
    const dlg = await screen.findByRole("dialog");
    await user.click(within(dlg).getByLabelText(/protect this qr from bulk deletion/i));
    await waitFor(() => expect(svc.setProtected).toHaveBeenCalledWith("C5Z8PQRSTUVW", true, "admin1"));
  });
  it("removing the linked user needs a tick, then shows the NEW code IN the dialog with a one-click copy button", async () => {
    await open();
    const user = userEvent.setup();
    await user.click(within(rowOf("#C5Z8PQRSTUVW")).getByRole("button", { name: /details/i }));
    const dlg = await screen.findByRole("dialog");
    const btn = within(dlg).getByRole("button", { name: /remove user/i });
    expect(btn.hasAttribute("disabled")).toBe(true);
    await user.click(within(dlg).getByLabelText(/remove the linked user/i));
    await user.click(btn);
    await waitFor(() => expect(svc.adminResetToUnclaimed).toHaveBeenCalledTimes(1));
    expect(svc.adminResetToUnclaimed.mock.calls[0][0]).toMatchObject({ token: "C5Z8PQRSTUVW" });
    expect(within(dlg).getByLabelText("New activation code").textContent).toBe("ZZZZ YYYY XXXX WWWW"); // still the same dialog
    expect(within(dlg).getByRole("button", { name: /copy code/i })).toBeTruthy();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });
  it("an unclaimed QR: tick, then 'New code + download card' shows the 4-4-4-4 code in the dialog with Copy code", async () => {
    await open();
    const user = userEvent.setup();
    await user.click(within(rowOf("#UNYCSBAQPL94")).getByRole("button", { name: /details/i }));
    const dlg = await screen.findByRole("dialog");
    const go = within(dlg).getByRole("button", { name: /new code \+ download card/i });
    expect(go.hasAttribute("disabled")).toBe(true);
    await user.click(within(dlg).getByLabelText(/issue a new activation code/i));
    await user.click(go);
    await waitFor(() => expect(svc.reissueActivationCodes).toHaveBeenCalledTimes(1));
    expect(sf.saveImage).toHaveBeenCalledWith(expect.any(String), "qrwith-card-UNYCSBAQPL94.png");
    expect(within(dlg).getByLabelText("New activation code").textContent).toBe("AAAA BBBB CCCC DDD0");
    expect(within(dlg).getByRole("button", { name: /copy code/i })).toBeTruthy();
    expect(within(dlg).getByText(/also kept in the admin-only section/i)).toBeTruthy();
  });
  it("an UNCLAIMED QR shows its current activation code as XXXX - XXXX - XXXX - XXXX with a one-click copy, WITHOUT issuing a new code", async () => {
    svc.getQrDetails.mockResolvedValue({ profile: null, owner: null, note: "", adminCode: "ABCD EFGH JKMN PQRS" });
    await open();
    await userEvent.setup().click(within(rowOf("#UNYCSBAQPL94")).getByRole("button", { name: /details/i }));
    const dlg = await screen.findByRole("dialog");
    expect((await within(dlg).findByTestId("admin-code")).textContent).toBe("ABCD - EFGH - JKMN - PQRS");
    expect(within(dlg).getByRole("button", { name: /^copy code$/i })).toBeTruthy();
    await userEvent.setup().click(within(dlg).getByRole("button", { name: /^download card png$/i }));
    expect(stk.renderSticker).toHaveBeenLastCalledWith({ url: expect.stringContaining("/q/UNYCSBAQPL94"), token: "UNYCSBAQPL94", code: "ABCD EFGH JKMN PQRS" }); // the PNG carries the real code
    expect(sf.saveImage).toHaveBeenCalledWith(expect.any(String), "qrwith-card-UNYCSBAQPL94.png");
    expect(within(dlg).queryByText(/stored only as a hash|cannot be shown/i)).toBeNull();
    expect(svc.reissueActivationCodes).not.toHaveBeenCalled();
  });
  it("an unclaimed QR created before readable codes existed explains how to get one (no fake code, no mask)", async () => {
    svc.getQrDetails.mockResolvedValue({ profile: null, owner: null, note: "", adminCode: null });
    await open();
    await userEvent.setup().click(within(rowOf("#UNYCSBAQPL94")).getByRole("button", { name: /details/i }));
    const dlg = await screen.findByRole("dialog");
    expect(await within(dlg).findByText(/no readable copy is stored for this qr/i)).toBeTruthy();
    expect(within(dlg).queryByTestId("admin-code")).toBeNull();
    expect(within(dlg).queryByText(/\*\*\*\*|•••• ••••/)).toBeNull();
  });
  it("an ACTIVATED QR also shows its (already used) code to the admin", async () => {
    svc.getQrDetails.mockResolvedValue({ profile: { whatsappUsername: "furkan34", whatsappLink: null }, owner: { uid: "u1", email: "can@example.com", displayName: "Can" }, note: "", adminCode: "ABCD EFGH JKMN PQRS" });
    await open();
    await userEvent.setup().click(within(rowOf("#C5Z8PQRSTUVW")).getByRole("button", { name: /details/i }));
    const dlg = await screen.findByRole("dialog");
    expect((await within(dlg).findByTestId("admin-code")).textContent).toBe("ABCD - EFGH - JKMN - PQRS");
    expect(within(dlg).getByText(/already used to activate/i)).toBeTruthy();
  });
  it("the WhatsApp section has no wa.me link field any more", async () => {
    await open();
    await userEvent.setup().click(within(rowOf("#C5Z8PQRSTUVW")).getByRole("button", { name: /details/i }));
    const dlg = await screen.findByRole("dialog");
    expect(within(dlg).queryByLabelText(/whatsapp link/i)).toBeNull();
  });
  it("an activated QR has no 'new code' option but can download its (masked) card", async () => {
    await open();
    await userEvent.setup().click(within(rowOf("#C5Z8PQRSTUVW")).getByRole("button", { name: /details/i }));
    const dlg = await screen.findByRole("dialog");
    expect(within(dlg).queryByRole("button", { name: /new code/i })).toBeNull();
    expect(within(dlg).getByRole("button", { name: /download card png/i })).toBeTruthy();
  });
});

describe("inventory: revoke", () => {
  it("revoke / issue-new-code buttons follow the displayed status", async () => {
    await open();
    const user = userEvent.setup();
    await user.click(within(rowOf("#UNYCSBAQPL94")).getByRole("button", { name: /revoke code/i }));
    await waitFor(() => expect(svc.revokeActivationCode).toHaveBeenCalledWith("UNYCSBAQPL94", "H1", "admin1", false));
    expect(within(rowOf("#D2E3F4G5H6J7")).queryByRole("button", { name: /^revoke code$/i })).toBeNull();
    expect(within(rowOf("#D2E3F4G5H6J7")).getByRole("button", { name: /issue new code/i })).toBeTruthy();
  });
});

describe("inventory: print sheet (number range, status filter, no confirmation box)", () => {
  const openSheet = async () => { await open(); await userEvent.setup().click(screen.getByRole("button", { name: /print sheet/i })); return await screen.findByRole("dialog"); };
  const copy = (r: { token: string; activationHash: string }, code: string) => [r.token, { code, hash: r.activationHash }] as const;

  it("the toolbar has ONE print button and Excel; the duplicate 'QR sheet PDF' and the CSV button are gone", async () => {
    await open();
    expect(screen.getAllByRole("button", { name: /print sheet/i })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /qr sheet pdf/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /^csv$/i })).toBeNull();
    expect(screen.getByRole("button", { name: /inventory excel/i })).toBeTruthy();
  });
  it("there is NO mandatory 'I understand' checkbox; the dialog offers Print and Download PDF right away", async () => {
    const dlg = await openSheet();
    expect(within(dlg).queryByLabelText(/i understand/i)).toBeNull();
    expect(within(dlg).queryByRole("checkbox")).toBeNull();
    await waitFor(() => expect(within(dlg).getByRole("button", { name: /^download pdf$/i }).hasAttribute("disabled")).toBe(false));
    expect(within(dlg).getByRole("button", { name: /^print$/i }).hasAttribute("disabled")).toBe(false);
  });
  it("defaults to 1 – Last and to 'Not activated only'; previews what will be printed", async () => {
    const dlg = await openSheet();
    expect(within(dlg).getByLabelText("Start no.")).toHaveProperty("value", "1");
    expect(within(dlg).getByLabelText(/end no\./i)).toHaveProperty("value", "");
    expect(within(dlg).getByRole("button", { name: "Not activated" }).getAttribute("aria-pressed")).toBe("true");
    const st = within(dlg).getByRole("status").textContent!;
    expect(st).toMatch(/1 – Last: 7 QRs in range/);
    expect(st).toMatch(/3 will be printed \(3 not activated, 0 activated\), 4 skipped by the filter/);
    expect(st).toMatch(/First: No\. 1 #B7Y3MNA8X92K · Last: No\. 7 #UNYCSBAQPL94/);
  });
  it("the filter switches between not activated only, activated only and all", async () => {
    const dlg = await openSheet(); const user = userEvent.setup();
    await user.click(within(dlg).getByRole("button", { name: "Activated" }));
    expect(within(dlg).getByRole("status").textContent).toMatch(/4 will be printed \(0 not activated, 4 activated\), 3 skipped by the filter/);
    await user.click(within(dlg).getByRole("button", { name: "All" }));
    expect(within(dlg).getByRole("status").textContent).toMatch(/7 will be printed \(3 not activated, 4 activated\)\./);
    expect(within(dlg).getByRole("status").textContent).not.toMatch(/skipped/);
  });
  it("start only => from that number to the last QR; start+end => only that slice", async () => {
    const dlg = await openSheet(); const user = userEvent.setup();
    await user.clear(within(dlg).getByLabelText("Start no.")); await user.type(within(dlg).getByLabelText("Start no."), "3");
    expect(within(dlg).getByRole("status").textContent).toMatch(/3 – Last: 5 QRs in range/);
    await user.type(within(dlg).getByLabelText(/end no\./i), "4");
    expect(within(dlg).getByRole("status").textContent).toMatch(/3 – 4: 2 QRs in range/);
    expect(within(dlg).getByRole("status").textContent).toMatch(/First: No\. 3 #D2E3F4G5H6J7 · Last: No\. 4 #E9K2M3N4P5Q6/);
  });
  it("an end past the last number is clamped and says so", async () => {
    const dlg = await openSheet(); const user = userEvent.setup();
    await user.type(within(dlg).getByLabelText(/end no\./i), "99");
    expect(within(dlg).getByRole("status").textContent).toMatch(/1 – 7: 7 QRs in range/);
    expect(within(dlg).getByRole("status").textContent).toMatch(/end set to the last number, 7/);
  });
  it.each([["0", "", /1 or higher/i], ["99", "", /beyond the last number \(7\)/i], ["abc", "", /whole number/i], ["5", "2", /same as or higher/i], ["", "", /enter a start number/i]])(
    "invalid range start=%j end=%j shows a clear warning and blocks both buttons", async (start, end, re) => {
      const dlg = await openSheet(); const user = userEvent.setup();
      await user.clear(within(dlg).getByLabelText("Start no."));
      if (start) await user.type(within(dlg).getByLabelText("Start no."), start);
      if (end) await user.type(within(dlg).getByLabelText(/end no\./i), end);
      expect(within(dlg).getByRole("alert").textContent).toMatch(re);
      expect(within(dlg).getByRole("button", { name: /^download pdf$/i }).hasAttribute("disabled")).toBe(true);
      expect(within(dlg).getByRole("button", { name: /^print$/i }).hasAttribute("disabled")).toBe(true);
    });
  it("QRs that already have a readable code are printed WITH that code and nothing is reissued or revoked", async () => {
    svc.getAdminCodes.mockResolvedValue(new Map([copy(R.b, "BBBB BBBB BBBB BBBB"), copy(R.a, "AAAA AAAA AAAA AAAA"), copy(R.d, "DDDD DDDD DDDD DDDD")]));
    const dlg = await openSheet(); const user = userEvent.setup();
    // R.d is flagged codeRevoked, so its copy is NOT usable: only it needs a new code
    await waitFor(() => expect(dlg.textContent).toMatch(/1 not-activated QR\(s\) have no stored activation code/));
    await user.click(within(dlg).getByRole("button", { name: /^download pdf$/i }));
    await waitFor(() => expect(buildStickerPdf).toHaveBeenCalledTimes(1));
    expect((svc.reissueActivationCodes.mock.calls[0][0] as { token: string }[]).map((r) => r.token)).toEqual(["D2E3F4G5H6J7"]);
    const inputs = vi.mocked(buildStickerPdf).mock.calls[0][0] as { token: string; code?: string }[];
    expect(inputs.map((i) => [i.token, i.code])).toEqual([["B7Y3MNA8X92K", "BBBB BBBB BBBB BBBB"], ["D2E3F4G5H6J7", "AAAA BBBB CCCC DDD0"], ["UNYCSBAQPL94", "AAAA AAAA AAAA AAAA"]]);
    expect(ui.downloadBlob).toHaveBeenCalledWith("qrwith-vector-cards-unclaimed-1-last.pdf", expect.anything(), "application/pdf");
  });
  it("when every printed QR has a readable code NOTHING is reissued", async () => {
    svc.getAdminCodes.mockResolvedValue(new Map([copy(R.b, "B"), copy(R.a, "A")]));
    await open(); const user = userEvent.setup();
    await user.click(screen.getByLabelText("Select #B7Y3MNA8X92K")); await user.click(screen.getByLabelText("Select #UNYCSBAQPL94"));
    await user.click(screen.getByRole("button", { name: /print sheet/i }));
    const dlg = await screen.findByRole("dialog");
    await waitFor(() => expect(dlg.textContent).toMatch(/Cards show each QR.s current activation code\. No code is changed/));
    await user.click(within(dlg).getByRole("button", { name: /^download pdf$/i }));
    await waitFor(() => expect(buildStickerPdf).toHaveBeenCalledTimes(1));
    expect(svc.reissueActivationCodes).not.toHaveBeenCalled();
    expect((vi.mocked(buildStickerPdf).mock.calls[0][0] as { code?: string }[]).map((i) => i.code)).toEqual(["B", "A"]);
  });
  it("without any stored codes, printing not-activated QRs issues new codes without asking for a tick", async () => {
    const dlg = await openSheet(); const user = userEvent.setup();
    await waitFor(() => expect(dlg.textContent).toMatch(/3 not-activated QR\(s\) have no stored activation code/));
    await user.click(within(dlg).getByRole("button", { name: /^download pdf$/i }));
    await waitFor(() => expect(svc.reissueActivationCodes).toHaveBeenCalledTimes(1));
    expect((svc.reissueActivationCodes.mock.calls[0][0] as { token: string }[]).map((r) => r.token)).toEqual(["B7Y3MNA8X92K", "D2E3F4G5H6J7", "UNYCSBAQPL94"]);
    await waitFor(() => expect(buildStickerPdf).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
  it("activated QRs can be printed too: their stored code is shown, otherwise the strip stays masked (no code invented, nothing reissued)", async () => {
    svc.getAdminCodes.mockResolvedValue(new Map([copy(R.c, "CCCC CCCC CCCC CCCC")]));
    const dlg = await openSheet(); const user = userEvent.setup();
    await user.click(within(dlg).getByRole("button", { name: "Activated" }));
    await user.click(within(dlg).getByRole("button", { name: /^download pdf$/i }));
    await waitFor(() => expect(buildStickerPdf).toHaveBeenCalledTimes(1));
    expect(svc.reissueActivationCodes).not.toHaveBeenCalled();
    const inputs = vi.mocked(buildStickerPdf).mock.calls[0][0] as { token: string; code?: string }[];
    expect(inputs).toHaveLength(4);
    expect(inputs.find((i) => i.token === "C5Z8PQRSTUVW")!.code).toBe("CCCC CCCC CCCC CCCC");
    expect(inputs.filter((i) => i.token !== "C5Z8PQRSTUVW").every((i) => i.code === undefined)).toBe(true);
    expect(ui.downloadBlob).toHaveBeenCalledWith("qrwith-vector-cards-activated-1-last.pdf", expect.anything(), "application/pdf");
  });
  it("'All' prints activated and not-activated QRs together, in number order", async () => {
    svc.getAdminCodes.mockResolvedValue(new Map([copy(R.b, "B"), copy(R.a, "A"), copy(R.c, "C")]));
    const dlg = await openSheet(); const user = userEvent.setup();
    await user.click(within(dlg).getByRole("button", { name: "All" }));
    await user.click(within(dlg).getByRole("button", { name: /^download pdf$/i }));
    await waitFor(() => expect(buildStickerPdf).toHaveBeenCalledTimes(1));
    const inputs = vi.mocked(buildStickerPdf).mock.calls[0][0] as { token: string }[];
    expect(inputs.map((i) => i.token)).toEqual(["B7Y3MNA8X92K", "C5Z8PQRSTUVW", "D2E3F4G5H6J7", "E9K2M3N4P5Q6", "F3H4J5K6L7M8", "G2N3P4Q5R6S7", "UNYCSBAQPL94"]);
    expect(ui.downloadBlob).toHaveBeenCalledWith("qrwith-vector-cards-all-1-last.pdf", expect.anything(), "application/pdf");
  });
  it("a filter that leaves nothing to print disables both buttons", async () => {
    const dlg = await openSheet(); const user = userEvent.setup();
    await user.clear(within(dlg).getByLabelText("Start no.")); await user.type(within(dlg).getByLabelText("Start no."), "5");
    await user.type(within(dlg).getByLabelText(/end no\./i), "6");
    expect(within(dlg).getByRole("status").textContent).toMatch(/0 will be printed.*2 skipped by the filter/);
    expect(within(dlg).getByRole("button", { name: /^print$/i }).hasAttribute("disabled")).toBe(true);
    expect(within(dlg).getByRole("button", { name: /^download pdf$/i }).hasAttribute("disabled")).toBe(true);
  });
  it("selected rows can be used instead of a range, and the selection is cleared after the run", async () => {
    await open(); const user = userEvent.setup();
    await user.click(screen.getByLabelText("Select #UNYCSBAQPL94")); await user.click(screen.getByLabelText("Select #C5Z8PQRSTUVW"));
    await user.click(screen.getByRole("button", { name: /print sheet/i }));
    const dlg = await screen.findByRole("dialog");
    expect(within(dlg).getByRole("tab", { name: /selected \(2\)/i }).getAttribute("aria-selected")).toBe("true");
    expect(within(dlg).getByRole("status").textContent).toMatch(/2 selected.*1 will be printed \(1 not activated, 0 activated\), 1 skipped by the filter/);
    await user.click(within(dlg).getByRole("button", { name: /^download pdf$/i }));
    await waitFor(() => expect(svc.reissueActivationCodes).toHaveBeenCalledTimes(1));
    expect((svc.reissueActivationCodes.mock.calls[0][0] as { token: string }[]).map((r) => r.token)).toEqual(["UNYCSBAQPL94"]);
    await waitFor(() => expect(screen.queryByText(/\d+ selected$/)).toBeNull());
  });
  it("Inventory Excel includes the activation code of every QR that has a readable copy", async () => {
    svc.getAdminCodes.mockResolvedValue(new Map([copy(R.b, "BBBB BBBB BBBB BBBB")]));
    await open();
    await userEvent.setup().click(screen.getByRole("button", { name: /inventory excel/i }));
    await waitFor(() => expect(ui.downloadXlsx).toHaveBeenCalledTimes(1));
    const rows = ui.downloadXlsx.mock.calls[0][1] as string[][];
    expect(rows.find((r) => r[0] === "B7Y3MNA8X92K")![1]).toBe("BBBB BBBB BBBB BBBB");
    expect(rows.find((r) => r[0] === "UNYCSBAQPL94")![1]).toBe("");
  });
});

describe("inventory: deleting", () => {
  it("bulk delete offers 'keep my own and protected QRs' (ticked by default for 2+ rows) and spares them", async () => {
    await open(); const user = userEvent.setup();
    for (const t of ["UNYCSBAQPL94", "F3H4J5K6L7M8", "G2N3P4Q5R6S7"]) await user.click(screen.getByLabelText(`Select #${t}`));
    await user.click(screen.getByRole("button", { name: /delete selected/i }));
    const dlg = await screen.findByRole("dialog");
    const keep = within(dlg).getByLabelText(/keep my own active qrs and qrs i marked as protected/i);
    expect((keep as HTMLInputElement).checked).toBe(true);
    expect(dlg.textContent).toMatch(/2 of 3 will be kept/);
    const del = within(dlg).getByRole("button", { name: /delete permanently/i });
    await user.click(within(dlg).getByLabelText(/i understand and want to permanently delete 1 QR/i));
    await user.click(del);
    await waitFor(() => expect(svc.deleteQrs).toHaveBeenCalledTimes(1));
    expect((svc.deleteQrs.mock.calls[0][0] as { token: string }[]).map((r) => r.token)).toEqual(["UNYCSBAQPL94"]);
  });
  it("unticking 'keep' includes the admin's own and protected QRs (and then demands the typed word)", async () => {
    await open(); const user = userEvent.setup();
    for (const t of ["UNYCSBAQPL94", "F3H4J5K6L7M8"]) await user.click(screen.getByLabelText(`Select #${t}`));
    await user.click(screen.getByRole("button", { name: /delete selected/i }));
    const dlg = await screen.findByRole("dialog");
    await user.click(within(dlg).getByLabelText(/keep my own active qrs/i));
    expect(dlg.textContent).toMatch(/Nothing is excluded/);
    await user.click(within(dlg).getByLabelText(/i understand and want to permanently delete 2 QR/i));
    const del = within(dlg).getByRole("button", { name: /delete permanently/i });
    expect(del.hasAttribute("disabled")).toBe(true); // customer QR present -> must type DELETE
    await user.type(within(dlg).getByLabelText(/type delete/i), "DELETE");
    await user.click(del);
    await waitFor(() => expect(svc.deleteQrs).toHaveBeenCalledTimes(1));
    expect((svc.deleteQrs.mock.calls[0][0] as { token: string }[]).map((r) => r.token).sort()).toEqual(["F3H4J5K6L7M8", "UNYCSBAQPL94"]);
  });
  it("if everything selected is the admin's own or protected, nothing can be deleted until 'keep' is unticked", async () => {
    await open(); const user = userEvent.setup();
    for (const t of ["F3H4J5K6L7M8", "G2N3P4Q5R6S7"]) await user.click(screen.getByLabelText(`Select #${t}`));
    await user.click(screen.getByRole("button", { name: /delete selected/i }));
    const dlg = await screen.findByRole("dialog");
    expect(dlg.textContent).toMatch(/Nothing would be deleted/);
    expect(within(dlg).getByRole("button", { name: /delete permanently/i }).hasAttribute("disabled")).toBe(true);
  });
  it("deleting ONE QR from its own row/dialog does not auto-spare it (the admin clearly means that one)", async () => {
    await open(); const user = userEvent.setup();
    await user.click(within(rowOf("#F3H4J5K6L7M8")).getByRole("button", { name: /details/i }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: /delete this qr/i }));
    const dlg = await screen.findByRole("dialog");
    expect((within(dlg).getByLabelText(/keep my own active qrs/i) as HTMLInputElement).checked).toBe(false);
    expect(dlg.textContent).toMatch(/1 QR code\(s\), their profiles/);
  });
  it("selected unclaimed QRs only: tick is enough, no typed word", async () => {
    await open(); const user = userEvent.setup();
    await user.click(screen.getByLabelText("Select #UNYCSBAQPL94")); await user.click(screen.getByLabelText("Select #B7Y3MNA8X92K"));
    await user.click(screen.getByRole("button", { name: /delete selected/i }));
    const dlg = await screen.findByRole("dialog");
    expect(within(dlg).queryByLabelText(/type delete/i)).toBeNull();
    await user.click(within(dlg).getByLabelText(/i understand/i));
    await user.click(within(dlg).getByRole("button", { name: /delete permanently/i }));
    await waitFor(() => expect(svc.deleteQrs).toHaveBeenCalledTimes(1));
  });
  it("cancel never deletes", async () => {
    await open(); const user = userEvent.setup();
    await user.click(screen.getByLabelText("Select #UNYCSBAQPL94"));
    await user.click(screen.getByRole("button", { name: /delete selected/i }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: /^cancel$/i }));
    expect(svc.deleteQrs).not.toHaveBeenCalled();
  });
  it("'Delete all' reads every QR, offers to keep mine/protected (default ON), needs tick + DELETE, and tells the service to keep them", async () => {
    await open(); const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /delete all qr codes/i }));
    const dlg = await screen.findByRole("dialog");
    expect(svc.listAllQrs).toHaveBeenCalled();
    expect(dlg.textContent).toMatch(/2 of 7 will be kept/);
    expect(dlg.textContent).toMatch(/5 QR code\(s\)/);
    const del = within(dlg).getByRole("button", { name: /delete permanently/i });
    await user.click(within(dlg).getByLabelText(/i understand and want to permanently delete 5 QR/i));
    expect(del.hasAttribute("disabled")).toBe(true);
    await user.type(within(dlg).getByLabelText(/type delete/i), "DELETE");
    await user.click(del);
    await waitFor(() => expect(svc.deleteAllQrs).toHaveBeenCalledWith("admin1", expect.any(Function), true));
    expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/5 QR code\(s\) deleted, 2 kept/));
  });
  it("'Delete all' with 'keep' unticked deletes everything", async () => {
    await open(); const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /delete all qr codes/i }));
    const dlg = await screen.findByRole("dialog");
    await user.click(within(dlg).getByLabelText(/keep my own active qrs/i));
    expect(dlg.textContent).toMatch(/7 QR code\(s\)/);
    await user.click(within(dlg).getByLabelText(/i understand and want to permanently delete 7 QR/i));
    await user.type(within(dlg).getByLabelText(/type delete/i), "DELETE");
    await user.click(within(dlg).getByRole("button", { name: /delete permanently/i }));
    await waitFor(() => expect(svc.deleteAllQrs).toHaveBeenCalledWith("admin1", expect.any(Function), false));
  });
});

describe("inventory: permission errors are explained", () => {
  it("a Firestore permission-denied on delete triggers a rules check and a banner that says what to publish", async () => {
    svc.deleteQrs.mockRejectedValueOnce(Object.assign(new Error("x"), { code: "permission-denied" }));
    svc.checkRules.mockResolvedValueOnce(["delete qrCodes", "write adminNotes"]);
    await open(); const user = userEvent.setup();
    await user.click(screen.getByLabelText("Select #UNYCSBAQPL94"));
    await user.click(screen.getByRole("button", { name: /delete selected/i }));
    const dlg = await screen.findByRole("dialog");
    await user.click(within(dlg).getByLabelText(/i understand/i));
    await user.click(within(dlg).getByRole("button", { name: /delete permanently/i }));
    const banner = await screen.findByText(/published firestore rules do not match this app/i);
    expect(banner.closest("[role=alert]")!.textContent).toMatch(/Blocked: delete qrCodes, write adminNotes/);
    expect(banner.closest("[role=alert]")!.textContent).toMatch(/Publish/);
    expect(toast.error).toHaveBeenCalled();
  });
  it("'Check Firestore rules' reports OK and clears the banner", async () => {
    await open();
    await userEvent.setup().click(screen.getByRole("button", { name: /check firestore rules/i }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/rules ok/i)));
    expect(screen.queryByText(/do not match this app/i)).toBeNull();
  });
});

describe("inventory: revoke buttons and generation stay intact", () => {
  it("shows the QR count note about loaded range when many exist (not for 7)", async () => {
    await open();
    expect(screen.queryByText(/only the first 2000/i)).toBeNull();
  });
});

describe("inventory on a phone (cards instead of a wide table)", () => {
  const setPhone = (matches: boolean) => Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value: (q: string) => ({ matches: matches && q.includes("max-width: 767px"), media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) });
  afterEach(() => { delete (window as { matchMedia?: unknown }).matchMedia; });
  const cardOf = (serial: string) => screen.getAllByTestId("qr-card").find((c) => c.textContent!.includes(serial))!;

  it("on a wide screen it is still the table", async () => {
    setPhone(false); await open();
    expect(screen.getByRole("table")).toBeTruthy(); expect(screen.queryAllByTestId("qr-card")).toHaveLength(0);
  });
  it("on a phone every QR is a card with its number, serial, status, dates and ALL its actions (no sideways scrolling)", async () => {
    setPhone(true); await open();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getAllByTestId("qr-card")).toHaveLength(7);
    const c = cardOf("#C5Z8PQRSTUVW");
    expect(within(c).getByTestId("seq").textContent).toBe("No. 2");
    expect(within(c).getByText("Active")).toBeTruthy();
    for (const n of ["Details / Edit", "Deactivate", "Suspend"]) expect(within(c).getByRole("button", { name: n })).toBeTruthy();
    expect(within(cardOf("#UNYCSBAQPL94")).getByRole("button", { name: "Revoke code" })).toBeTruthy();
  });
  it("actions work from a card: Details opens the dialog, Deactivate runs, selecting feeds Print sheet and Delete selected", async () => {
    setPhone(true); await open(); const user = userEvent.setup();
    await user.click(within(cardOf("#C5Z8PQRSTUVW")).getByRole("button", { name: "Details / Edit" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    await user.click(within(cardOf("#C5Z8PQRSTUVW")).getByRole("button", { name: "Deactivate" }));
    await waitFor(() => expect(svc.adminSetStatus).toHaveBeenCalledWith("C5Z8PQRSTUVW", "inactive", expect.anything()));
    await user.click(screen.getByLabelText("Select #B7Y3MNA8X92K")); await user.click(screen.getByLabelText("Select #UNYCSBAQPL94"));
    expect(await screen.findByRole("button", { name: /delete selected/i })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /print sheet/i }));
    const dlg = await screen.findByRole("dialog");
    expect(within(dlg).getByRole("tab", { name: /selected \(2\)/i }).getAttribute("aria-selected")).toBe("true");
  });
  it("'Select all shown' selects every card", async () => {
    setPhone(true); await open();
    await userEvent.setup().click(screen.getByLabelText("Select all shown"));
    expect(screen.getAllByRole("checkbox").filter((c) => (c as HTMLInputElement).checked).length).toBeGreaterThanOrEqual(8);
  });
});


describe("saving and printing on a phone (iPhone / Android)", () => {
  const openDetails = async (serial: string) => { await open(); const user = userEvent.setup(); await user.click(within(rowOf(serial)).getByRole("button", { name: /details/i })); return { user, dlg: await screen.findByRole("dialog") }; };

  it("a single card: 'Download card PNG' and 'Print card' both work, with the real code on the card", async () => {
    svc.getQrDetails.mockResolvedValue({ profile: null, owner: null, note: "", adminCode: "ABCD EFGH JKMN PQRS" });
    const { user, dlg } = await openDetails("#UNYCSBAQPL94");
    await user.click(await within(dlg).findByRole("button", { name: /^download card png$/i }));
    expect(sf.saveImage).toHaveBeenCalledWith(expect.any(String), "qrwith-card-UNYCSBAQPL94.png");
    await user.click(within(dlg).getByRole("button", { name: /^print card$/i }));
    expect(sf.printImage).toHaveBeenCalledWith(expect.any(String), "qrwith-card-UNYCSBAQPL94.png");
    expect(stk.renderSticker).toHaveBeenLastCalledWith(expect.objectContaining({ token: "UNYCSBAQPL94", code: "ABCD EFGH JKMN PQRS" }));
  });
  it("an activated QR's card can be saved and printed too", async () => {
    const { user, dlg } = await openDetails("#C5Z8PQRSTUVW");
    await user.click(within(dlg).getByRole("button", { name: /^download card png$/i }));
    await user.click(within(dlg).getByRole("button", { name: /^print card$/i }));
    expect(sf.saveImage).toHaveBeenCalledTimes(1); expect(sf.printImage).toHaveBeenCalledTimes(1);
  });
  it("the image is handed over IN the tap: saving starts in the same click, nothing is awaited first", async () => {
    const { user, dlg } = await openDetails("#C5Z8PQRSTUVW");
    let sync = false;
    sf.saveImage.mockImplementationOnce(async () => { sync = true; return "downloaded" as const; });
    const btn = within(dlg).getByRole("button", { name: /^download card png$/i });
    btn.addEventListener("click", () => { /* React handler already ran (bubble order) */ }, { once: true });
    await user.click(btn);
    expect(sync).toBe(true);
  });
  it("on a phone the new code is shown and the card is NOT saved behind the person's back (the share sheet needs a fresh tap): the buttons under the code do it", async () => {
    sf.touch = true;
    const { user, dlg } = await openDetails("#UNYCSBAQPL94");
    await user.click(within(dlg).getByLabelText(/issue a new activation code/i));
    await user.click(within(dlg).getByRole("button", { name: /new code \+ download card/i }));
    await waitFor(() => expect(svc.reissueActivationCodes).toHaveBeenCalledTimes(1));
    expect(sf.saveImage).not.toHaveBeenCalled();
    expect(within(dlg).getByLabelText("New activation code").textContent).toBe("AAAA BBBB CCCC DDD0");
    await user.click(within(dlg).getByRole("button", { name: /^download card png$/i }));
    expect(sf.saveImage).toHaveBeenCalledWith(expect.any(String), "qrwith-card-UNYCSBAQPL94.png");
    await user.click(within(dlg).getByRole("button", { name: /^print card$/i }));
    expect(sf.printImage).toHaveBeenCalledTimes(1);
  });

  const printSheet = async () => { await open(); const user = userEvent.setup(); await user.click(screen.getByRole("button", { name: /print sheet/i })); const dlg = await screen.findByRole("dialog"); await waitFor(() => expect(within(dlg).getByRole("button", { name: /^print$/i }).hasAttribute("disabled")).toBe(false)); return { user, dlg }; };

  it("phone: 'Print' builds the PDF and offers it in a 'ready' dialog (the browser print dialog cannot open from there)", async () => {
    sf.touch = true;
    const { user, dlg } = await printSheet();
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => undefined);
    await user.click(within(dlg).getByRole("button", { name: /^print$/i }));
    const ready = await screen.findByRole("dialog", { name: /your file is ready/i });
    expect(within(ready).getByText("qrwith-vector-cards-unclaimed-1-last.pdf")).toBeTruthy();
    expect(buildStickerPdf).toHaveBeenCalledTimes(1);
    expect(ui.downloadBlob).not.toHaveBeenCalled(); expect(printSpy).not.toHaveBeenCalled();
    await user.click(within(ready).getByRole("button", { name: /share \/ print \/ save/i }));
    expect(sf.shareFile).toHaveBeenCalledTimes(1);
    const file = sf.shareFile.mock.calls[0][0] as File;
    expect(file.name).toBe("qrwith-vector-cards-unclaimed-1-last.pdf");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /your file is ready/i })).toBeNull()); // shared: closed
  });
  it("phone: 'Download PDF' gives the same ready dialog; Open PDF and Download work as real taps", async () => {
    sf.touch = true;
    const { user, dlg } = await printSheet();
    await user.click(within(dlg).getByRole("button", { name: /^download pdf$/i }));
    const ready = await screen.findByRole("dialog", { name: /your file is ready/i });
    await user.click(within(ready).getByRole("button", { name: /open pdf/i }));
    expect(sf.openFile).toHaveBeenCalledTimes(1);
    await user.click(within(ready).getByRole("button", { name: /^download$/i }));
    expect(sf.downloadFile).toHaveBeenCalledWith(expect.any(Blob), "qrwith-vector-cards-unclaimed-1-last.pdf");
  });
  it("phone without a share sheet: Open PDF and Download are still there", async () => {
    sf.touch = true; sf.canShare = false;
    const { user, dlg } = await printSheet();
    await user.click(within(dlg).getByRole("button", { name: /^print$/i }));
    const ready = await screen.findByRole("dialog", { name: /your file is ready/i });
    expect(within(ready).queryByRole("button", { name: /share \/ print \/ save/i })).toBeNull();
    expect(within(ready).getByRole("button", { name: /open pdf/i })).toBeTruthy(); expect(within(ready).getByRole("button", { name: /^download$/i })).toBeTruthy();
  });
  it("a cancelled share sheet keeps the ready dialog open so it can be retried", async () => {
    sf.touch = true; sf.shareFile.mockResolvedValueOnce("cancelled");
    const { user, dlg } = await printSheet();
    await user.click(within(dlg).getByRole("button", { name: /^print$/i }));
    const ready = await screen.findByRole("dialog", { name: /your file is ready/i });
    await user.click(within(ready).getByRole("button", { name: /share \/ print \/ save/i }));
    expect(screen.getByRole("dialog", { name: /your file is ready/i })).toBeTruthy();
  });
  it("on a computer nothing changes: Download PDF downloads, no ready dialog", async () => {
    const { user, dlg } = await printSheet();
    await user.click(within(dlg).getByRole("button", { name: /^download pdf$/i }));
    await waitFor(() => expect(ui.downloadBlob).toHaveBeenCalledWith("qrwith-vector-cards-unclaimed-1-last.pdf", expect.anything(), "application/pdf"));
    expect(screen.queryByRole("dialog", { name: /your file is ready/i })).toBeNull();
  });
  it("phone: Inventory Excel is offered through the same ready dialog", async () => {
    sf.touch = true; await open();
    await userEvent.setup().click(screen.getByRole("button", { name: /inventory excel/i }));
    const ready = await screen.findByRole("dialog", { name: /your file is ready/i });
    expect(within(ready).getByText("qrwith-inventory.xlsx")).toBeTruthy();
    expect(within(ready).queryByRole("button", { name: /open pdf/i })).toBeNull();
    expect(ui.downloadXlsx).not.toHaveBeenCalled();
  });
});
