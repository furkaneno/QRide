"use client";
import { useEffect, useState } from "react";
import { Download, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CopyButton } from "@/components/qr/copy-button";
import { Badge, Button, Dialog, Input, Textarea } from "@/components/ui";
import { adminResetToUnclaimed, adminSetStatus, adminUpdateProfile, getQrDetails, reissueActivationCodes, saveAdminNote, setProtected, type GeneratedItem, type QrDetails } from "@/lib/admin-service";
import { friendlyError } from "@/lib/firestore";
import { displayStatus, formatSerial } from "@/lib/serial";
import { renderSticker } from "@/lib/sticker";
import { isTouchDevice, printImage, saveImage } from "@/lib/save-file";
import { qrUrl } from "@/lib/utils";
import type { QrRecord, QrStatus } from "@/types";

export interface Fresh { batchId: string; items: GeneratedItem[]; createdAt: Date }

const STATUS_LABEL: Record<string, string> = { unclaimed: "Unclaimed", active: "Active", deactivated: "Deactivated", suspended: "Suspended", code_revoked: "Code revoked" };
const TONE = { unclaimed: "unclaimed", active: "active", deactivated: "inactive", suspended: "suspended", code_revoked: "suspended" } as const;
const date = (t: { toDate(): Date } | null | undefined) => (t ? t.toDate().toLocaleString() : "-");
/** XXXX XXXX XXXX XXXX -> XXXX - XXXX - XXXX - XXXX (display only; the copied text keeps the printed format). */
const prettyCode = (c: string) => c.trim().split(/\s+/).join(" - ");
const msg = (e: unknown) => (e instanceof Error && !(e as { code?: string }).code ? e.message : friendlyError(e));

export function QrDetailDialog({ record, no, uid, onClose, onChanged, onDelete }: {
  record: QrRecord; no?: number; uid: string; onClose: () => void; onChanged: () => Promise<void> | void; onDelete: (r: QrRecord) => void;
}) {
  const [details, setDetails] = useState<QrDetails | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [status, setStatus] = useState<QrStatus>(record.status);
  const [username, setUsername] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmReissue, setConfirmReissue] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  /** A freshly issued activation code. It exists only in memory (the database keeps just a hash), so it is shown here, once, with a copy button. */
  const [issued, setIssued] = useState<string | null>(null);
  /** Shown immediately when ticked, then confirmed by the save (reverted if the save fails). */
  const [prot, setProt] = useState(record.adminProtected === true);
  const url = qrUrl(record.token);
  const ds = displayStatus(record);
  const owned = !!record.ownerId;
  const unclaimed = record.status === "unclaimed";
  /** The code to print / copy: one just issued in this window, else the admin-only readable copy (null for QRs created before it existed). */
  const storedCode = details?.adminCode ?? null;
  const currentCode = issued ?? storedCode;
  const cardCode = currentCode; // the admin always sees the real code on the card (preview and PNG), activated or not, when a readable copy exists

  useEffect(() => {
    let alive = true;
    setDetails(null); setLoadError(false);
    getQrDetails(record).then((d) => {
      if (!alive) return;
      setDetails(d); setUsername(d.profile?.whatsappUsername ?? ""); setNote(d.note);
    }).catch(() => alive && setLoadError(true));
    return () => { alive = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record.token, record.ownerId, record.status, record.activationHash]);
  useEffect(() => { setStatus(record.status); }, [record.status]);
  useEffect(() => { setIssued(null); }, [record.token]);
  useEffect(() => { setProt(record.adminProtected === true); }, [record.adminProtected, record.token]);
  useEffect(() => { try { setPreview(renderSticker({ url, token: record.token, ...(cardCode ? { code: cardCode } : {}) }, 6)); } catch { setPreview(null); } }, [url, record.token, cardCode]);

  async function run(key: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(key);
    try { await fn(); toast.success(ok); await onChanged(); } catch (e) { toast.error(msg(e)); } finally { setBusy(null); }
  }

  /**
   * One card as an image. These run STRAIGHT inside the tap (nothing is awaited before the share sheet / print dialog opens),
   * which is what iPhones and Androids require. Phones get the system share sheet (Save Image, Print, AirDrop ...).
   */
  async function saveCard(code?: string | null) {
    try {
      const r = await saveImage(renderSticker({ url, token: record.token, ...(code ? { code } : {}) }), `qrwith-card-${record.token}.png`);
      if (r === "downloaded") toast.success("Card downloaded");
    } catch { toast.error("Could not draw the card."); }
  }
  async function printCard(code?: string | null) {
    try {
      const r = await printImage(renderSticker({ url, token: record.token, ...(code ? { code } : {}) }), `qrwith-card-${record.token}.png`);
      if (r === "downloaded") toast.success("Card saved: open it from your Files / Photos to print.");
    } catch { toast.error("Could not draw the card."); }
  }

  async function issueAndDownload() {
    setBusy("issue");
    try {
      const items = await reissueActivationCodes([record], uid);
      if (!items.length) throw new Error("Only unclaimed QRs can get a new code.");
      setIssued(items[0].code);
      // Desktop: the PNG downloads at once. Phones need a fresh tap for the share sheet, so the buttons under the new code are used there.
      if (!isTouchDevice()) await saveCard(items[0].code);
      else toast.success("New code issued. Tap “Download card PNG” or “Print card” below.");
      setConfirmReissue(false);
      await onChanged();
    } catch (e) { toast.error(msg(e)); } finally { setBusy(null); }
  }

  const statusOptions: QrStatus[] = owned ? ["active", "inactive", "suspended"] : ["unclaimed", "suspended"];

  return (
    <Dialog open onClose={onClose} title={`${formatSerial(record.token)}`} wide>
      <div className="space-y-6 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={TONE[ds]}>{STATUS_LABEL[ds]}</Badge>
          {no !== undefined && <span className="rounded-full bg-forest/5 px-2.5 py-0.5 text-xs font-medium text-forest">No. {no}</span>}
          <span className="break-all font-mono text-xs text-muted" translate="no">{url}</span>
          <CopyButton text={url} label="Copy link" size="sm" />
        </div>

        {issued && (
          <div role="status" className="space-y-3 rounded-2xl border-2 border-emerald bg-mint p-4">
            <p className="font-semibold text-forest">New activation code</p>
            <p className="text-center font-mono text-2xl font-bold tracking-wider text-forest" translate="no" aria-label="New activation code">{issued}</p>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={issued} label="Copy code" doneLabel="Copied" variant="primary" />
              <Button variant="secondary" onClick={() => void saveCard(issued)}><Download className="h-4 w-4" />Download card PNG</Button>
              <Button variant="secondary" onClick={() => void printCard(issued)}><Printer className="h-4 w-4" />Print card</Button>
            </div>
            <p className="text-xs text-muted">This code is also kept in the admin-only section below, so you can look it up here again at any time.</p>
          </div>
        )}

        {!issued && <section className="space-y-2 rounded-2xl border border-forest/10 bg-mint/40 p-4" aria-label="Activation code">
          <h3 className="font-semibold text-forest">Activation code <span className="font-normal text-muted">(admin only)</span></h3>
          {loadError ? (
            <p className="text-xs text-muted">Could not load the code.</p>
          ) : !details && !issued ? (
            <p className="text-xs text-muted">…</p>
          ) : currentCode ? (
            <>
              <p className="break-all text-center font-mono text-2xl font-bold tracking-wider text-forest" translate="no" data-testid="admin-code" aria-label="Activation code">{prettyCode(currentCode)}</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <CopyButton text={currentCode} label="Copy code" doneLabel="Copied" variant="primary" size="sm" />
                {!unclaimed && <span className="text-xs text-muted">{owned ? "Already used to activate this QR." : "This QR is not currently activated."}</span>}
              </div>
            </>
          ) : (
            <p className="text-xs text-muted">{unclaimed ? "No readable copy is stored for this QR (it was created before readable codes were kept). Issue a new code on the left to get one." : "No readable copy is stored for this QR."}</p>
          )}
        </section>}

        <div className="grid gap-5 sm:grid-cols-[170px_1fr]">
          <div className="space-y-2">
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt={`Card ${formatSerial(record.token)}`} className="w-full rounded-xl border border-forest/10" />
            )}
            {/* right after a new code is issued the same two buttons are in the green code box above: show them only once */}
            {!issued && (
              <div className="grid grid-cols-2 gap-2">
                <Button size="sm" variant="secondary" className="w-full" onClick={() => void saveCard(cardCode)}><Download className="h-4 w-4" />Download card PNG</Button>
                <Button size="sm" variant="secondary" className="w-full" onClick={() => void printCard(cardCode)}><Printer className="h-4 w-4" />Print card</Button>
              </div>
            )}
            {!cardCode && <p className="text-xs text-muted">No readable activation code is stored for this QR, so the card shows a masked code area.</p>}
            {unclaimed && (
              <>
                <label className="flex items-start gap-2 text-xs text-ink"><input type="checkbox" className="mt-0.5" checked={confirmReissue} onChange={(e) => setConfirmReissue(e.target.checked)} />Issue a NEW activation code. The current code stops working.</label>
                <Button size="sm" className="w-full" disabled={!confirmReissue} loading={busy === "issue"} onClick={issueAndDownload}><Download className="h-4 w-4" />New code + download card</Button>
              </>
            )}
          </div>

          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <dt className="text-muted">Linked user</dt>
            <dd translate="no">{loadError ? "Could not load" : !details ? "…" : details.owner ? <>{details.owner.email || "(no email)"}{details.owner.displayName ? ` · ${details.owner.displayName}` : ""}<br /><span className="font-mono text-xs text-muted">{details.owner.uid}</span></> : "None"}</dd>
            <dt className="text-muted">Created</dt><dd>{date(record.createdAt)}</dd>
            <dt className="text-muted">Activated</dt><dd>{date(record.activatedAt)}</dd>
            <dt className="text-muted">Updated</dt><dd>{date(record.updatedAt)}</dd>
            <dt className="text-muted">Batch</dt><dd className="font-mono text-xs" translate="no">{record.batchId ?? "-"}</dd>
          </dl>
        </div>

        {owned && (
          <section className="space-y-3 rounded-2xl border border-forest/10 p-4">
            <h3 className="font-semibold text-forest">WhatsApp details</h3>
            <Input label="WhatsApp username" prefix="@" value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} />
            <p className="text-xs text-muted">Visitors are always sent to this username&apos;s chat.</p>
            <Button size="sm" loading={busy === "profile"} onClick={() => run("profile", () => adminUpdateProfile(record.token, { username }), "WhatsApp details saved")}>Save details</Button>
          </section>
        )}

        <section className="space-y-3 rounded-2xl border border-forest/10 p-4">
          <h3 className="font-semibold text-forest">Status</h3>
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as QrStatus)} className="h-10 rounded-xl border border-forest/15 bg-white px-3 text-base outline-none focus:border-emerald sm:text-sm">
              {statusOptions.map((s) => <option key={s} value={s}>{s === "inactive" ? "Deactivated" : s[0].toUpperCase() + s.slice(1)}</option>)}
            </select>
            <Button size="sm" disabled={status === record.status} loading={busy === "status"} onClick={() => run("status", () => adminSetStatus(record.token, status, uid), "Status updated")}>Update status</Button>
          </div>
          <label className="flex items-start gap-2 text-xs text-ink">
            <input type="checkbox" className="mt-0.5" checked={prot} disabled={busy === "protect"}
              onChange={async (e) => {
                const v = e.target.checked;
                setProt(v); setBusy("protect");
                try { await setProtected(record.token, v, uid); toast.success(v ? "Protected from bulk deletion" : "Protection removed"); await onChanged(); }
                catch (err) { setProt(!v); toast.error(msg(err)); }
                finally { setBusy(null); }
              }} />
            Protect this QR from bulk deletion (it is skipped when &quot;Keep my own and protected QRs&quot; is ticked)
          </label>
          {unclaimed && <p className="text-xs text-muted">{ds === "code_revoked" ? "This QR's activation code is revoked: it cannot be activated until a new code is issued." : "Unclaimed: waiting for its owner to activate it."}</p>}
        </section>

        <section className="space-y-3 rounded-2xl border border-forest/10 p-4">
          <h3 className="font-semibold text-forest">Admin note <span className="font-normal text-muted">(private, owners never see it)</span></h3>
          <Textarea label="Note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          <Button size="sm" variant="secondary" loading={busy === "note"} onClick={() => run("note", () => saveAdminNote(record.token, note, uid), "Note saved")}>Save note</Button>
        </section>

        <section className="space-y-3 rounded-2xl border border-red-200 bg-red-50/50 p-4">
          <h3 className="font-semibold text-red-800">Danger zone</h3>
          {owned && (
            <div className="space-y-2">
              <label className="flex items-start gap-2 text-xs text-ink"><input type="checkbox" className="mt-0.5" checked={confirmReset} onChange={(e) => setConfirmReset(e.target.checked)} />Remove the linked user and erase the WhatsApp username, link and profile. The QR becomes unclaimed and gets a new activation code.</label>
              <Button size="sm" variant="danger" disabled={!confirmReset} loading={busy === "reset"} onClick={async () => {
                setBusy("reset");
                try {
                  const code = await adminResetToUnclaimed(record, uid);
                  setIssued(code);
                  setConfirmReset(false); toast.success("QR is unclaimed again"); await onChanged();
                } catch (e) { toast.error(msg(e)); } finally { setBusy(null); }
              }}>Remove user &amp; reset to unclaimed</Button>
            </div>
          )}
          <Button size="sm" variant="danger" onClick={() => onDelete(record)}><Trash2 className="h-4 w-4" />Delete this QR…</Button>
        </section>
      </div>
    </Dialog>
  );
}
