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
import { useDash } from "@/hooks/use-dash";
import { cancelTransfer, startTransfer } from "@/lib/activation-service";
import { friendlyError } from "@/lib/firestore";
import { updateProfileFields } from "@/lib/qr-service";
import { profileSchema, type ProfileInput } from "@/lib/validation";
import { activateUrl } from "@/lib/utils";
import { TRANSFER_VALIDITY_DAYS } from "@/config/site";
import type { OwnedQr } from "@/types";

export default function Settings() {
  const { t } = useDash();
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-forest">{t.settings.title}</h1>
      <WithQr>{(qr) => <><ProfileForm key={qr.token + (qr.profile?.whatsappUsername ?? "")} qr={qr} /><Transfer qr={qr} /></>}</WithQr>
    </>
  );
}

function ProfileForm({ qr }: { qr: OwnedQr }) {
  const { reload } = useDashboard();
  const { t } = useDash();
  const [busy, setBusy] = useState(false);
  const p = qr.profile;
  const form = useForm<ProfileInput>({ resolver: zodResolver(profileSchema), defaultValues: { username: p?.whatsappUsername ?? "", link: p?.whatsappLink ?? "", displayName: p?.displayName ?? "", vehicleNickname: p?.vehicleNickname ?? "", description: p?.description ?? "" } });
  async function save(v: ProfileInput) {
    setBusy(true);
    try { await updateProfileFields(qr.token, v); await reload(); toast.success(t.settings.saved); }
    catch (e) { toast.error(e instanceof Error && !(e as { code?: string }).code ? e.message : friendlyError(e)); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={form.handleSubmit(save)} noValidate>
      <Card className="space-y-5">
        <ProfileFields form={form} />
        <Button type="submit" loading={busy}>{t.settings.save}</Button>
      </Card>
    </form>
  );
}

function Transfer({ qr }: { qr: OwnedQr }) {
  const { user } = useAuth();
  const { reload } = useDashboard();
  const { t, locale } = useDash();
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
    try { await cancelTransfer(qr.token, pending, user!.uid); await reload(); toast.success(t.transfer.cancelled); } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); }
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-center gap-2 text-forest"><ArrowRightLeft className="h-5 w-5" /><h2 className="text-lg font-semibold">{t.transfer.title}</h2></div>
      <p className="text-sm text-muted">{t.transfer.body}</p>
      {pending ? (
        <div className="flex flex-wrap items-center gap-3"><span className="text-sm font-medium text-amber-800">{t.transfer.pending}</span><Button variant="secondary" size="sm" loading={busy} onClick={cancel}>{t.transfer.cancel}</Button></div>
      ) : (
        <Button variant="secondary" onClick={() => setOpen(true)}>{t.transfer.start}</Button>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} title={result ? t.transfer.giveTitle : t.transfer.confirmTitle}>
        {!result ? (
          <div className="space-y-4">
            <p className="text-sm text-ink">{t.transfer.confirmBody(TRANSFER_VALIDITY_DAYS)}</p>
            <div className="flex gap-2"><Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>{t.transfer.notNow}</Button><Button className="flex-1" loading={busy} onClick={start}>{t.transfer.confirm}</Button></div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="rounded-xl bg-mint p-4 text-center font-mono text-xl font-semibold tracking-wider text-forest" translate="no">{result.code}</p>
            <p className="text-sm text-muted">{t.transfer.shown(result.expires.toLocaleDateString(locale))}</p>
            <p className="break-all font-mono text-xs" translate="no">{activateUrl(qr.token)}</p>
            <div className="grid grid-cols-2 gap-2"><CopyButton text={result.code} label={t.transfer.copyCode} /><CopyButton text={activateUrl(qr.token)} label={t.transfer.copyLink} /></div>
          </div>
        )}
      </Dialog>
    </Card>
  );
}
