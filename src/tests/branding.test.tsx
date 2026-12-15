// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { LOGO } from "@/config/logo";

const auth = { user: null as null | { uid: string }, loading: false };
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ ...auth, isAdmin: false }) }));

import { Logo, LogoMark } from "@/components/layout/logo";
import { Landing } from "@/components/landing/landing";
import { LangProvider } from "@/hooks/use-lang";

afterEach(() => { cleanup(); localStorage.clear(); auth.user = null; });

describe("logo", () => {
  it("is a scalable SVG on a WHITE tile built from the shared geometry: 4 frame corners, bubble, 2 text lines, NO scan line", () => {
    const { container } = render(<LogoMark className="h-20 w-20" />);
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("viewBox")).toBe("0 0 192 192");
    expect(svg.getAttribute("class")).toContain("h-20");
    const paths = Array.from(svg.querySelectorAll("path")).map((p) => p.getAttribute("d"));
    for (const d of [...LOGO.brackets, LOGO.bubble, ...LOGO.lines]) expect(paths).toContain(d);
    expect(paths).toHaveLength(LOGO.brackets.length + 1 + LOGO.lines.length); // nothing under the message box any more
    expect(LOGO.brackets).toHaveLength(4);
    expect(svg.querySelector("rect")!.getAttribute("fill")).toBe("#FFFFFF"); // white background, not black
    expect(container.innerHTML).not.toContain(LOGO.dark);
    expect("underline" in LOGO).toBe(false);
  });
  it("the site is called QRwith everywhere it shows its name", () => {
    render(<Logo />);
    expect(screen.getByText("QRwith")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/QRide/);
  });
  it("keeps the brand name accessible and links home", () => {
    render(<Logo />);
    const link = screen.getByRole("link", { name: "QRwith" });
    expect(link.getAttribute("href")).toBe("/");
  });
});

async function mount() { await act(async () => { render(<LangProvider><Landing /></LangProvider>); }); }

describe("landing top-right button", () => {
  it("signed out: Log in -> /login", async () => {
    await mount();
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe("/login");
  });
  it("signed in, English: 'My account' -> /dashboard", async () => {
    auth.user = { uid: "u1" };
    await mount();
    expect(screen.getByRole("link", { name: "My account" }).getAttribute("href")).toBe("/dashboard");
    expect(screen.queryByRole("link", { name: /^(Dashboard|Panel)$/ })).toBeNull();
  });
  it("signed in, Turkish: 'Hesabım' -> /dashboard", async () => {
    localStorage.setItem("qride-lang", "tr");
    auth.user = { uid: "u1" };
    await mount();
    expect(screen.getByRole("link", { name: "Hesabım" }).getAttribute("href")).toBe("/dashboard");
    expect(screen.queryByRole("link", { name: /^(Dashboard|Panel)$/ })).toBeNull();
  });
});
