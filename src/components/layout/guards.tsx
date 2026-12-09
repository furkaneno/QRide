"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Skeleton, Card } from "@/components/ui";
import { ConfigGate } from "./config-gate";

function Loading() {
  return <div className="mx-auto max-w-3xl space-y-4 p-6"><Skeleton className="h-10 w-1/3" /><Skeleton className="h-64" /></div>;
}

export function RequireAuth({ children }: { children: React.ReactNode }) {
  return <ConfigGate><Inner>{children}</Inner></ConfigGate>;
}
function Inner({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => { if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(path)}`); }, [loading, user, router, path]);
  if (loading || !user) return <Loading />;
  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <AdminInner>{children}</AdminInner>
    </RequireAuth>
  );
}
function AdminInner({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAuth();
  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-md p-6">
        <Card className="space-y-2 text-center"><ShieldAlert className="mx-auto h-8 w-8 text-red-600" /><h1 className="text-lg font-semibold text-forest">Administrators only</h1><p className="text-sm text-muted">This account is not authorized to open the admin area.</p></Card>
      </main>
    );
  }
  return <>{children}</>;
}
