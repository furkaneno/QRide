"use client";
import { QrCard } from "@/components/dashboard/qr-card";
import { WithQr } from "@/components/dashboard/shell";
import { useDash } from "@/hooks/use-dash";

export default function MyQr() {
  const { t } = useDash();
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-forest">{t.myQr.title}</h1>
      <WithQr>{(qr) => <QrCard qr={qr} />}</WithQr>
      <p className="text-sm text-muted">{t.myQr.note}</p>
    </>
  );
}
