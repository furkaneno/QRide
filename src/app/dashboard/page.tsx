"use client";
import Link from "next/link";
import { Card, linkButtonClass } from "@/components/ui";
import { QrCard } from "@/components/dashboard/qr-card";
import { WithQr } from "@/components/dashboard/shell";
import { useAuth } from "@/hooks/use-auth";
import { useDash } from "@/hooks/use-dash";

export default function Overview() {
  const { user } = useAuth();
  const { t } = useDash();
  return (
    <>
      <div><h1 className="text-2xl font-semibold tracking-tight text-forest">{t.overview.hello}{user?.displayName ? `, ${user.displayName}` : ""}</h1><p className="text-sm text-muted">{t.overview.sub}</p></div>
      <WithQr>{(qr) => (
        <>
          <QrCard qr={qr} compact />
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink">{t.overview.change}</p>
            <div className="flex gap-2"><Link href="/dashboard/qr" className={linkButtonClass("secondary")}>{t.overview.downloads}</Link><Link href="/dashboard/settings" className={linkButtonClass("primary")}>{t.overview.settings}</Link></div>
          </Card>
        </>
      )}</WithQr>
    </>
  );
}
