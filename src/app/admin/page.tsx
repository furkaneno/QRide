"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, linkButtonClass, Skeleton } from "@/components/ui";
import { friendlyError } from "@/lib/firestore";
import { getStats } from "@/lib/admin-service";

export default function AdminOverview() {
  const [s, setS] = useState<Awaited<ReturnType<typeof getStats>> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { getStats().then(setS).catch((e) => setErr(friendlyError(e))); }, []);
  const tiles: [string, number | undefined][] = [["Total QR codes", s?.total], ["Active", s?.active], ["Unclaimed", s?.unclaimed], ["Inactive", s?.inactive], ["Suspended", s?.suspended], ["Registered owners", s?.owners]];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold tracking-tight text-forest">Overview</h1><Link href="/admin/inventory" className={linkButtonClass("primary")}>Manage inventory</Link></div>
      {err && <Card className="text-sm text-red-700">{err}</Card>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {tiles.map(([label, n]) => <Card key={label} className="!p-5"><p className="text-sm text-muted">{label}</p>{n === undefined ? <Skeleton className="mt-2 h-9 w-16" /> : <p className="mt-1 text-3xl font-semibold text-forest">{n}</p>}</Card>)}
      </div>
    </>
  );
}
