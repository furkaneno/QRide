"use client";
import { AlertTriangle } from "lucide-react";
import { isFirebaseConfigured, missingFirebaseKeys } from "@/lib/firebase";
import { Card } from "@/components/ui";

/** Shows a clear setup error instead of silently falling back to mock data. */
export function ConfigGate({ children }: { children: React.ReactNode }) {
  if (isFirebaseConfigured) return <>{children}</>;
  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center p-6">
      <Card className="space-y-3">
        <AlertTriangle className="h-8 w-8 text-amber-600" />
        <h1 className="text-xl font-semibold text-forest">Firebase is not configured</h1>
        <p className="text-sm text-muted">Copy <code className="rounded bg-mint px-1">.env.local.example</code> to <code className="rounded bg-mint px-1">.env.local</code>, fill in your Firebase web app values and restart <code className="rounded bg-mint px-1">npm run dev</code>.</p>
        <ul className="list-disc pl-5 text-sm text-ink">{missingFirebaseKeys.map((k) => <li key={k}><code>{k}</code></li>)}</ul>
      </Card>
    </main>
  );
}
