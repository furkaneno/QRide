"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button, Card } from "@/components/ui";
import { useAuth } from "@/hooks/use-auth";
import { resetPassword } from "@/lib/firebase-auth";
import { friendlyError } from "@/lib/firestore";

export default function Account() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-forest">Account</h1>
      <Card className="space-y-4">
        <div><p className="text-xs text-muted">Name</p><p>{user?.displayName || "Not set"}</p></div>
        <div><p className="text-xs text-muted">Email (used only to sign in)</p><p>{user?.email}</p></div>
        <Button variant="secondary" loading={busy} onClick={async () => { if (!user?.email) return; setBusy(true); try { await resetPassword(user.email); toast.success("Password reset email sent"); } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); } }}>Send password reset email</Button>
      </Card>
      <p className="text-sm text-muted">We don&apos;t store phone numbers, WhatsApp passwords or messages.</p>
    </>
  );
}
