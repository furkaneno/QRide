// @vitest-environment jsdom
import { Suspense } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const auth = { user: null as null | { uid: string; email: string; displayName: string }, loading: false };
const getPublicQr = vi.fn();
const claimQr = vi.fn();
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ ...auth, isAdmin: false }) }));
vi.mock("@/lib/firebase", () => ({ isFirebaseConfigured: true, missingFirebaseKeys: [] }));
vi.mock("@/lib/firebase-auth", () => ({ signIn: vi.fn(), signUp: vi.fn(), signOut: vi.fn(), resetPassword: vi.fn() }));
vi.mock("@/lib/qr-service", () => ({ getPublicQr: (t: string) => getPublicQr(t), ensureUserDoc: vi.fn(async () => undefined) }));
vi.mock("@/lib/activation-service", async (orig) => ({ ...(await orig<typeof import("@/lib/activation-service")>()), claimQr: (a: unknown) => claimQr(a) }));

import ActivatePage from "@/app/activate/[token]/page";
import { LangProvider } from "@/hooks/use-lang";

const TOKEN = "A8X92KB7Y3MN";
// React 19 `use(promise)` needs the initial render inside async act(), otherwise Suspense never resumes in tests.
async function mount() {
  let result!: ReturnType<typeof render>;
  await act(async () => { result = render(<LangProvider><Suspense fallback={null}><ActivatePage params={Promise.resolve({ token: TOKEN })} /></Suspense></LangProvider>); });
  return result;
}

beforeEach(() => { auth.user = null; auth.loading = false; getPublicQr.mockReset(); claimQr.mockReset(); localStorage.clear(); window.history.replaceState(null, "", `/activate/${TOKEN}`); });
afterEach(cleanup);

describe("activation page", () => {
  it("signed out: account creation is inline on this page (no redirect link), starting on 'Create account'", async () => {
    getPublicQr.mockResolvedValue({ status: "unclaimed" });
    const { container } = await mount();
    expect(await screen.findByRole("heading", { name: /set up my qr/i })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /create account/i }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByLabelText(/^name$/i)).toBeTruthy();
    expect(screen.getByLabelText(/^email$/i)).toBeTruthy();
    expect(container.querySelector('a[href^="/login"]')).toBeNull();
    await userEvent.setup().click(screen.getByRole("tab", { name: /log in/i }));
    expect(screen.queryByLabelText(/^name$/i)).toBeNull();
  });
  it("shows the Turkish 'QR'ımı Tanımla' flow for Turkish visitors", async () => {
    localStorage.setItem("qride-lang", "tr");
    getPublicQr.mockResolvedValue({ status: "unclaimed" });
    await mount();
    expect(await screen.findByRole("heading", { name: /QR'ımı Tanımla/ })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /hesap oluştur/i })).toBeTruthy();
  });
  it("signed in: prefills the code from ?code= in 4-4-4-4 form, scrubs it from the URL, and completes in one flow", async () => {
    auth.user = { uid: "u1", email: "a@b.co", displayName: "Ayşe" };
    getPublicQr.mockResolvedValue({ status: "unclaimed" });
    claimQr.mockResolvedValue(undefined);
    window.history.replaceState(null, "", `/activate/${TOKEN}?code=abcd-efgh-jkmn-pqrs`);
    await mount();
    const input = (await screen.findByLabelText(/activation code/i)) as HTMLInputElement;
    expect(input.value).toBe("ABCD EFGH JKMN PQRS");
    expect(window.location.search).toBe("");
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/whatsapp username/i), "furkan34");
    await user.click(screen.getByRole("button", { name: /^activate qr$/i }));
    await waitFor(() => expect(claimQr).toHaveBeenCalledTimes(1));
    expect(claimQr.mock.calls[0][0]).toMatchObject({ token: TOKEN, code: "ABCD EFGH JKMN PQRS", uid: "u1", profile: { username: "furkan34" } });
    expect(await screen.findByRole("heading", { name: /your qr is ready/i })).toBeTruthy();
    expect(screen.getByRole("link", { name: /preview public page/i }).getAttribute("href")).toBe(`/q/${TOKEN}`);
    expect(screen.getByRole("link", { name: /open dashboard/i }).getAttribute("href")).toBe("/dashboard");
  });
  it("Turkish success message is exactly the requested wording", async () => {
    localStorage.setItem("qride-lang", "tr");
    auth.user = { uid: "u1", email: "a@b.co", displayName: "Ayşe" };
    getPublicQr.mockResolvedValue({ status: "unclaimed" });
    claimQr.mockResolvedValue(undefined);
    await mount();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/aktivasyon kodu/i), "abcdefghjkmnpqrs");
    await user.type(screen.getByLabelText(/kullanıcı adı/i), "furkan34");
    await user.click(screen.getByRole("button", { name: /QR'ı Etkinleştir/ }));
    expect(await screen.findByText(/QR'ınız hazır, güvenle kullanabilirsiniz/)).toBeTruthy();
  });
  it("typing a code with spaces, dashes and lower case is normalised as you type, capped at 16 characters", async () => {
    auth.user = { uid: "u1", email: "a@b.co", displayName: "x" };
    getPublicQr.mockResolvedValue({ status: "unclaimed" });
    await mount();
    const input = (await screen.findByLabelText(/activation code/i)) as HTMLInputElement;
    await userEvent.setup().type(input, "ab cd-ef_gh jk mnpqrstuvwx");
    expect(input.value).toBe("ABCD EFGH JKMN PQRS");
  });
  it("a refused claim never shows the success screen", async () => {
    auth.user = { uid: "u1", email: "a@b.co", displayName: "x" };
    getPublicQr.mockResolvedValue({ status: "unclaimed" });
    const { ActivationError } = await import("@/lib/activation-service");
    claimQr.mockRejectedValue(new ActivationError("raw", "denied"));
    await mount();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/activation code/i), "abcdefghjkmnpqrs");
    await user.type(screen.getByLabelText(/whatsapp username/i), "furkan34");
    await user.click(screen.getByRole("button", { name: /^activate qr$/i }));
    await waitFor(() => expect(claimQr).toHaveBeenCalled());
    expect(screen.queryByText(/your qr is ready/i)).toBeNull();
  });

  it("an ACTIVE QR opened on /activate shows 'already active' + a link to the visitor page, NOT the transfer form", async () => {
    auth.user = { uid: "u1", email: "a@b.co", displayName: "x" };
    getPublicQr.mockResolvedValue({ status: "active" });
    await mount();
    expect(await screen.findByRole("heading", { name: /already active/i })).toBeTruthy();
    expect(screen.getByRole("link", { name: /open the qr page/i }).getAttribute("href")).toBe(`/q/${TOKEN}`);
    expect(screen.queryByLabelText(/transfer code/i)).toBeNull();
  });
  it("the transfer form appears only when the buyer says they have a transfer code", async () => {
    auth.user = { uid: "u1", email: "a@b.co", displayName: "x" };
    getPublicQr.mockResolvedValue({ status: "inactive" });
    await mount();
    await userEvent.setup().click(await screen.findByRole("button", { name: /i received a transfer code/i }));
    expect(await screen.findByLabelText(/transfer code/i)).toBeTruthy();
    expect(screen.getByRole("heading", { name: /claim this transferred qr/i })).toBeTruthy();
  });
  it("a transfer link that already carries ?code= goes straight to the transfer form", async () => {
    auth.user = { uid: "u1", email: "a@b.co", displayName: "x" };
    getPublicQr.mockResolvedValue({ status: "active" });
    window.history.replaceState(null, "", `/activate/${TOKEN}?code=abcdefghjkmnpqrs`);
    await mount();
    expect(((await screen.findByLabelText(/transfer code/i)) as HTMLInputElement).value).toBe("ABCD EFGH JKMN PQRS");
  });
  it("an unclaimed QR never shows the 'already active' card", async () => {
    getPublicQr.mockResolvedValue({ status: "unclaimed" });
    await mount();
    await screen.findByRole("heading", { name: /set up my qr/i });
    expect(screen.queryByText(/already active/i)).toBeNull();
  });
  it("tolerates a lower-cased token in the activation link", async () => {
    getPublicQr.mockResolvedValue({ status: "unclaimed" });
    await act(async () => { render(<LangProvider><Suspense fallback={null}><ActivatePage params={Promise.resolve({ token: TOKEN.toLowerCase() })} /></Suspense></LangProvider>); });
    await screen.findByRole("heading", { name: /set up my qr/i });
    expect(getPublicQr).toHaveBeenCalledWith(TOKEN);
  });
});
