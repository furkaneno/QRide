// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/lib/firebase-auth", () => ({ signIn: vi.fn(), signUp: vi.fn(), signOut: vi.fn(), resetPassword: vi.fn() }));

import { Input, Textarea } from "@/components/ui";
import { AuthForm } from "@/components/forms/auth-form";
import { LangProvider } from "@/hooks/use-lang";

afterEach(cleanup);

describe("text fields are a single clean layer", () => {
  it("Input: only the wrapper border changes on focus (no halo ring), the inner <input> has no outline", () => {
    render(<Input label="E-posta" />);
    const input = screen.getByLabelText("E-posta");
    const wrapper = input.parentElement!;
    expect(wrapper.className).toMatch(/focus-within:border-emerald/);
    expect(wrapper.className).not.toMatch(/ring/);
    expect(input.className).toMatch(/outline-none/);
    expect(input.className).toMatch(/text-base/); // 16 px: iOS must not zoom in
  });
  it("an Input with an error stays red while typing (no green over red)", () => {
    render(<Input label="X" error="bad" />);
    const wrapper = screen.getByLabelText("X").parentElement!;
    expect(wrapper.className).toMatch(/border-red-500/);
    expect(wrapper.className).not.toMatch(/focus-within:border-emerald/);
  });
  it("Textarea: border highlight only, no ring", () => {
    render(<Textarea label="Msg" />);
    const t = screen.getByLabelText("Msg");
    expect(t.className).toMatch(/focus:border-emerald/); expect(t.className).not.toMatch(/ring/); expect(t.className).toMatch(/outline-none/); expect(t.className).toMatch(/text-base/);
  });
  it("no input, textarea or select anywhere in the app draws a focus ring", () => {
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? (f === "tests" ? [] : walk(p)) : /\.tsx?$/.test(p) ? [p] : []; });
    // (the EN | TR pill buttons keep a keyboard-only ring on purpose: they are buttons, not text fields)
    const offenders = walk("src").filter((f) => !f.endsWith("segmented.tsx") && /focus(-within|-visible)?:ring/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
  it("the global focus-visible outline is skipped for text fields (it drew the second, square green box on iOS)", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const layer = css.slice(css.indexOf("@layer base"));
    expect(layer).toMatch(/:focus-visible\s*\{\s*outline: 2px solid #168B62/);
    expect(layer).toMatch(/input:not\(\[type="checkbox"\]\)[^{]*:focus-visible[^{]*,\s*textarea:focus-visible,\s*select:focus-visible\s*\{\s*outline: none/);
  });
  it("types get sensible keyboards: e-mail and passwords never auto-capitalise or auto-correct, callers can still override", () => {
    render(<><Input label="E" type="email" /><Input label="P" type="password" /><Input label="C" type="email" autoCapitalize="words" /></>);
    const e = screen.getByLabelText("E"), p = screen.getByLabelText("P");
    expect(e.getAttribute("inputmode")).toBe("email"); expect(e.getAttribute("autocapitalize")).toBe("none"); expect(e.getAttribute("autocorrect")).toBe("off"); expect(e.getAttribute("spellcheck")).toBe("false");
    expect(p.getAttribute("autocapitalize")).toBe("none"); expect(p.getAttribute("autocorrect")).toBe("off");
    expect(screen.getByLabelText("C").getAttribute("autocapitalize")).toBe("words");
  });
});

describe("account form field attributes (autofill friendly)", () => {
  it("register: name / email / new-password; login: email / current-password", async () => {
    render(<LangProvider><AuthForm defaultMode="register" /></LangProvider>);
    const user = userEvent.setup();
    const name = screen.getByLabelText(/full name/i), email = screen.getByLabelText(/^email$/i), pw = screen.getByLabelText(/^password$/i);
    expect(name.getAttribute("autocomplete")).toBe("name"); expect(name.getAttribute("name")).toBe("displayName");
    expect(email.getAttribute("autocomplete")).toBe("email"); expect(email.getAttribute("type")).toBe("email"); expect(email.getAttribute("name")).toBe("email");
    expect(pw.getAttribute("autocomplete")).toBe("new-password"); expect(pw.getAttribute("type")).toBe("password"); expect(pw.getAttribute("name")).toBe("password");
    await user.click(screen.getByRole("tab", { name: /log in/i }));
    expect(screen.getByLabelText(/^password$/i).getAttribute("autocomplete")).toBe("current-password");
    expect(screen.queryByLabelText(/full name/i)).toBeNull();
  });
});

/* ------------------------------------------------------------------------------------------------------------------ */
/* Regression: while someone types, NOTHING may change the page height or the scroll position.                         */
/* (r10 measured the keyboard with a script and resized the page while iOS animated it: the screen jumped and froze.)  */
/* ------------------------------------------------------------------------------------------------------------------ */
const sources = (): { file: string; text: string }[] => {
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? (f === "tests" ? [] : walk(p)) : /\.(tsx?|css)$/.test(p) ? [p] : []; });
  return walk("src").map((file) => ({ file, text: readFileSync(file, "utf8") }));
};
const code = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1"); // ignore comments

describe("typing never moves the page", () => {
  it("no code listens to the keyboard / visual viewport or scrolls fields into view", () => {
    for (const { file, text } of sources()) {
      const c = code(text);
      expect(c, file).not.toMatch(/visualViewport/);
      expect(c, file).not.toMatch(/scrollIntoView|\.scrollTo\(|window\.scroll\(/);
      expect(c, file).not.toMatch(/addEventListener\(\s*["'](focusin|focusout|resize)["']/);
    }
  });
  it("no CSS variable follows the keyboard and the body gets no dynamic padding", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(code(css)).not.toMatch(/--kb|visualViewport|env\(keyboard/);
    expect(code(css)).not.toMatch(/body\s*\{[^}]*padding-bottom/);
  });
  it("the root layout does not ask browsers to resize the page for the keyboard", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(code(layout)).not.toMatch(/interactiveWidget|KeyboardAssist/);
  });
  it("full-height pages use the stable viewport unit (svh): toolbars sliding in/out do not re-flow them", () => {
    for (const { file, text } of sources()) expect(code(text), file).not.toMatch(/100dvh|\d+dvh/);
  });
  it("the login and activation pages are not vertically re-centred on small screens and keep static room below the form", () => {
    for (const f of ["src/app/login/page.tsx", "src/app/activate/page.tsx", "src/app/activate/[token]/page.tsx"]) {
      const t = readFileSync(f, "utf8");
      const main = t.match(/<main className="([^"]+)"/)![1];
      expect(main, f).toMatch(/pb-\[40svh\]/);
      expect(main, f).not.toMatch(/(^|\s)justify-center/); // only from sm: upwards
    }
  });
});
