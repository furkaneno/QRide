"use client";
import { useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, Power, PowerOff } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card } from "@/components/ui";
import { CopyButton } from "@/components/qr/copy-button";
import { QrImage, qrPng, qrSvg } from "@/components/qr/qr-image";
import { friendlyError } from "@/lib/firestore";
import { setOwnerStatus } from "@/lib/qr-service";
import { downloadBlob, downloadDataUrl, qrUrl } from "@/lib/utils";
import type { OwnedQr } from "@/types";
import { useDashboard } from "./provider";

export function QrCard({ qr, compact = false }: { qr: OwnedQr; compact?: boolean }) {
  const { reload } = useDashboard();
  const [busy, setBusy] = useState(false);
  const url = qrUrl(qr.token);
  const active = qr.status === "active";
  const suspended = qr.status === "suspended";

  async function toggle() {
    setBusy(true);
    try { await setOwnerStatus(qr.token, active ? "inactive" : "active"); await reload(); toast.success(active ? "QR deactivated" : "QR reactivated"); }
    catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); }
  }

  return (
    <Card className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="text-lg font-semibold text-forest">My Vehicle QR</h2><p className="text-lg text-ink" translate="no">@{qr.profile?.whatsappUsername}</p></div>
        <Badge tone={qr.status}>{qr.status === "active" ? "Active" : qr.status === "inactive" ? "Inactive" : qr.status === "suspended" ? "Suspended" : "Unclaimed"}</Badge>
      </div>
      <div className="grid gap-5 sm:grid-cols-[200px_1fr]">
        <QrImage value={url} className="mx-auto w-full max-w-[220px] border border-forest/10" />
        <div className="min-w-0 space-y-3">
          <div><p className="text-xs text-muted">QR link</p><p className="break-all font-mono text-sm" translate="no">{url}</p></div>
          {qr.activatedAt && <div><p className="text-xs text-muted">Activated</p><p className="text-sm">{qr.activatedAt.toDate().toLocaleDateString()}</p></div>}
          {suspended && <p className="text-sm text-red-700">This QR was suspended by an administrator. Contact support to restore it.</p>}
          {!compact && (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" size="sm" onClick={async () => downloadDataUrl(`qrwith-${qr.token}.png`, await qrPng(url, 1200))}><Download className="h-4 w-4" />PNG</Button>
              <Button variant="secondary" size="sm" onClick={async () => downloadBlob(`qrwith-${qr.token}.svg`, await qrSvg(url), "image/svg+xml")}><Download className="h-4 w-4" />SVG</Button>
              <CopyButton text={url} label="Copy link" size="sm" />
              <Link href={`/q/${qr.token}`} target="_blank" className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-forest/15 bg-white px-3 text-sm font-medium text-forest hover:bg-mint/60"><ExternalLink className="h-4 w-4" />Preview</Link>
            </div>
          )}
        </div>
      </div>
      {!suspended && (
        <Button variant={active ? "secondary" : "primary"} className="w-full" loading={busy} onClick={toggle}>
          {active ? <><PowerOff className="h-4 w-4" />Deactivate QR</> : <><Power className="h-4 w-4" />Reactivate QR</>}
        </Button>
      )}
    </Card>
  );
}
