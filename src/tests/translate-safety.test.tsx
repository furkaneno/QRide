// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Button } from "@/components/ui";
import { CopyButton } from "@/components/qr/copy-button";

vi.mock("@/lib/utils", async (orig) => ({ ...(await orig<typeof import("@/lib/utils")>()), copyText: async () => true }));
afterEach(cleanup);

/** What Chrome / Google Translate does to a text node: wrap it in <font> elements (and move it there). */
function simulateTranslator(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const n of nodes) {
    const font = document.createElement("font");
    n.parentNode!.replaceChild(font, n);
    font.appendChild(n);
  }
}

describe("DOM rewriting by browser translators / extensions must not crash taps", () => {
  it("sanity: a button that renders its label as a bare sibling of the spinner DOES crash (this is the old bug)", () => {
    const Bare = ({ loading }: { loading: boolean }) => <button>{loading && <i data-testid="spin" />}Hesap Oluştur</button>;
    const { container, rerender } = render(<Bare loading={false} />);
    simulateTranslator(container);
    expect(() => rerender(<Bare loading />)).toThrow();
  });
  it("Button: toggling `loading` after the label was rewritten does not throw and shows the spinner", () => {
    const { container, rerender } = render(<Button loading={false}>Hesap Oluştur</Button>);
    simulateTranslator(container);
    expect(() => rerender(<Button loading>Hesap Oluştur</Button>)).not.toThrow();
    expect(container.querySelector("svg.animate-spin")).toBeTruthy();
    expect(() => rerender(<Button loading={false}>Hesap Oluştur</Button>)).not.toThrow();
    expect(container.querySelector("svg.animate-spin")).toBeNull();
  });
  it("Button keeps its accessible name and layout wrapper (display: contents)", () => {
    render(<Button>QR&apos;ı Aktifleştir</Button>);
    const b = screen.getByRole("button", { name: "QR'ı Aktifleştir" });
    expect(b.querySelector("span.contents")).toBeTruthy();
  });
  it("CopyButton: switching icon + label after a rewrite does not throw", async () => {
    const { container } = render(<CopyButton text="x" label="Mesajı kopyala" doneLabel="Kopyalandı" />);
    simulateTranslator(container);
    const { default: userEvent } = await import("@testing-library/user-event");
    await expect(userEvent.setup().click(container.querySelector("button")!)).resolves.not.toThrow();
  });
  it("the app asks browsers NOT to auto-translate it (it has its own EN/TR switch)", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).toContain('translate="no"');
    expect(layout).toContain('google: "notranslate"');
    expect(layout).toContain("notranslate");
  });
});
