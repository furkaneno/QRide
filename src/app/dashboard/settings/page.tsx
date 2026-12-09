"use client";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ArrowRightLeft } from "lucide-react";
import { ProfileFields } from "@/components/forms/profile-fields";
import { CopyButton } from "@/components/qr/copy-button";
import { WithQr } from "@/components/dashboard/shell";
import { useDashboard } from "@/components/dashboard/provider";
import { Button, Card, Dialog } from "@/components/ui";
import { useAuth } from "@/hooks/use-auth";
import { cancelTransfer, startTransfer } from "@/lib/activation-service";
import { friendlyError } from "@/lib/firestore";
import { updateProfileFields } from "@/lib/qr-service";
import { profileSchema, type ProfileInput } from "@/lib/validation";
import { activateUrl } from "@/lib/utils";
import { TRANSFER_VALIDITY_DAYS } from "@/config/site";
import type { OwnedQr } from "@/types";

export default function Settings() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-forest">QR Settings</h1>
      <WithQr>{(qr) => <><ProfileForm key={qr.token + (qr.profile?.whatsappUsername ?? "")} qr={qr} /><Transfer qr={qr} /></>}</WithQr>
    </>
  );
}

function ProfileForm({ qr }: { qr: OwnedQr }) {
  const { reload } = useDashboard();
  const [busy, setBusy] = useState(false);
  const p = qr.profile;
  const form = useForm<ProfileInput>({ resolver: zodResolver(profileSchema), defaultValues: { username: p?.whatsappUsername ?? "", link: p?.whatsappLink ?? "", displayName: p?.displayName ?? "", vehicleNickname: p?.vehicleNickname ?? "", description: p?.description ?? "" } });
  async function save(v: ProfileInput) {
    setBusy(true);
    try { await updateProfileFields(qr.token, v); await reload(); toast.success("Saved. Your printed QR still works."); }
    catch (e) { toast.error(e instanceof Error && !(e as { code?: string }).code ? e.message : friendlyError(e)); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={form.handleSubmit(save)} noValidate>
      <Card className="space-y-5">
        <ProfileFields form={form} />
        <Button type="submit" loading={busy}>Save changes</Button>
      </Card>
    </form>
  );
}

function Transfer({ qr }: { qr: OwnedQr }) {
  const { user } = useAuth();
  const { reload } = useDashboard();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ code: string; expires: Date } | null>(null);
  useEffect(() => { if (!open) setResult(null); }, [open]);
  if (!user || (qr.status !== "active" && qr.status !== "inactive")) return null;
  const pending = qr.pendingTransferHash;

  async function start() {
    setBusy(true);
    try { setResult(await startTransfer(qr.token, user!.uid, pending)); await reload(); } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); }
  }
  async function cancel() {
    if (!pending) return;
    setBusy(true);
    try { await cancelTransfer(qr.token, pending, user!.uid); await reload(); toast.success("Transfer cancelled"); } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); }
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-center gap-2 text-forest"><ArrowRightLeft className="h-5 w-5" /><h2 className="text-lg font-semibold">Sell or transfer your vehicle</h2></div>
      <p className="text-sm text-muted">The tag stays with the vehicle. Create a one-time transfer code for the new owner. When they claim it, your username, link and profile are erased and the QR switches to them.</p>
      {pending ? (
        <div className="flex flex-wrap items-center gap-3"><span className="text-sm font-medium text-amber-800">Transfer pending. Waiting for the new owner.</span><Button variant="secondary" size="sm" loading={busy} onClick={cancel}>Cancel transfer</Button></div>
      ) : (
        <Button variant="secondary" onClick={() => setOpen(true)}>Start transfer</Button>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} title={result ? "Give this code to the new owner" : "Confirm transfer"}>
        {!result ? (
          <div className="space-y-4">
            <p className="text-sm text-ink">You confirm that you are handing this QR to a new owner. Your details will be removed once they claim it. Valid for {TRANSFER_VALIDITY_DAYS} days.</p>
            <div className="flex gap-2"><Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>Not now</Button><Button className="flex-1" loading={busy} onClick={start}>Confirm and create code</Button></div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="rounded-xl bg-mint p-4 text-center font-mono text-xl font-semibold tracking-wider text-forest" translate="no">{result.code}</p>
            <p className="text-sm text-muted">Shown only once. The new owner opens the QR link below, signs in and enters this code. Expires {result.expires.toLocaleDateString()}.</p>
            <p className="break-all font-mono text-xs" translate="no">{activateUrl(qr.token)}</p>
            <div className="grid grid-cols-2 gap-2"><CopyButton text={result.code} label="Copy code" /><CopyButton text={activateUrl(qr.token)} label="Copy link" /></div>
          </div>
        )}
      </Dialog>
    </Card>
  );
}
