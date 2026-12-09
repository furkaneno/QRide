"use client";
import Link from "next/link";
import { Card, linkButtonClass } from "@/components/ui";
import { QrCard } from "@/components/dashboard/qr-card";
import { WithQr } from "@/components/dashboard/shell";
import { useAuth } from "@/hooks/use-auth";

export default function Overview() {
  const { user } = useAuth();
  return (
    <>
      <div><h1 className="text-2xl font-semibold tracking-tight text-forest">Hello{user?.displayName ? `, ${user.displayName}` : ""}</h1><p className="text-sm text-muted">Here is the status of your vehicle QR.</p></div>
      <WithQr>{(qr) => (
        <>
          <QrCard qr={qr} compact />
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink">Change your username or start a transfer when you sell your vehicle.</p>
            <div className="flex gap-2"><Link href="/dashboard/qr" className={linkButtonClass("secondary")}>Downloads</Link><Link href="/dashboard/settings" className={linkButtonClass("primary")}>QR settings</Link></div>
          </Card>
        </>
      )}</WithQr>
    </>
  );
}
