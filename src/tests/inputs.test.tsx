// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/lib/firebase-auth", () => ({ signIn: vi.fn(), signUp: vi.fn(), signOut: vi.fn(), resetPassword: vi.fn() }));

import { Input, Textarea } from "@/components/ui";
import { AuthForm } from "@/components/forms/auth-form";
import { LangProvider } from "@/hooks/use-lang";
import { KeyboardAssist, isTextEntry, keyboardHeight } from "@/components/layout/keyboard-assist";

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
    expect(css).toMatch(/--kb/); expect(css).toMatch(/padding-bottom: var\(--kb\)/); expect(css).toMatch(/scroll-padding-bottom/);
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

describe("keyboard assist", () => {
  it("keyboardHeight: a real keyboard is reported, browser toolbars and a missing visualViewport are not", () => {
    expect(keyboardHeight(800, { height: 500, offsetTop: 0 })).toBe(300);
    expect(keyboardHeight(800, { height: 450, offsetTop: 100 })).toBe(250);
    expect(keyboardHeight(800, { height: 740, offsetTop: 0 })).toBe(0);
    expect(keyboardHeight(800, null)).toBe(0);
  });
  it("isTextEntry: text fields yes, checkboxes / buttons no", () => {
    const mk = (type: string) => { const i = document.createElement("input"); i.type = type; return i; };
    for (const t of ["text", "email", "password", "search", "tel", "number"]) expect(isTextEntry(mk(t))).toBe(true);
    for (const t of ["checkbox", "radio", "submit", "button"]) expect(isTextEntry(mk(t))).toBe(false);
    expect(isTextEntry(document.createElement("textarea"))).toBe(true); expect(isTextEntry(document.createElement("select"))).toBe(true);
    expect(isTextEntry(document.createElement("div"))).toBe(false);
  });

  describe("in the page", () => {
    class FakeVV extends EventTarget { height = 800; offsetTop = 0; }
    let vv: FakeVV; const scroll = vi.fn();
    beforeEach(() => {
      vi.useFakeTimers();
      vv = new FakeVV();
      Object.defineProperty(window, "visualViewport", { configurable: true, value: vv });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
      Element.prototype.scrollIntoView = scroll; scroll.mockClear();
      document.documentElement.style.removeProperty("--kb");
    });
    afterEach(() => { vi.useRealTimers(); Object.defineProperty(window, "visualViewport", { configurable: true, value: undefined }); });
    const kb = () => document.documentElement.style.getPropertyValue("--kb");

    it("--kb follows the keyboard (opens, closes) and is removed when unmounted", () => {
      const { unmount } = render(<KeyboardAssist />);
      expect(kb()).toBe("0px");
      act(() => { vv.height = 480; vv.dispatchEvent(new Event("resize")); });
      expect(kb()).toBe("320px");
      act(() => { vv.height = 800; vv.dispatchEvent(new Event("resize")); });
      expect(kb()).toBe("0px");
      unmount();
      expect(kb()).toBe("");
    });
    it("a focused text field that sits under the keyboard is scrolled to the middle after the keyboard is up", () => {
      render(<><KeyboardAssist /><input aria-label="pw" /></>);
      const input = screen.getByLabelText("pw");
      input.getBoundingClientRect = () => ({ top: 600, bottom: 650, left: 0, right: 300, width: 300, height: 50, x: 0, y: 600, toJSON: () => ({}) });
      vv.height = 480; // keyboard open: visible area ends at 480
      input.focus();
      expect(scroll).not.toHaveBeenCalled();     // waits for the keyboard animation
      act(() => { vi.advanceTimersByTime(350); });
      expect(scroll).toHaveBeenCalledWith({ block: "center", behavior: "smooth", inline: "nearest" });
      expect(kb()).toBe("320px");
    });
    it("a field that is already comfortably visible is not moved; checkboxes never trigger it", () => {
      render(<><KeyboardAssist /><input aria-label="top" /><input type="checkbox" aria-label="box" /></>);
      const top = screen.getByLabelText("top"), box = screen.getByLabelText("box");
      top.getBoundingClientRect = () => ({ top: 120, bottom: 170, left: 0, right: 300, width: 300, height: 50, x: 0, y: 120, toJSON: () => ({}) });
      box.getBoundingClientRect = () => ({ top: 700, bottom: 720, left: 0, right: 20, width: 20, height: 20, x: 0, y: 700, toJSON: () => ({}) });
      vv.height = 480;
      top.focus(); act(() => { vi.advanceTimersByTime(350); });
      box.focus(); act(() => { vi.advanceTimersByTime(350); });
      expect(scroll).not.toHaveBeenCalled();
    });
  });
});
