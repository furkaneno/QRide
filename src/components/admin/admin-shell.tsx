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
      <div className="no-print min-h-[100svh]">
        <header className="no-print border-b border-forest/10 bg-white">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 pt-safe sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="flex items-center gap-4"><Logo href="/admin" /><span className="rounded-full bg-forest px-2.5 py-0.5 text-xs text-white">Admin</span></div>
            <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 text-sm font-medium" aria-label="Admin">
              {[["/admin", "Overview"], ["/admin/inventory", "Inventory"], ["/dashboard", "My dashboard"]].map(([h, l]) => <Link key={h} href={h} className={cn("shrink-0 whitespace-nowrap rounded-lg px-3 py-2 sm:py-1.5", path === h ? "bg-mint text-forest" : "text-ink hover:bg-forest/5")}>{l}</Link>)}
            </nav>
          </div>
        </header>
        <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">{children}</div>
      </div>
    </RequireAdmin>
  );
}
