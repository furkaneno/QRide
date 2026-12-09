"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { HelpCircle, LayoutDashboard, LogOut, QrCode, Settings, ShieldCheck, User } from "lucide-react";
import { RequireAuth } from "@/components/layout/guards";
import { Logo } from "@/components/layout/logo";
import { Card, EmptyState, linkButtonClass, Skeleton } from "@/components/ui";
import { useAuth } from "@/hooks/use-auth";
import { signOut } from "@/lib/firebase-auth";
import { cn } from "@/lib/utils";
import { DashboardProvider, useDashboard } from "./provider";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/qr", label: "My QR Code", icon: QrCode },
  { href: "/dashboard/settings", label: "QR Settings", icon: Settings },
  { href: "/dashboard/account", label: "Account", icon: User },
  { href: "/dashboard/help", label: "Help & Support", icon: HelpCircle },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return <RequireAuth><DashboardProvider><Frame>{children}</Frame></DashboardProvider></RequireAuth>;
}

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { isAdmin } = useAuth();
  const { qrs, selected, select } = useDashboard();
  const logout = async () => { await signOut(); router.replace("/login"); };
  return (
    <div className="min-h-[100dvh] lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="hidden border-r border-forest/10 bg-white lg:flex lg:flex-col lg:p-5">
        <Logo href="/dashboard" />
        <nav className="mt-8 flex-1 space-y-1" aria-label="Dashboard">
          {NAV.map((n) => <Link key={n.href} href={n.href} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium", path === n.href ? "bg-mint text-forest" : "text-ink hover:bg-forest/5")}><n.icon className="h-4 w-4" />{n.label}</Link>)}
          {isAdmin && <Link href="/admin" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-forest/5"><ShieldCheck className="h-4 w-4" />Admin</Link>}
        </nav>
        <button onClick={logout} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-forest/5"><LogOut className="h-4 w-4" />Logout</button>
      </aside>
      <div className="min-w-0 pb-24 lg:pb-0">
        <header className="flex items-center justify-between border-b border-forest/10 bg-white px-4 py-3 pt-safe lg:hidden"><Logo href="/dashboard" /><button onClick={logout} aria-label="Logout" className="rounded-lg p-2 text-ink"><LogOut className="h-5 w-5" /></button></header>
        <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-8">
          {qrs.length > 1 && (
            <label className="block text-sm"><span className="mr-2 font-medium">QR:</span>
              <select value={selected?.token} onChange={(e) => select(e.target.value)} className="rounded-lg border border-forest/15 bg-white px-3 py-2" translate="no">
                {qrs.map((q) => <option key={q.token} value={q.token}>{q.profile?.vehicleNickname || `@${q.profile?.whatsappUsername}`} · {q.token}</option>)}
              </select>
            </label>
          )}
          {children}
        </div>
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-forest/10 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Dashboard">
          {NAV.map((n) => <Link key={n.href} href={n.href} className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px]", path === n.href ? "text-emerald" : "text-muted")}><n.icon className="h-5 w-5" />{n.label.split(" ")[0]}</Link>)}
        </nav>
      </div>
    </div>
  );
}

/** Wraps a page body: handles loading, error and "no QR yet". */
export function WithQr({ children }: { children: (qr: NonNullable<ReturnType<typeof useDashboard>["selected"]>) => React.ReactNode }) {
  const { selected, loading, error } = useDashboard();
  if (loading) return <div className="space-y-4"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-72" /></div>;
  if (error) return <Card className="text-sm text-red-700">{error}</Card>;
  if (!selected) {
    return <EmptyState icon={<QrCode className="h-7 w-7" />} title="No QR activated yet" body="Scan the QR on your tag and enter the activation code from the insert in the box to connect it to your account."
      action={<Link href="/dashboard/help" className={linkButtonClass("secondary")}>How activation works</Link>} />;
  }
  return <>{children(selected)}</>;
}
