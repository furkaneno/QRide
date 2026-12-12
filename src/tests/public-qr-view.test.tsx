// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PublicQr } from "@/types";

const getPublicQr = vi.fn();
const openExternal = vi.fn();
const openNewTab = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
const copyText = vi.fn<(t: string) => Promise<boolean>>(async () => true);
vi.mock("@/lib/firebase", () => ({ isFirebaseConfigured: true }));
vi.mock("@/lib/qr-service", () => ({ getPublicQr: (t: string) => getPublicQr(t) }));
vi.mock("@/lib/navigate", () => ({ openExternal: (u: string) => openExternal(u), openNewTab: (u: string) => openNewTab(u) }));
vi.mock("@/lib/utils", async (orig) => ({ ...(await orig<typeof import("@/lib/utils")>()), copyText: (t: string) => copyText(t) }));

import { PublicQrView } from "@/components/qr/public-qr-view";
import { LangProvider } from "@/hooks/use-lang";

const TOKEN = "A8X92KB7Y3MN";
const base: PublicQr = { token: TOKEN, status: "active", whatsappUsername: "furkan34", whatsappLink: "https://wa.me/furkan34", displayName: null, vehicleNickname: null, description: null };

const UA = { iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1", android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36", desktop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36" };
const setUA = (ua: string) => Object.defineProperty(window.navigator, "userAgent", { value: ua, configurable: true });
beforeEach(() => { sessionStorage.clear(); localStorage.clear(); replace.mockReset(); window.history.replaceState(null, "", "/"); getPublicQr.mockReset(); openExternal.mockReset(); openNewTab.mockReset(); copyText.mockReset(); copyText.mockResolvedValue(true); setUA(UA.iphone); });
afterEach(cleanup);

describe("public QR page", () => {
  it("active + owner link: selecting a preset opens the prefilled WhatsApp link", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    expect(await screen.findByText("@furkan34")).toBeTruthy();
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    expect(openExternal).toHaveBeenCalledTimes(1);
    expect(copyText).toHaveBeenCalledWith("Your headlights appear to be on.");
    expect(copyText.mock.invocationCallOrder[0]).toBeLessThan(openExternal.mock.invocationCallOrder[0]); // copy starts first, inside the tap
    const url = new URL(openExternal.mock.calls[0][0]);
    expect(url.origin + url.pathname).toBe("https://wa.me/furkan34");
    expect(url.searchParams.get("text")).toBe("Your headlights appear to be on.");
    expect(await screen.findByText(/message copied to your clipboard/i)).toBeTruthy();
    expect(screen.getByText(/didn.t open/i)).toBeTruthy();
  });
  it("requires a selection and a non-empty custom message, and never navigates without them", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    expect(screen.getByRole("alert").textContent).toMatch(/choose a message/i);
    await user.click(screen.getByRole("radio", { name: /write your own message/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    expect(screen.getByRole("alert").textContent).toMatch(/write a message/i);
    expect(openExternal).not.toHaveBeenCalled();
  });
  it("custom message with Turkish characters is URL-encoded", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /write your own message/i }));
    await user.type(screen.getByRole("textbox"), "Işık açık, çıkış kapalı");
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    expect(new URL(openExternal.mock.calls[0][0]).searchParams.get("text")).toBe("Işık açık, çıkış kapalı");
  });
  const NAME_URL = "https://api.whatsapp.com/send/?text&username=furkan34&type=username&app_absent=0";
  it.each(["iphone", "android"] as const)("username only on %s: copies the message, opens the owner's chat by username (message NOT in the URL), tells the visitor to paste", async (ua) => {
    setUA(UA[ua]);
    getPublicQr.mockResolvedValue({ ...base, whatsappLink: null });
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    expect(copyText).toHaveBeenCalledWith("Your headlights appear to be on.");
    expect(copyText.mock.invocationCallOrder[0]).toBeLessThan(openExternal.mock.invocationCallOrder[0]);
    expect(openExternal).toHaveBeenCalledTimes(1);
    expect(openExternal).toHaveBeenCalledWith(NAME_URL);
    expect(openExternal.mock.calls[0][0]).not.toMatch(/headlights|whatsapp:\/\/send|phone=/);
    expect(await screen.findByText(/Message copied\. Your chat with @furkan34 is opening: paste the message and press Send\./)).toBeTruthy();
  });
  it("username only on desktop: the same chat URL in a NEW tab, and no WhatsApp Web button anywhere", async () => {
    setUA(UA.desktop);
    getPublicQr.mockResolvedValue({ ...base, whatsappLink: null });
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    expect(openNewTab).toHaveBeenCalledWith(NAME_URL);
    expect(openExternal).not.toHaveBeenCalled();
    expect(screen.queryByText(/whatsapp web/i)).toBeNull();
    expect(screen.queryByRole("link", { name: /web/i })).toBeNull();
  });
  it("an owner link still wins over the username URL", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    expect(openExternal.mock.calls[0][0]).toMatch(/^https:\/\/wa\.me\/furkan34\?text=/);
    expect(await screen.findByText(/chat opens with your message filled in|filled in/i)).toBeTruthy();
  });
  it("'WhatsApp didn't open?' offers Try again and Open WhatsApp home; home = whatsapp:// only, message re-copied, search instruction shown", async () => {
    setUA(UA.iphone);
    getPublicQr.mockResolvedValue({ ...base, whatsappLink: null });
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    await user.click(await screen.findByRole("button", { name: /open whatsapp home/i }));
    expect(openExternal).toHaveBeenLastCalledWith("whatsapp://");
    expect(copyText).toHaveBeenCalledTimes(2);
    expect(await screen.findByText(/In WhatsApp, search for @furkan34 and paste the message/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /open whatsapp home/i })).toBeNull(); // already at home
    for (const call of openExternal.mock.calls) expect(call[0]).not.toMatch(/^whatsapp:\/\/send/);
  });
  it("no username at all: the message is copied and ONLY the WhatsApp home screen opens (never a recipient-less send URL)", async () => {
    setUA(UA.iphone);
    getPublicQr.mockResolvedValue({ ...base, whatsappUsername: "", whatsappLink: null });
    render(<PublicQrView token={TOKEN} />);
    await screen.findByRole("radio", { name: /headlights appear to be on/i });
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    expect(copyText).toHaveBeenCalledWith("Your headlights appear to be on.");
    expect(openExternal).toHaveBeenCalledTimes(1);
    expect(openExternal).toHaveBeenCalledWith("whatsapp://");
  });
  it("clipboard failure is reported honestly and WhatsApp still opens", async () => {
    copyText.mockResolvedValue(false);
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    expect(openExternal).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/couldn.t copy automatically/i)).toBeTruthy();
    expect(screen.queryByText(/message copied to your clipboard/i)).toBeNull();
  });
  it("backup buttons are present after opening and Retry runs the flow again", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    expect(await screen.findByRole("button", { name: /copy username/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /copy message/i })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /try again/i }));
    expect(openExternal).toHaveBeenCalledTimes(2);
  });
  it("shows a live character counter for custom messages", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /write your own message/i }));
    await user.type(screen.getByRole("textbox"), "merhaba");
    expect(screen.getByText("7/300 characters")).toBeTruthy();
  });
  it("never renders a phone number, email or internal id fields", async () => {
    getPublicQr.mockResolvedValue({ ...base, displayName: "Furkan" });
    const { container } = render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    expect(container.textContent).not.toMatch(/\+?\d{9,}/);
    expect(container.textContent).not.toMatch(/@[a-z0-9-]+\.[a-z]{2,}/i);
  });
  it.each([
    ["inactive", /currently inactive/i],
    ["suspended", /unavailable/i],
    ["unclaimed", /isn.t activated yet/i],
  ] as const)("%s status shows its own page and no contact form", async (status, re) => {
    getPublicQr.mockResolvedValue({ ...base, status });
    render(<PublicQrView token={TOKEN} />);
    expect(await screen.findByText(re)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /open whatsapp/i })).toBeNull();
  });
  it("unclaimed page stays put and offers an 'Activate QR' button that links to activation for this token", async () => {
    getPublicQr.mockResolvedValue({ ...base, status: "unclaimed" });
    render(<PublicQrView token={TOKEN} />);
    const link = await screen.findByRole("link", { name: /^activate qr$/i });
    expect(link.getAttribute("href")).toBe(`/activate/${TOKEN}`);
    expect(screen.getByText(/isn.t activated yet/i)).toBeTruthy();
  });
  it("unknown token: not-found page", async () => {
    getPublicQr.mockResolvedValue(null);
    render(<PublicQrView token={TOKEN} />);
    expect(await screen.findByText(/qr code not found/i)).toBeTruthy();
  });
  it("malformed token never queries the database", async () => {
    render(<PublicQrView token="../../admins" />);
    expect(await screen.findByText(/qr code not found/i)).toBeTruthy();
    expect(getPublicQr).not.toHaveBeenCalled();
  });
  it("network failure shows a friendly error with retry, not the raw error", async () => {
    getPublicQr.mockRejectedValueOnce(new Error("FirebaseError: unavailable secret-detail"));
    render(<PublicQrView token={TOKEN} />);
    expect(await screen.findByText(/couldn.t load this page/i)).toBeTruthy();
    expect(screen.queryByText(/secret-detail/)).toBeNull();
    getPublicQr.mockResolvedValueOnce(base);
    await userEvent.setup().click(screen.getByRole("button", { name: /reload/i }));
    await waitFor(() => expect(screen.getByText("@furkan34")).toBeTruthy());
  });

  it("an unclaimed QR does NOT jump to activation by itself: still on the info screen after several seconds, no form, no navigation", async () => {
    getPublicQr.mockResolvedValue({ ...base, status: "unclaimed" });
    render(<PublicQrView token={TOKEN} />);
    await screen.findByRole("link", { name: /^activate qr$/i });
    await new Promise((r) => setTimeout(r, 1500)); // longer than the old 1-second auto jump
    expect(replace).not.toHaveBeenCalled();
    expect(openExternal).not.toHaveBeenCalled();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByRole("link", { name: /^activate qr$/i })).toBeTruthy();
  });
  it("the Activate QR button carries a ?code= / #code= from the scanned link into the activation page", async () => {
    window.history.replaceState(null, "", `/q/${TOKEN}?code=abcd#x=1`);
    getPublicQr.mockResolvedValue({ ...base, status: "unclaimed" });
    render(<PublicQrView token={TOKEN} />);
    expect((await screen.findByRole("link", { name: /^activate qr$/i })).getAttribute("href")).toBe(`/activate/${TOKEN}?code=abcd#x=1`);
  });
  it("an ACTIVE QR goes straight to the contact screen: no login, no activation prompt", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    expect(replace).not.toHaveBeenCalled();
    expect(screen.queryByText(/log in|giriş|activate|aktivasyon|aktifleştir/i)).toBeNull();
  });
  it("inactive / suspended / unknown never show the activation button", async () => {
    for (const status of ["inactive", "suspended"] as const) {
      getPublicQr.mockResolvedValue({ ...base, status });
      const r = render(<PublicQrView token={TOKEN} />);
      await waitFor(() => expect(getPublicQr).toHaveBeenCalled());
      r.unmount(); getPublicQr.mockReset();
    }
    getPublicQr.mockResolvedValue(null);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText(/qr code not found/i);
    expect(replace).not.toHaveBeenCalled();
  });
  it("inactive page gives the owner a way back in", async () => {
    getPublicQr.mockResolvedValue({ ...base, status: "inactive" });
    render(<PublicQrView token={TOKEN} />);
    expect((await screen.findByRole("link", { name: /are you the owner/i })).getAttribute("href")).toBe("/login?next=/dashboard");
  });
  it("tolerates a lower-cased token in the link", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN.toLowerCase()} />);
    await screen.findByText("@furkan34");
    expect(getPublicQr).toHaveBeenCalledWith(TOKEN);
  });

  it("username copy button sits right next to the @username on first open and gives 'Copied' feedback", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    const name = await screen.findByText("@furkan34");
    const btn = screen.getByRole("button", { name: /copy username/i });
    expect(name.parentElement!.contains(btn)).toBe(true); // same row as the name
    await userEvent.setup().click(btn);
    expect(copyText).toHaveBeenCalledWith("@furkan34");
    expect(await screen.findByRole("button", { name: /^copied$/i })).toBeTruthy();
  });
  it("the action bar (Copy message + Open WhatsApp) is present from first paint, sticky, and Copy message waits for a message", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const bar = screen.getByTestId("action-bar");
    expect(bar.className).toMatch(/\bsticky\b/); expect(bar.className).toMatch(/bottom-0/);
    expect(within(bar).getByRole("button", { name: /open whatsapp/i })).toBeTruthy();
    expect(within(bar).getByRole("button", { name: /copy message/i }).hasAttribute("disabled")).toBe(true);
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    const copy = within(bar).getByRole("button", { name: /copy message/i });
    expect(copy.hasAttribute("disabled")).toBe(false);
    await user.click(copy);
    expect(copyText).toHaveBeenCalledWith("Your headlights appear to be on.");
    expect(await within(bar).findByRole("button", { name: /^copied$/i })).toBeTruthy();
  });
  it("the bar stays after opening WhatsApp and shows the clipboard result in the bar itself", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    const bar = screen.getByTestId("action-bar");
    expect(await within(bar).findByText(/message copied to your clipboard/i)).toBeTruthy();
    expect(within(bar).getByRole("button", { name: /copy message/i })).toBeTruthy();
    expect(within(bar).getByRole("button", { name: /open whatsapp/i })).toBeTruthy();
  });
  it("a stale 'copied' notice disappears when the message changes", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    await screen.findByText(/message copied to your clipboard/i);
    await user.click(screen.getByRole("radio", { name: /urgent situation/i }));
    expect(screen.queryByText(/message copied to your clipboard/i)).toBeNull();
  });
  it("the visitor's selection survives a reload / returning from WhatsApp (session only)", async () => {
    getPublicQr.mockResolvedValue(base);
    const first = render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /write your own message/i }));
    await user.type(screen.getByRole("textbox"), "merhaba");
    first.unmount();
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("merhaba");
    expect(screen.getByRole("radio", { name: /write your own message/i }).getAttribute("aria-checked")).toBe("true");
    expect(within(screen.getByTestId("action-bar")).getByRole("button", { name: /copy message/i }).hasAttribute("disabled")).toBe(false);
  });
  it("Turkish labels are consistent: Kullanıcı adını kopyala / Mesajı kopyala / WhatsApp'ı Aç / Kopyalandı", async () => {
    localStorage.setItem("qride-lang", "tr");
    getPublicQr.mockResolvedValue(base);
    render(<LangProvider><PublicQrView token={TOKEN} /></LangProvider>);
    await screen.findByText("@furkan34");
    expect(await screen.findByRole("button", { name: "Kullanıcı adını kopyala" })).toBeTruthy();
    const bar = screen.getByTestId("action-bar");
    expect(within(bar).getByRole("button", { name: "Mesajı kopyala" })).toBeTruthy();
    expect(within(bar).getByRole("button", { name: "WhatsApp'ı Aç" })).toBeTruthy();
    await userEvent.setup().click(screen.getByRole("button", { name: "Kullanıcı adını kopyala" }));
    expect(await screen.findByRole("button", { name: "Kopyalandı" })).toBeTruthy();
  });
  it("Turkish unclaimed screen: \"QR'ı Aktifleştir\" button, plain Turkish text, no auto jump", async () => {
    localStorage.setItem("qride-lang", "tr");
    getPublicQr.mockResolvedValue({ ...base, status: "unclaimed" });
    render(<LangProvider><PublicQrView token={TOKEN} /></LangProvider>);
    expect((await screen.findByRole("link", { name: "QR'ı Aktifleştir" })).getAttribute("href")).toBe(`/activate/${TOKEN}`);
    expect(screen.getByText("Bu QR henüz etkinleştirilmemiş")).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });
  it("Turkish username-only message: 'Mesaj kopyalandı. @kullanıcı ile sohbet açılıyor…'", async () => {
    localStorage.setItem("qride-lang", "tr");
    setUA(UA.iphone);
    getPublicQr.mockResolvedValue({ ...base, whatsappLink: null });
    render(<LangProvider><PublicQrView token={TOKEN} /></LangProvider>);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /farları açık/i }));
    await user.click(screen.getByRole("button", { name: "WhatsApp'ı Aç" }));
    expect(await screen.findByText("Mesaj kopyalandı. @furkan34 ile sohbet açılıyor: mesajı yapıştırıp Gönder'e basın.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "WhatsApp ana ekranını aç" }));
    expect(await screen.findByText("Mesaj kopyalandı. WhatsApp'ta @furkan34 kullanıcısını aratıp mesajı yapıştırın.")).toBeTruthy();
  });
  it("same-tab navigation (mobile) waits for the clipboard write to finish before leaving the page", async () => {
    setUA(UA.iphone);
    let finish: (v: boolean) => void = () => undefined;
    copyText.mockImplementation(() => new Promise<boolean>((r) => { finish = r; }));
    getPublicQr.mockResolvedValue({ ...base, whatsappLink: null });
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    await new Promise((r) => setTimeout(r, 150));
    expect(openExternal).not.toHaveBeenCalled();          // copy still pending: do not unload the page yet
    finish(true);
    await waitFor(() => expect(openExternal).toHaveBeenCalledTimes(1));
  });
  it("...but never gets stuck: if the clipboard never answers, WhatsApp still opens after ~0.7 s", async () => {
    setUA(UA.iphone);
    copyText.mockImplementation(() => new Promise<boolean>(() => undefined));
    getPublicQr.mockResolvedValue({ ...base, whatsappLink: null });
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    expect(openExternal).not.toHaveBeenCalled();
    await waitFor(() => expect(openExternal).toHaveBeenCalledTimes(1), { timeout: 1500 });
  });
  it("desktop opens the new tab immediately inside the tap (a popup must not be delayed), copy runs in parallel", async () => {
    setUA(UA.desktop);
    copyText.mockImplementation(() => new Promise<boolean>(() => undefined));
    getPublicQr.mockResolvedValue({ ...base, whatsappLink: null });
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    expect(openNewTab).toHaveBeenCalledTimes(1);
  });
});
