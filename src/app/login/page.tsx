"use client";
import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthForm } from "@/components/forms/auth-form";
import { ConfigGate } from "@/components/layout/config-gate";
import { Logo } from "@/components/layout/logo";
import { Card } from "@/components/ui";
import { useAuth } from "@/hooks/use-auth";

export default function LoginPage() {
  return <ConfigGate><Suspense><LoginInner /></Suspense></ConfigGate>;
}

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const rawNext = params.get("next") ?? "/dashboard";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";
  const { user, loading } = useAuth();
  useEffect(() => { if (!loading && user) router.replace(next); }, [loading, user, next, router]);

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center px-4 py-8">
      <div className="mb-6 flex justify-center"><Logo /></div>
      <Card><AuthForm defaultMode="login" /></Card>
    </main>
  );
}
