// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const svc = vi.hoisted(() => ({
  listQrs: vi.fn(), generateBatch: vi.fn(), adminSetStatus: vi.fn(async () => undefined), revokeActivationCode: vi.fn(async () => null),
  reissueActivationCodes: vi.fn(), deleteQrs: vi.fn(async (r: unknown[]) => r.length), deleteAllQrs: vi.fn(async () => 5), countAllQrs: vi.fn(async () => 5),
  getQrDetails: vi.fn(), adminResetToUnclaimed: vi.fn(), adminUpdateProfile: vi.fn(async () => undefined), saveAdminNote: vi.fn(async () => undefined),
}));
const ui = vi.hoisted(() => ({ downloadBlob: vi.fn(), downloadCsv: vi.fn(), downloadXlsx: vi.fn(), downloadDataUrl: vi.fn() }));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: { uid: "admin1" }, isAdmin: true, loading: false }) }));
vi.mock("@/lib/admin-service", () => svc);
vi.mock("@/lib/sticker", () => ({ renderSticker: () => "data:image/png;base64,AAAA", renderStickers: async (i: unknown[]) => i.map(() => "data:image/png;base64,AAAA"), stickerHeightMm: () => 88 }));
vi.mock("@/lib/sticker-pdf", () => ({ buildStickerPdf: vi.fn(async () => new Blob(["pdf"])) }));
vi.mock("@/lib/utils", async (orig) => ({ ...(await orig<typeof import("@/lib/utils")>()), ...ui }));

import Inventory from "@/app/admin/inventory/page";
import { buildStickerPdf } from "@/lib/sticker-pdf";

const ts = (iso: string) => ({ toDate: () => new Date(iso) });
const base = { batchId: "b1", pendingTransferHash: null, createdAt: ts("2026-12-01T10:00:00"), activatedAt: null, updatedAt: ts("2026-12-01T10:00:00") };
const R = {
  a: { ...base, token: "UNYCSBAQPL94", ownerId: null, status: "unclaimed", activationHash: "H1" },
  b: { ...base, token: "B7Y3MNA8X92K", ownerId: null, status: "unclaimed", activationHash: "H2" },
  c: { ...base, token: "C5Z8PQRSTUVW", ownerId: "u1", status: "active", activationHash: "H3", activatedAt: ts("2026-12-02T10:00:00") },
  d: { ...base, token: "D2E3F4G5H6J7", ownerId: null, status: "unclaimed", activationHash: "H4", codeRevoked: true },
  e: { ...base, token: "E9K2M3N4P5Q6", ownerId: "u2", status: "inactive", activationHash: "H5", activatedAt: ts("2026-12-02T10:00:00") },
};
const rowOf = (serial: string) => screen.getByText(serial).closest("tr")!;

beforeEach(() => {
  Object.values(svc).forEach((f) => f.mockClear()); Object.values(ui).forEach((f) => f.mockClear()); toast.error.mockClear(); toast.success.mockClear();
  svc.listQrs.mockResolvedValue(Object.values(R));
  svc.getQrDetails.mockResolvedValue({ profile: { whatsappUsername: "furkan34", whatsappLink: "https://wa.me/furkan34" }, owner: { uid: "u1", email: "can@example.com", displayName: "Can" }, note: "called on Monday" });
  svc.reissueActivationCodes.mockImplementation(async (rs: { token: string }[]) => rs.map((r, i) => ({ token: r.token, code: `AAAA BBBB CCCC DDD${i}` })));
  svc.adminResetToUnclaimed.mockResolvedValue("ZZZZ YYYY XXXX WWWW");
  vi.mocked(buildStickerPdf).mockClear();
});
afterEach(cleanup);

async function open() { render(<Inventory />); await screen.findByText("#UNYCSBAQPL94"); }

describe("inventory: serial numbers and search", () => {
  it("lists serials as #TOKEN with the admin-facing statuses", async () => {
    await open();
    expect(within(rowOf("#UNYCSBAQPL94")).getByText("Unclaimed")).toBeTruthy();
    expect(within(rowOf("#C5Z8PQRSTUVW")).getByText("Active")).toBeTruthy();
    expect(within(rowOf("#E9K2M3N4P5Q6")).getByText("Deactivated")).toBeTruthy();
    expect(within(rowOf("#D2E3F4G5H6J7")).getByText("Code revoked")).toBeTruthy();
  });
  it.each(["#UNYCSBAQPL94", "UNYCSBAQPL94", "#unycsbaqpl94", "unyc"])("search %j finds the card", async (q) => {
    await open();
    await userEvent.setup().type(screen.getByLabelText(/search serial number/i), q);
    expect(screen.getByText("#UNYCSBAQPL94")).toBeTruthy();
    expect(screen.queryByText("#C5Z8PQRSTUVW")).toBeNull();
  });
  it("warns loudly when QR codes would point at localhost", async () => {
    await open();
    expect(screen.getByRole("alert").textContent).toMatch(/only works on your own computer/i);
  });
});

describe("inventory: details / edit", () => {
  it("shows linked user, WhatsApp details, status and dates, and saves status, details and note", async () => {
    await open();
    const user = userEvent.setup();
    await user.click(within(rowOf("#C5Z8PQRSTUVW")).getByRole("button", { name: /details/i }));
    const dlg = await screen.findByRole("dialog");
    expect(await within(dlg).findByText(/can@example.com/)).toBeTruthy();
    expect(within(dlg).getByLabelText("WhatsApp username")).toHaveProperty("value", "furkan34");
    expect(within(dlg).getByLabelText("Status")).toHaveProperty("value", "active");
    expect(within(dlg).getAllByText("Active").length).toBeGreaterThan(0); // badge + option
    expect(within(dlg).getByRole("button", { name: /update status/i }).hasAttribute("disabled")).toBe(true);
    await user.selectOptions(within(dlg).getByLabelText("Status"), "suspended");
    await user.click(within(dlg).getByRole("button", { name: /update status/i }));
    await waitFor(() => expect(svc.adminSetStatus).toHaveBeenCalledWith("C5Z8PQRSTUVW", "suspended", "admin1"));
    await user.clear(within(dlg).getByLabelText("WhatsApp username")); await user.type(within(dlg).getByLabelText("WhatsApp username"), "newname");
    await user.click(within(dlg).getByRole("button", { name: /save details/i }));
    await waitFor(() => expect(svc.adminUpdateProfile).toHaveBeenCalledWith("C5Z8PQRSTUVW", { username: "newname", link: "https://wa.me/furkan34" }));
    expect(within(dlg).getByLabelText(/^note$/i)).toHaveProperty("value", "called on Monday");
    await user.click(within(dlg).getByRole("button", { name: /save note/i }));
    await waitFor(() => expect(svc.saveAdminNote).toHaveBeenCalledWith("C5Z8PQRSTUVW", "called on Monday", "admin1"));
  });
  it("removing the linked user needs an explicit tick, then shows the NEW activation code once", async () => {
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
    expect(await screen.findByText("ZZZZ YYYY XXXX WWWW")).toBeTruthy();
  });
  it("an unclaimed QR can only get its card with a NEW code after a tick; an activated QR has no 'new code' option", async () => {
    await open();
    const user = userEvent.setup();
    await user.click(within(rowOf("#UNYCSBAQPL94")).getByRole("button", { name: /details/i }));
    let dlg = await screen.findByRole("dialog");
    const go = within(dlg).getByRole("button", { name: /new code \+ download card/i });
    expect(go.hasAttribute("disabled")).toBe(true);
    await user.click(within(dlg).getByLabelText(/issue a new activation code/i));
    await user.click(go);
    await waitFor(() => expect(svc.reissueActivationCodes).toHaveBeenCalledTimes(1));
    expect(ui.downloadDataUrl).toHaveBeenCalledWith("qride-card-UNYCSBAQPL94.png", expect.any(String));
    cleanup(); await open();
    await user.click(within(rowOf("#C5Z8PQRSTUVW")).getByRole("button", { name: /details/i }));
    dlg = await screen.findByRole("dialog");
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

describe("inventory: sheet / PDF always carries a tear-off code", () => {
  it("only activated QRs selected -> refused with an explanation, nothing is reissued", async () => {
    await open();
    const user = userEvent.setup();
    await user.click(screen.getByLabelText("Select #C5Z8PQRSTUVW"));
    await user.click(screen.getByRole("button", { name: /qr sheet pdf/i }));
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/only unclaimed qrs/i));
    expect(svc.reissueActivationCodes).not.toHaveBeenCalled();
  });
  it("unclaimed rows: asks for confirmation, then issues NEW codes only for the unclaimed ones and builds the PDF", async () => {
    await open();
    const user = userEvent.setup();
    await user.click(screen.getByLabelText("Select #UNYCSBAQPL94")); await user.click(screen.getByLabelText("Select #C5Z8PQRSTUVW"));
    await user.click(screen.getByRole("button", { name: /qr sheet pdf/i }));
    const dlg = await screen.findByRole("dialog");
    expect(dlg.textContent).toMatch(/1 selected QR\(s\) are skipped/);
    const confirm = within(dlg).getByRole("button", { name: /issue codes/i });
    expect(confirm.hasAttribute("disabled")).toBe(true);
    await user.click(within(dlg).getByLabelText(/i understand/i));
    await user.click(confirm);
    await waitFor(() => expect(svc.reissueActivationCodes).toHaveBeenCalledTimes(1));
    expect((svc.reissueActivationCodes.mock.calls[0][0] as { token: string }[]).map((r) => r.token)).toEqual(["UNYCSBAQPL94"]);
    await waitFor(() => expect(buildStickerPdf).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/\d+ selected$/)).toBeNull(); // selection is cleared after the run
    expect(ui.downloadBlob).toHaveBeenCalledWith(expect.stringMatching(/^qride-cards-reissue-.*\.pdf$/), expect.anything(), "application/pdf");
    expect(await screen.findByText("AAAA BBBB CCCC DDD0")).toBeTruthy(); // the new code is shown once so it is not lost
  });
  it("with no selection it covers the unclaimed rows of the current search", async () => {
    await open();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/search serial number/i), "#UNYC");
    await user.click(screen.getByRole("button", { name: /print sheet/i }));
    const dlg = await screen.findByRole("dialog");
    expect(dlg.textContent).toMatch(/1\s*unclaimed QR\(s\)/);
  });
});

describe("inventory: deleting", () => {
  it("selected unclaimed QRs: needs the tick, not the typed word", async () => {
    await open();
    const user = userEvent.setup();
    await user.click(screen.getByLabelText("Select #UNYCSBAQPL94")); await user.click(screen.getByLabelText("Select #B7Y3MNA8X92K"));
    expect(screen.getByText("2 selected")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /delete selected/i }));
    const dlg = await screen.findByRole("dialog");
    const del = within(dlg).getByRole("button", { name: /delete permanently/i });
    expect(del.hasAttribute("disabled")).toBe(true);
    expect(within(dlg).queryByLabelText(/type delete/i)).toBeNull();
    await user.click(within(dlg).getByLabelText(/i understand/i));
    await user.click(del);
    await waitFor(() => expect(svc.deleteQrs).toHaveBeenCalledTimes(1));
    expect((svc.deleteQrs.mock.calls[0][0] as { token: string }[]).map((r) => r.token).sort()).toEqual(["B7Y3MNA8X92K", "UNYCSBAQPL94"]);
  });
  it("selection that includes a customer's QR also requires typing DELETE and says how many customers lose theirs", async () => {
    await open();
    const user = userEvent.setup();
    await user.click(screen.getByLabelText("Select #UNYCSBAQPL94")); await user.click(screen.getByLabelText("Select #C5Z8PQRSTUVW"));
    await user.click(screen.getByRole("button", { name: /delete selected/i }));
    const dlg = await screen.findByRole("dialog");
    expect(dlg.textContent).toMatch(/1\s*of them already belong to customers/);
    const del = within(dlg).getByRole("button", { name: /delete permanently/i });
    await user.click(within(dlg).getByLabelText(/i understand/i));
    expect(del.hasAttribute("disabled")).toBe(true);
    await user.type(within(dlg).getByLabelText(/type delete/i), "delet");
    expect(del.hasAttribute("disabled")).toBe(true);
    await user.type(within(dlg).getByLabelText(/type delete/i), "e");
    expect(del.hasAttribute("disabled")).toBe(false);
    await user.click(del);
    await waitFor(() => expect(svc.deleteQrs).toHaveBeenCalledTimes(1));
  });
  it("cancel never deletes", async () => {
    await open();
    const user = userEvent.setup();
    await user.click(screen.getByLabelText("Select #UNYCSBAQPL94"));
    await user.click(screen.getByRole("button", { name: /delete selected/i }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: /^cancel$/i }));
    expect(svc.deleteQrs).not.toHaveBeenCalled();
  });
  it("'Delete all QR codes' shows the real total, needs tick + DELETE, then deletes everything", async () => {
    await open();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /delete all qr codes/i }));
    const dlg = await screen.findByRole("dialog");
    expect(dlg.textContent).toMatch(/5 QR code\(s\)/);
    expect(dlg.textContent).toMatch(/includes every customer/i);
    const del = within(dlg).getByRole("button", { name: /delete permanently/i });
    await user.click(within(dlg).getByLabelText(/i understand/i));
    expect(del.hasAttribute("disabled")).toBe(true);
    await user.type(within(dlg).getByLabelText(/type delete/i), "DELETE");
    await user.click(del);
    await waitFor(() => expect(svc.deleteAllQrs).toHaveBeenCalledWith("admin1", expect.any(Function)));
    expect(svc.deleteQrs).not.toHaveBeenCalled();
  });
});
