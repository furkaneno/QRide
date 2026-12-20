// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const auth = { user: { uid: "u1", email: "a@b.co", displayName: "Furkan" } as null | { uid: string; email: string; displayName: string }, isAdmin: true };
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ ...auth, loading: false }) }));
vi.mock("@/lib/firebase", () => ({ isFirebaseConfigured: true, missingFirebaseKeys: [] }));
vi.mock("@/lib/firebase-auth", () => ({ signOut: vi.fn(), resetPassword: vi.fn(), signIn: vi.fn(), signUp: vi.fn() }));
vi.mock("@/lib/qr-service", () => ({ getOwnedQrs: vi.fn(async () => []), setOwnerStatus: vi.fn(), updateProfileFields: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard", useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => <a href={href} {...r}>{children}</a> }));

import { DashboardShell } from "@/components/dashboard/shell";
import Overview from "@/app/dashboard/page";
import MyQr from "@/app/dashboard/qr/page";
import Account from "@/app/dashboard/account/page";
import Help from "@/app/dashboard/help/page";
import { LangProvider } from "@/hooks/use-lang";
import { DASH } from "@/config/dashboard-i18n";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const shape = (v: unknown): unknown => (typeof v === "function" ? "fn" : Array.isArray(v) ? v.map(shape) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])) : "str");
const shell = (page: React.ReactNode) => render(<LangProvider><DashboardShell>{page}</DashboardShell></LangProvider>);

describe("dashboard languages", () => {
  it("English and Turkish dictionaries have exactly the same keys, and every Turkish text is really translated", () => {
    expect(shape(DASH.tr)).toEqual(shape(DASH.en));
    const flat = (o: unknown, out: [string, string][] = [], path = ""): [string, string][] => {
      if (typeof o === "string") out.push([path, o]); else if (Array.isArray(o)) o.forEach((x, i) => flat(x, out, `${path}[${i}]`)); else if (o && typeof o === "object") Object.entries(o).forEach(([k, x]) => flat(x, out, `${path}.${k}`));
      return out;
    };
    const en = new Map(flat(DASH.en)), tr = flat(DASH.tr);
    const same = tr.filter(([k, v]) => en.get(k) === v && v.length > 12).map(([k]) => k);
    expect(same).toEqual([]);
  });
  it("the dashboard has an EN / TR switch (sidebar and mobile header) and starts in English", async () => {
    shell(<Overview />);
    expect(await screen.findByRole("heading", { name: /^Hello, Furkan$/ })).toBeTruthy();
    expect(screen.getAllByRole("group", { name: "Language" }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole("link", { name: "Help & Support" }).length).toBeGreaterThan(0);
  });
  it("switching to TR translates the whole shell, the page and the empty state; EN switches back", async () => {
    shell(<Overview />); const user = userEvent.setup();
    await screen.findByRole("heading", { name: /^Hello, Furkan$/ });
    await user.click(screen.getAllByRole("button", { name: "tr" })[0]);
    expect(await screen.findByRole("heading", { name: /^Merhaba, Furkan$/ })).toBeTruthy();
    for (const label of ["Genel Bakış", "QR Kodum", "QR Ayarları", "Hesap", "Yardım ve Destek", "Yönetim", "Çıkış Yap"]) expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    expect(await screen.findByText("Henüz aktifleştirilmiş QR yok")).toBeTruthy();
    expect(screen.queryByText("No QR activated yet")).toBeNull();
    await user.click(screen.getAllByRole("button", { name: "en" })[0]);
    expect(await screen.findByRole("heading", { name: /^Hello, Furkan$/ })).toBeTruthy();
    expect(screen.getAllByText("Help & Support").length).toBeGreaterThan(0);
  });
  it("admins get an Admin entry on the phone bottom bar (and in the sidebar); other users do not", async () => {
    auth.isAdmin = true;
    shell(<Overview />);
    await screen.findByRole("heading", { name: /^Hello, Furkan$/ });
    const links = screen.getAllByRole("link", { name: "Admin" });
    expect(links.length).toBe(2);                                    // sidebar (large screens) + bottom bar (phones)
    expect(links.every((a) => a.getAttribute("href") === "/admin")).toBe(true);
    const bottom = screen.getAllByRole("navigation", { name: "Dashboard" }).find((n) => n.className.includes("fixed"))!;
    expect(within(bottom).getByRole("link", { name: "Admin" })).toBeTruthy();
    expect(bottom.className).toMatch(/grid-cols-6/);
    cleanup();
    auth.isAdmin = false;
    shell(<Overview />);
    await screen.findByRole("heading", { name: /^Hello, Furkan$/ });
    expect(screen.queryByRole("link", { name: "Admin" })).toBeNull();
    const bottom2 = screen.getAllByRole("navigation", { name: "Dashboard" }).find((n) => n.className.includes("fixed"))!;
    expect(bottom2.className).toMatch(/grid-cols-5/);
    auth.isAdmin = true;
  });
  it("the Admin entry follows the language (Yönetim)", async () => {
    auth.isAdmin = true; localStorage.setItem("qride-lang", "tr");
    shell(<Overview />);
    await screen.findByRole("heading", { name: /^Merhaba, Furkan$/ });
    const bottom = screen.getAllByRole("navigation", { name: "Dashboard" }).find((n) => n.className.includes("fixed"))!;
    expect(within(bottom).getByRole("link", { name: "Yönetim" }).getAttribute("href")).toBe("/admin");
  });
  it("the choice is remembered (same storage as the rest of the site)", async () => {
    localStorage.setItem("qride-lang", "tr");
    shell(<Overview />);
    expect(await screen.findByRole("heading", { name: /^Merhaba, Furkan$/ })).toBeTruthy();
  });
  it.each([
    ["My QR Code page", <MyQr key="a" />, "QR Kodum", /PNG veya SVG dosyasını en az 3 cm/],
    ["Account page", <Account key="b" />, "Hesap", /Telefon numaralarını, WhatsApp şifrelerini veya mesajları saklamayız\./],
    ["Help page", <Help key="c" />, "Yardım ve Destek", /Hâlâ çözemediniz mi\?/],
  ])("%s is fully Turkish in TR", async (_n, page, title, text) => {
    localStorage.setItem("qride-lang", "tr");
    shell(page);
    expect(await screen.findByRole("heading", { level: 1, name: title as string })).toBeTruthy();
    expect(document.body.textContent).toMatch(text as RegExp);
  });
  it("Help page: Turkish questions, and the outdated 'add your wa.me link' advice is gone in both languages", async () => {
    localStorage.setItem("qride-lang", "tr");
    shell(<Help />);
    const main = await screen.findByRole("heading", { name: "Ziyaretçiler WhatsApp sohbetimi açamıyor" });
    expect(main).toBeTruthy();
    expect(screen.getByRole("heading", { name: "QR’ımı nasıl aktifleştiririm?" })).toBeTruthy();
    expect(within(main.closest("div") as HTMLElement).getByText(/kullanıcı adı anahtarını kapattığınızı/)).toBeTruthy();
    expect(JSON.stringify(DASH)).not.toMatch(/WhatsApp-generated link|wa\.me/);
  });
  it("Account page in TR: name label and date-free texts", async () => {
    localStorage.setItem("qride-lang", "tr");
    shell(<Account />);
    await waitFor(() => expect(screen.getByText("Ad Soyad")).toBeTruthy());
    expect(screen.getByText("E-posta (yalnızca giriş için kullanılır)")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Şifre sıfırlama e-postası gönder" })).toBeTruthy();
  });
});
