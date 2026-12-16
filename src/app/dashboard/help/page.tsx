"use client";
import Link from "next/link";
import { Card } from "@/components/ui";
import { useDash } from "@/hooks/use-dash";

export default function Help() {
  const { t } = useDash();
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-forest">{t.help.title}</h1>
      <div className="space-y-3">{t.help.items.map(([q, a]) => <Card key={q}><h2 className="font-semibold text-forest">{q}</h2><p className="mt-1 text-sm text-muted">{a}</p></Card>)}</div>
      <p className="text-sm text-muted">{t.help.stuck} <Link href="/contact" className="text-emerald underline">{t.help.contact}</Link>.</p>
    </>
  );
}
