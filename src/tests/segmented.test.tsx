// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Segmented } from "@/components/ui/segmented";
import { LangToggle } from "@/components/layout/site-chrome";
import { LangProvider } from "@/hooks/use-lang";

afterEach(cleanup);

describe("Segmented control (the pill design used for every switch)", () => {
  it("is a rounded pill; the chosen option sits on a raised white pill with the small green mark under it", () => {
    render(<Segmented ariaLabel="x" value="b" onChange={() => undefined} options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} />);
    const group = screen.getByRole("group", { name: "x" });
    expect(group.className).toMatch(/rounded-full/); expect(group.className).toMatch(/border/);
    const b = screen.getByRole("button", { name: "B" }), a = screen.getByRole("button", { name: "A" });
    expect(b.getAttribute("aria-pressed")).toBe("true"); expect(a.getAttribute("aria-pressed")).toBe("false");
    expect(b.className).toMatch(/bg-white/); expect(b.className).toMatch(/shadow/); expect(b.className).toMatch(/rounded-full/);
    expect(b.querySelector("span[aria-hidden]")).toBeTruthy();   // the mark under the selected label
    expect(a.querySelector("span[aria-hidden]")).toBeNull();
    expect(a.className).not.toMatch(/bg-white/);
  });
  it("tabs variant uses tablist / tab / aria-selected, and disabled options cannot be chosen", async () => {
    const onChange = vi.fn();
    render(<Segmented variant="tabs" value="a" onChange={onChange} options={[{ value: "a", label: "A" }, { value: "b", label: "B", disabled: true }]} />);
    expect(screen.getByRole("tablist")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "A" }).getAttribute("aria-selected")).toBe("true");
    await userEvent.setup().click(screen.getByRole("tab", { name: "B" }));
    expect(onChange).not.toHaveBeenCalled();
  });
  it("calls onChange with the option's value", async () => {
    const onChange = vi.fn();
    render(<Segmented value="a" onChange={onChange} options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "B" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });
});

describe("language switch", () => {
  it("is the same pill (EN | TR, upper case), changes the language and keeps its accessible names", async () => {
    render(<LangProvider><LangToggle /></LangProvider>); const user = userEvent.setup();
    const group = screen.getByRole("group", { name: "Language" });
    expect(group.className).toMatch(/rounded-full/);
    expect(screen.getByRole("button", { name: "en" }).className).toMatch(/uppercase/);
    await user.click(screen.getByRole("button", { name: "tr" }));
    expect(screen.getByRole("button", { name: "tr" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "tr" }).className).toMatch(/bg-white/);
    expect(localStorage.getItem("qride-lang")).toBe("tr");
  });
});
