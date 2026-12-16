"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button, Card } from "@/components/ui";
import { useAuth } from "@/hooks/use-auth";
import { useDash } from "@/hooks/use-dash";
import { resetPassword } from "@/lib/firebase-auth";
import { friendlyError } from "@/lib/firestore";

export default function Account() {
  const { user } = useAuth();
  const { t } = useDash();
  const [busy, setBusy] = useState(false);
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-forest">{t.account.title}</h1>
      <Card className="space-y-4">
        <div><p className="text-xs text-muted">{t.account.name}</p><p>{user?.displayName || t.account.notSet}</p></div>
        <div><p className="text-xs text-muted">{t.account.email}</p><p>{user?.email}</p></div>
        <Button variant="secondary" loading={busy} onClick={async () => { if (!user?.email) return; setBusy(true); try { await resetPassword(user.email); toast.success(t.account.resetSent); } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); } }}>{t.account.reset}</Button>
      </Card>
      <p className="text-sm text-muted">{t.account.note}</p>
    </>
  );
}
