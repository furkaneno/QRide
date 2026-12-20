"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { HelpCircle, LayoutDashboard, LogOut, QrCode, Settings, ShieldCheck, User } from "lucide-react";
import { RequireAuth } from "@/components/layout/guards";
import { Logo } from "@/components/layout/logo";
import { LangToggle } from "@/components/layout/site-chrome";
import { Card, EmptyState, linkButtonClass, Skeleton } from "@/components/ui";
import { useAuth } from "@/hooks/use-auth";
import { useDash } from "@/hooks/use-dash";
import { signOut } from "@/lib/firebase-auth";
import { cn } from "@/lib/utils";
import { DashboardProvider, useDashboard } from "./provider";

const NAV = [
  { href: "/dashboard", key: "overview", icon: LayoutDashboard },
  { href: "/dashboard/qr", key: "myQr", icon: QrCode },
  { href: "/dashboard/settings", key: "settings", icon: Settings },
  { href: "/dashboard/account", key: "account", icon: User },
  { href: "/dashboard/help", key: "help", icon: HelpCircle },
] as const;

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return <RequireAuth><DashboardProvider><Frame>{children}</Frame></DashboardProvider></RequireAuth>;
}

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { isAdmin } = useAuth();
  const { qrs, selected, select } = useDashboard();
  const { t } = useDash();
  const logout = async () => { await signOut(); router.replace("/login"); };
  return (
    <div className="min-h-[100svh] lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="hidden border-r border-forest/10 bg-white lg:flex lg:flex-col lg:p-5">
        <Logo href="/dashboard" />
        <nav className="mt-8 flex-1 space-y-1" aria-label="Dashboard">
          {NAV.map((n) => <Link key={n.href} href={n.href} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium", path === n.href ? "bg-mint text-forest" : "text-ink hover:bg-forest/5")}><n.icon className="h-4 w-4" />{t.nav[n.key]}</Link>)}
          {isAdmin && <Link href="/admin" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-forest/5"><ShieldCheck className="h-4 w-4" />{t.nav.admin}</Link>}
        </nav>
        <div className="mb-2 px-3"><LangToggle /></div>
        <button onClick={logout} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-forest/5"><LogOut className="h-4 w-4" />{t.nav.logout}</button>
      </aside>
      <div className="min-w-0 pb-24 lg:pb-0">
        <header className="flex items-center justify-between border-b border-forest/10 bg-white px-4 py-3 pt-safe lg:hidden"><Logo href="/dashboard" /><div className="flex items-center gap-2"><LangToggle /><button onClick={logout} aria-label={t.nav.logout} className="rounded-lg p-2 text-ink"><LogOut className="h-5 w-5" /></button></div></header>
        <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-8">
          {qrs.length > 1 && (
            <label className="block text-sm"><span className="mr-2 font-medium">{t.qrPicker}</span>
              <select value={selected?.token} onChange={(e) => select(e.target.value)} className="rounded-lg border border-forest/15 bg-white px-3 py-2 text-base outline-none focus:border-emerald sm:text-sm" translate="no">
                {qrs.map((q) => <option key={q.token} value={q.token}>{q.profile?.vehicleNickname || `@${q.profile?.whatsappUsername}`} · {q.token}</option>)}
              </select>
            </label>
          )}
          {children}
        </div>
        <nav className={cn("fixed inset-x-0 bottom-0 z-30 grid border-t border-forest/10 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden", isAdmin ? "grid-cols-6" : "grid-cols-5")} aria-label="Dashboard">
          {NAV.map((n) => <Link key={n.href} href={n.href} className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px]", path === n.href ? "text-emerald" : "text-muted")}><n.icon className="h-5 w-5" />{t.navShort[n.key]}</Link>)}
          {isAdmin && <Link href="/admin" className="flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted"><ShieldCheck className="h-5 w-5" />{t.navShort.admin}</Link>}
        </nav>
      </div>
    </div>
  );
}

/** Wraps a page body: handles loading, error and "no QR yet". */
export function WithQr({ children }: { children: (qr: NonNullable<ReturnType<typeof useDashboard>["selected"]>) => React.ReactNode }) {
  const { selected, loading, error } = useDashboard();
  const { t } = useDash();
  if (loading) return <div className="space-y-4"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-72" /></div>;
  if (error) return <Card className="text-sm text-red-700">{error}</Card>;
  if (!selected) {
    return <EmptyState icon={<QrCode className="h-7 w-7" />} title={t.empty.title} body={t.empty.body}
      action={<Link href="/dashboard/help" className={linkButtonClass("secondary")}>{t.empty.action}</Link>} />;
  }
  return <>{children(selected)}</>;
}
