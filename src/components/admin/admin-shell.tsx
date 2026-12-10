"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RequireAdmin } from "@/components/layout/guards";
import { Logo } from "@/components/layout/logo";
import { cn } from "@/lib/utils";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <RequireAdmin>
      <div className="no-print min-h-[100dvh]">
        <header className="no-print border-b border-forest/10 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
            <div className="flex items-center gap-4"><Logo href="/admin" /><span className="rounded-full bg-forest px-2.5 py-0.5 text-xs text-white">Admin</span></div>
            <nav className="flex gap-1 text-sm font-medium">
              {[["/admin", "Overview"], ["/admin/inventory", "Inventory"], ["/dashboard", "My dashboard"]].map(([h, l]) => <Link key={h} href={h} className={cn("rounded-lg px-3 py-1.5", path === h ? "bg-mint text-forest" : "text-ink hover:bg-forest/5")}>{l}</Link>)}
            </nav>
          </div>
        </header>
        <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">{children}</div>
      </div>
    </RequireAdmin>
  );
}
