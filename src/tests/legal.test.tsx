// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const fb = vi.hoisted(() => ({ signUp: vi.fn(async () => ({ uid: "u1" })), signIn: vi.fn(async () => ({})) }));
vi.mock("@/lib/firebase-auth", () => ({ signIn: fb.signIn, signUp: fb.signUp, signOut: vi.fn(), resetPassword: vi.fn() }));
vi.mock("@/lib/firebase", () => ({ isFirebaseConfigured: true, missingFirebaseKeys: [] }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`REDIRECT:${to}`); }, usePathname: () => "/", useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

import { AuthForm } from "@/components/forms/auth-form";
import { LangProvider } from "@/hooks/use-lang";
import { GIZLILIK, KVKK, LEGAL_EMAIL } from "@/config/legal";
import KvkkPage from "@/app/kvkk/page";
import GizlilikPage from "@/app/gizlilik/page";
import Privacy from "@/app/privacy/page";
import { SiteFooter } from "@/components/layout/site-chrome";

beforeEach(() => { fb.signUp.mockClear(); fb.signIn.mockClear(); localStorage.clear(); });
afterEach(cleanup);

const fill = async (user: ReturnType<typeof userEvent.setup>, tr = false) => {
  await user.type(screen.getByLabelText(tr ? "Ad Soyad" : /full name/i), "Ayşe Yılmaz");
  await user.type(screen.getByLabelText(tr ? "E-posta" : /^email$/i), "ayse@example.com");
  await user.type(screen.getByLabelText(tr ? "Şifre" : /^password$/i), "secret123");
};
const mountForm = (props: Parameters<typeof AuthForm>[0] = { defaultMode: "register" }) => render(<LangProvider><AuthForm {...props} /></LangProvider>);

describe("legal texts (exact wording, user details)", () => {
  it("KVKK names the data controller with address and e-mail, and has all 6 sections", () => {
    const text = JSON.stringify(KVKK);
    expect(KVKK.title).toBe("KVKK Aydınlatma Metni");
    expect(KVKK.sections.map((s) => s.heading)).toEqual(["1. Veri Sorumlusu", "2. İşlenen Kişisel Veriler ve Nerede Tutulduğu", "3. Kişisel Verilerin İşlenme Amaçları ve Hukuki Sebepleri", "4. Kişisel Verilerin Aktarılması", "5. Saklama Süresi ve Silme", "6. KVKK Kapsamındaki Haklarınız (Madde 11)"]);
    expect(text).toContain("Furkan Uzunabdullah / Kurucu (“QRwith”)");
    expect(text).toContain("Adres: İstanbul / Bağcılar");
    expect(text).toContain(`E-posta: ${LEGAL_EMAIL}`);
    expect(LEGAL_EMAIL).toBe("uzunabdullahfurkan34@gmail.com");
    expect(text).not.toMatch(/QRide/);
  });
  it("Gizlilik Politikası has all 5 sections and no old brand", () => {
    expect(GIZLILIK.title).toBe("Gizlilik Politikası");
    expect(GIZLILIK.sections.map((s) => s.heading)).toEqual(["1. Genel İlke", "2. Hangi Bilgileri Topluyoruz ve Nerede Tutuyoruz?", "3. Çerezler ve Yerel Depolama (Local Storage)", "4. Üçüncü Taraf Hizmetler", "5. Güvenlik ve İletişim"]);
    expect(JSON.stringify(GIZLILIK)).toContain("QRwith olarak kullanıcılarımızın telefon numarası gizliliğini korumayı temel prensip ediniyoruz.");
    expect(JSON.stringify(GIZLILIK)).not.toMatch(/QRide/);
  });
  it("/kvkk and /gizlilik pages show the full readable text (headings, bullets, mailto link)", () => {
    render(<KvkkPage />);
    expect(screen.getByRole("heading", { level: 1, name: "KVKK Aydınlatma Metni" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "6. KVKK Kapsamındaki Haklarınız (Madde 11)" })).toBeTruthy();
    expect(screen.getByText(/Kimlik ve İletişim Bilgileri \(QR Sahipleri İçin\):/)).toBeTruthy();
    expect(screen.getAllByRole("link", { name: LEGAL_EMAIL })[0].getAttribute("href")).toBe(`mailto:${LEGAL_EMAIL}`);
    expect(screen.getAllByText("users").length).toBeGreaterThan(0); // `users` collection shown as code
    cleanup();
    render(<GizlilikPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Gizlilik Politikası" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "3. Çerezler ve Yerel Depolama (Local Storage)" })).toBeTruthy();
  });
  it("the old English /privacy template is gone: it redirects to /gizlilik", () => {
    expect(() => Privacy()).toThrow("REDIRECT:/gizlilik");
  });
  it("the footer links to both written texts", () => {
    render(<SiteFooter />);
    expect(screen.getByRole("link", { name: "KVKK Aydınlatma Metni" }).getAttribute("href")).toBe("/kvkk");
    expect(screen.getByRole("link", { name: "Gizlilik Politikası" }).getAttribute("href")).toBe("/gizlilik");
  });
});

describe("account-creation consent checkbox", () => {
  it("is shown on the create-account form only, not on log in", async () => {
    mountForm({ defaultMode: "register" });
    expect(screen.getByRole("checkbox")).toBeTruthy();
    await userEvent.setup().click(screen.getByRole("tab", { name: /log in/i }));
    expect(screen.queryByRole("checkbox")).toBeNull();
    await userEvent.setup().click(screen.getByRole("tab", { name: /create account/i }));
    expect(screen.getByRole("checkbox")).toBeTruthy();
  });
  it("blocks submission while unticked and says why; nothing is sent", async () => {
    mountForm(); const user = userEvent.setup();
    await fill(user);
    await user.click(screen.getByRole("button", { name: /^create account$/i }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(/Aydınlatma Metni/);
    expect(fb.signUp).not.toHaveBeenCalled();
    expect((screen.getByRole("checkbox") as HTMLInputElement).getAttribute("aria-invalid")).toBe("true");
  });
  it("ticking the box lets the account be created and records the consent", async () => {
    const onSuccess = vi.fn();
    mountForm({ defaultMode: "register", onSuccess }); const user = userEvent.setup();
    await fill(user);
    await user.click(screen.getByRole("checkbox"));
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(screen.getByRole("button", { name: /^create account$/i }));
    await waitFor(() => expect(fb.signUp).toHaveBeenCalledTimes(1));
    expect(fb.signUp).toHaveBeenCalledWith("ayse@example.com", "secret123", "Ayşe Yılmaz", true);
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
  });
  it("'Aydınlatma Metni' and 'Gizlilik Politikası' open the full text on the spot without leaving or ticking the box", async () => {
    mountForm(); const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Aydınlatma Metni" }));
    const dlg = await screen.findByRole("dialog");
    expect(within(dlg).getByText("1. Veri Sorumlusu")).toBeTruthy();
    expect(dlg.textContent).toMatch(/Furkan Uzunabdullah \/ Kurucu/);
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(false); // reading is not consenting
    await user.click(within(dlg).getByRole("button", { name: "Kapat" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Gizlilik Politikası" }));
    const dlg2 = await screen.findByRole("dialog");
    expect(within(dlg2).getByText("1. Genel İlke")).toBeTruthy();
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(false);
    await user.click(within(dlg2).getByRole("button", { name: "Kapat" }));
    await user.click(screen.getByRole("checkbox"));            // read, then tick
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(true);
  });
  it("Turkish wording: '… Gizlilik Politikası’nı okudum, kabul ediyorum.'", async () => {
    localStorage.setItem("qride-lang", "tr");
    const { container } = mountForm(); const user = userEvent.setup();
    await waitFor(() => expect(container.textContent).toMatch(/Aydınlatma Metni ve Gizlilik Politikası’nı okudum, kabul ediyorum\./));
    await fill(user, true);
    await user.click(screen.getByRole("button", { name: "Hesap Oluştur" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Devam etmek için/);
    expect(fb.signUp).not.toHaveBeenCalled();
  });
  it("logging in never needs the box", async () => {
    mountForm({ defaultMode: "login" }); const user = userEvent.setup();
    await user.type(screen.getByLabelText(/^email$/i), "ayse@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "secret123");
    await user.click(screen.getByRole("button", { name: /^log in$/i }));
    await waitFor(() => expect(fb.signIn).toHaveBeenCalledTimes(1));
    expect(fb.signUp).not.toHaveBeenCalled();
  });
});
