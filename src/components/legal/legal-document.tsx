import type { ReactNode } from "react";
import type { LegalBlock, LegalDoc, LegalItem } from "@/config/legal";

/** `code` spans and e-mail addresses inside a plain string. */
function inline(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g).map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`")) return <code key={i} className="rounded bg-forest/5 px-1 py-0.5 font-mono text-[0.85em]" translate="no">{part.slice(1, -1)}</code>;
    if (/^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(part)) return <a key={i} href={`mailto:${part}`} className="text-emerald underline" translate="no">{part}</a>;
    return part;
  });
}

const Item = ({ item }: { item: LegalItem }) => (
  <li className="ml-5 list-disc leading-relaxed">{item.lead && <strong className="font-semibold text-forest">{item.lead} </strong>}{inline(item.text)}</li>
);

const Block = ({ block }: { block: LegalBlock }) =>
  "p" in block ? <p className="leading-relaxed text-ink/90">{inline(block.p)}</p> : <ul className="space-y-2 text-ink/90">{block.ul.map((it, i) => <Item key={i} item={it} />)}</ul>;

/** The full readable text of a legal document (used by the pages and by the in-form viewer). */
export function LegalDocument({ doc, headingLevel = 2 }: { doc: LegalDoc; headingLevel?: 2 | 3 }) {
  const H = (headingLevel === 2 ? "h2" : "h3") as "h2" | "h3";
  return (
    <div className="space-y-5 text-sm sm:text-base" data-legal={doc.id}>
      {doc.sections.map((s) => (
        <section key={s.heading} className="space-y-2">
          <H className="text-base font-semibold text-forest sm:text-lg">{s.heading}</H>
          {s.blocks.map((b, i) => <Block key={i} block={b} />)}
        </section>
      ))}
    </div>
  );
}
