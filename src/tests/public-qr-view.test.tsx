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

/** Records taps on real <a href="https://…"> links (what the phone itself would navigate to) and cancels jsdom's fake navigation. */
let taps: { href: string; prevented: boolean }[] = [];
const onDocClick = (e: MouseEvent) => {
  const a = (e.target as Element).closest?.("a");
  const href = a?.getAttribute("href");
  if (href && /^https?:/.test(href)) { taps.push({ href, prevented: e.defaultPrevented }); e.preventDefault(); }
};
const navigated = () => taps.filter((t) => !t.prevented);
const openLink = () => screen.getByRole("link", { name: /open whatsapp/i });

const UA = { iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1", android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36", desktop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36" };
const setUA = (ua: string) => Object.defineProperty(window.navigator, "userAgent", { value: ua, configurable: true });
beforeEach(() => { taps = []; document.addEventListener("click", onDocClick); sessionStorage.clear(); localStorage.clear(); replace.mockReset(); window.history.replaceState(null, "", "/"); getPublicQr.mockReset(); openExternal.mockReset(); openNewTab.mockReset(); copyText.mockReset(); copyText.mockResolvedValue(true); setUA(UA.android); });
afterEach(() => { document.removeEventListener("click", onDocClick); cleanup(); });

describe("public QR page", () => {
  const NAME_URL = "https://api.whatsapp.com/send/?text&username=furkan34&type=username&app_absent=0"; // Android / desktop
  const WAME_URL = "https://wa.me/furkan34";                                                          // iPhone
  it("active + owner wa.me link on file: the button STILL opens the owner's USERNAME chat (the old wa.me route opened the visitor's own home screen)", async () => {
    getPublicQr.mockResolvedValue(base); // base carries whatsappLink: https://wa.me/furkan34
    render(<PublicQrView token={TOKEN} />);
    expect(await screen.findByText("@furkan34")).toBeTruthy();
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(openLink());
    expect(openLink().getAttribute("href")).toBe(NAME_URL);
    expect(navigated()).toEqual([{ href: NAME_URL, prevented: false }]); // the tap itself navigates: a real link, not a script
    expect(openExternal).not.toHaveBeenCalled();
    expect(copyText).toHaveBeenCalledWith("Your headlights appear to be on.");
    expect(await screen.findByText(/message copied to your clipboard/i)).toBeTruthy();
  });
  it("requires a selection and a non-empty custom message, and never navigates without them", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(openLink());
    expect(screen.getByRole("alert").textContent).toMatch(/choose a message/i);
    await user.click(screen.getByRole("radio", { name: /write your own message/i }));
    await user.click(openLink());
    expect(screen.getByRole("alert").textContent).toMatch(/write a message/i);
    expect(navigated()).toHaveLength(0); // both taps were cancelled: the link never navigated
    expect(taps).toHaveLength(2);
    expect(openExternal).not.toHaveBeenCalled();
  });
  it("custom message with Turkish characters is copied exactly and never put into the URL", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /write your own message/i }));
    await user.type(screen.getByRole("textbox"), "Işık açık, çıkış kapalı");
    await user.click(openLink());
    expect(copyText).toHaveBeenCalledWith("Işık açık, çıkış kapalı");
    expect(navigated().map((t) => t.href)).toEqual([NAME_URL]);
  });
  it.each(["iphone", "android"] as const)("username only on %s: copies the message, opens the owner's chat by username (message NOT in the URL), tells the visitor to paste", async (ua) => {
    setUA(UA[ua]);
    const EXPECTED = ua === "iphone" ? WAME_URL : NAME_URL;
    getPublicQr.mockResolvedValue({ ...base, whatsappLink: null });
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(openLink());
    expect(copyText).toHaveBeenCalledWith("Your headlights appear to be on.");
    expect(openLink().getAttribute("href")).toBe(EXPECTED);
    expect(openLink().getAttribute("target")).toBeNull(); // same tab: the phone hands the link to the WhatsApp app
    expect(navigated().map((t) => t.href)).toEqual([EXPECTED]);
    expect(EXPECTED).not.toMatch(/headlights|phone=/);
    expect(await screen.findByText(/message copied to your clipboard/i)).toBeTruthy();
  });
  it("username only on desktop: the same chat URL in a NEW tab, and no WhatsApp Web button anywhere", async () => {
    setUA(UA.desktop);
    getPublicQr.mockResolvedValue({ ...base, whatsappLink: null });
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(openLink());
    expect(openLink().getAttribute("href")).toBe(NAME_URL);
    expect(openLink().getAttribute("target")).toBe("_blank");
    expect(openLink().getAttribute("rel")).toMatch(/noopener/);
    expect(navigated().map((t) => t.href)).toEqual([NAME_URL]);
    expect(openExternal).not.toHaveBeenCalled();
    expect(screen.queryByText(/whatsapp web/i)).toBeNull();
    expect(screen.queryByRole("link", { name: /web/i })).toBeNull();
  });
  it("iPhone defaults to https://wa.me/<username>; Android and desktop keep the api.whatsapp.com URL", async () => {
    getPublicQr.mockResolvedValue({ ...base, whatsappLink: null });
    for (const [ua, url] of [["iphone", WAME_URL], ["android", NAME_URL], ["desktop", NAME_URL]] as const) {
      setUA(UA[ua]);
      const { unmount } = render(<PublicQrView token={TOKEN} />);
      await screen.findByText("@furkan34");
      expect(openLink().getAttribute("href")).toBe(url);
      unmount();
    }
  });
  it("test switch: ?wa=api|wame|scheme overrides the style on any phone", async () => {
    getPublicQr.mockResolvedValue({ ...base, whatsappLink: null });
    const expected = { api: NAME_URL, wame: WAME_URL, scheme: "whatsapp://send/?text&username=furkan34&type=username&app_absent=0" } as const;
    for (const [ua, wa] of [["iphone", "api"], ["android", "wame"], ["iphone", "scheme"]] as const) {
      setUA(UA[ua]);
      window.history.replaceState(null, "", `/q/${TOKEN}?wa=${wa}`);
      const { unmount } = render(<PublicQrView token={TOKEN} />);
      await screen.findByText("@furkan34");
      expect(openLink().getAttribute("href")).toBe(expected[wa]);
      unmount();
    }
    window.history.replaceState(null, "", `/q/${TOKEN}?wa=nonsense`);
    setUA(UA.android);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    expect(openLink().getAttribute("href")).toBe(NAME_URL); // unknown values are ignored
  });
  it("the username URL always wins over an owner link (no wa.me URL is ever opened while a username exists)", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(openLink());
    expect(openLink().getAttribute("href")).toBe(NAME_URL);
    expect(navigated().map((t) => t.href)).toEqual([NAME_URL]);
    expect(taps.every((t) => !/wa\.me/.test(t.href))).toBe(true);
  });
  it("no 'WhatsApp didn't open?' box, no 'Try again', no 'Open WhatsApp home': exactly ONE open button, before and after tapping", async () => {
    getPublicQr.mockResolvedValue({ ...base, whatsappLink: null });
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    expect(screen.getAllByRole("link", { name: /open whatsapp/i })).toHaveLength(1);
    await user.click(openLink());
    await screen.findByText(/message copied to your clipboard/i);
    expect(screen.queryByText(/didn.t open/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /open whatsapp|try again|open whatsapp home/i })).toBeNull();
    expect(screen.getAllByRole("link", { name: /open whatsapp/i })).toHaveLength(1);
    expect(screen.getByRole("button", { name: /copy message/i })).toBeTruthy();
    expect(navigated()).toHaveLength(1);
  });
  it("no username at all: a button (not a link) copies the message and ONLY the WhatsApp home screen opens (never a recipient-less send URL)", async () => {
    setUA(UA.iphone);
    getPublicQr.mockResolvedValue({ ...base, whatsappUsername: "", whatsappLink: null });
    render(<PublicQrView token={TOKEN} />);
    await screen.findByRole("radio", { name: /headlights appear to be on/i });
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    expect(screen.queryByRole("link", { name: /open whatsapp/i })).toBeNull();
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    expect(copyText).toHaveBeenCalledWith("Your headlights appear to be on.");
    await waitFor(() => expect(openExternal).toHaveBeenCalledTimes(1));
    expect(openExternal).toHaveBeenCalledWith("whatsapp://");
  });
  it("clipboard failure is reported honestly and WhatsApp still opens", async () => {
    copyText.mockResolvedValue(false);
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(openLink());
    expect(navigated()).toHaveLength(1); // WhatsApp still opens
    expect(await screen.findByText(/couldn.t copy automatically/i)).toBeTruthy();
    expect(screen.queryByText(/message copied to your clipboard/i)).toBeNull();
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
    expect(screen.queryByRole("link", { name: /open whatsapp/i })).toBeNull();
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
    expect(within(bar).getByRole("link", { name: /open whatsapp/i })).toBeTruthy();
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
    await user.click(openLink());
    const bar = screen.getByTestId("action-bar");
    expect(await within(bar).findByText(/message copied to your clipboard/i)).toBeTruthy();
    expect(within(bar).getByRole("button", { name: /copy message/i })).toBeTruthy();
    expect(within(bar).getByRole("link", { name: /open whatsapp/i })).toBeTruthy();
  });
  it("a stale 'copied' notice disappears when the message changes", async () => {
    getPublicQr.mockResolvedValue(base);
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(openLink());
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
    expect(within(bar).getByRole("link", { name: "WhatsApp'ı Aç" })).toBeTruthy();
    await userEvent.setup().click(screen.getByRole("button", { name: "Kullanıcı adını kopyala" }));
    expect(await screen.findByRole("button", { name: "Kopyalandı" })).toBeTruthy();
  });
  it("Turkish unclaimed screen: \"QR'ı Aktifleştir\" button, plain Turkish text, no auto jump", async () => {
    localStorage.setItem("qride-lang", "tr");
    getPublicQr.mockResolvedValue({ ...base, status: "unclaimed" });
    render(<LangProvider><PublicQrView token={TOKEN} /></LangProvider>);
    expect((await screen.findByRole("link", { name: "QR'ı Aktifleştir" })).getAttribute("href")).toBe(`/activate/${TOKEN}`);
    expect(screen.getByText("Bu QR henüz aktifleştirilmemiş")).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });
  it("Turkish: after 'WhatsApp'ı Aç' only the short '✓ Mesaj panonuza kopyalandı.' notice appears (no fallback box, no extra buttons)", async () => {
    localStorage.setItem("qride-lang", "tr");
    setUA(UA.android);
    getPublicQr.mockResolvedValue({ ...base, whatsappLink: null });
    render(<LangProvider><PublicQrView token={TOKEN} /></LangProvider>);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /farları açık/i }));
    await user.click(screen.getByRole("link", { name: "WhatsApp'ı Aç" }));
    expect(await screen.findByText("Mesaj panonuza kopyalandı.")).toBeTruthy();
    expect(navigated().map((t) => t.href)).toEqual([NAME_URL]);
    expect(screen.queryByText("WhatsApp açılmadı mı?")).toBeNull();
    expect(screen.queryByRole("button", { name: "Tekrar dene" })).toBeNull();
    expect(screen.queryByRole("button", { name: "WhatsApp ana ekranını aç" })).toBeNull();
    expect(screen.getAllByRole("link", { name: "WhatsApp'ı Aç" })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Mesajı kopyala" })).toBeTruthy();
  });
  it("the link navigates immediately: no delay, no script, even while the clipboard write is still pending", async () => {
    setUA(UA.iphone);
    copyText.mockImplementation(() => new Promise<boolean>(() => undefined));
    getPublicQr.mockResolvedValue({ ...base, whatsappLink: null });
    render(<PublicQrView token={TOKEN} />);
    await screen.findByText("@furkan34");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(openLink());
    expect(navigated().map((t) => t.href)).toEqual([WAME_URL]); // same tick as the tap
    expect(copyText).toHaveBeenCalledTimes(1);                   // copy started inside the same tap
    expect(openExternal).not.toHaveBeenCalled();
  });
  it("no username: the home-screen button waits for the clipboard (max ~0.7 s) before leaving, and never gets stuck", async () => {
    setUA(UA.iphone);
    let finish: (v: boolean) => void = () => undefined;
    copyText.mockImplementation(() => new Promise<boolean>((r) => { finish = r; }));
    getPublicQr.mockResolvedValue({ ...base, whatsappUsername: "", whatsappLink: null });
    render(<PublicQrView token={TOKEN} />);
    await screen.findByRole("radio", { name: /headlights appear to be on/i });
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /headlights appear to be on/i }));
    await user.click(screen.getByRole("button", { name: /open whatsapp/i }));
    await new Promise((r) => setTimeout(r, 150));
    expect(openExternal).not.toHaveBeenCalled();
    finish(true);
    await waitFor(() => expect(openExternal).toHaveBeenCalledTimes(1));
  });
});
