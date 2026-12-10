"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Download, FileDown, Printer, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { QrDetailDialog, type Fresh } from "@/components/admin/qr-detail-dialog";
import { Badge, Button, Card, Dialog, EmptyState, Input, Skeleton } from "@/components/ui";
import { useAuth } from "@/hooks/use-auth";
import { adminSetStatus, countAllQrs, deleteAllQrs, deleteQrs, generateBatch, listQrs, reissueActivationCodes, revokeActivationCode } from "@/lib/admin-service";
import { generatedRows, inventoryRows } from "@/lib/export";
import { friendlyError } from "@/lib/firestore";
import { displayStatus, formatSerial, matchesSerial } from "@/lib/serial";
import { buildStickerPdf } from "@/lib/sticker-pdf";
import { renderStickers, stickerHeightMm, type StickerInput } from "@/lib/sticker";
import { buildXlsx } from "@/lib/xlsx";
import { downloadBlob, downloadCsv, downloadXlsx, qrUrl, siteBase, siteUrlProblem } from "@/lib/utils";
import type { QrRecord } from "@/types";

const PER_PAGE = 9;
const DELETE_WORD = "DELETE";
const LABEL = { unclaimed: "Unclaimed", active: "Active", deactivated: "Deactivated", suspended: "Suspended", code_revoked: "Code revoked" } as const;
const TONE = { unclaimed: "unclaimed", active: "active", deactivated: "inactive", suspended: "suspended", code_revoked: "suspended" } as const;

type DeleteScope = { kind: "selected"; records: QrRecord[] } | { kind: "all"; total: number };
type ReissueAsk = { mode: "pdf" | "print"; targets: QrRecord[]; skipped: number };

function BaseUrlNotice() {
  const base = siteBase();
  const problem = siteUrlProblem(base);
  return (
    <div role={problem ? "alert" : "status"} className={problem ? "rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900" : "rounded-xl bg-mint p-3 text-sm text-forest"}>
      QR codes will point to <span className="font-mono" translate="no">{base}/q/…</span>
      {problem && <p className="mt-1 font-medium">{problem === "localhost" ? "This address only works on your own computer." : "This address is not https."} Set NEXT_PUBLIC_SITE_URL to your real https domain and rebuild BEFORE generating or printing: printed QR codes cannot be changed.</p>}
    </div>
  );
}

/** Print once every sticker image in the print sheet is decoded (bounded wait). */
async function printWhenReady() {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline && !document.querySelector(".print-only img")) await sleep(50);
  while (Date.now() < deadline && Array.from(document.querySelectorAll<HTMLImageElement>(".print-only img")).some((i) => !i.complete)) await sleep(50);
  await sleep(150);
  window.print();
}

export default function Inventory() {
  const { user } = useAuth();
  const [rows, setRows] = useState<QrRecord[] | null>(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<Fresh | null>(null);
  const [progress, setProgress] = useState<{ label: string; done: number; total: number } | null>(null);
  const [sheet, setSheet] = useState<string[] | null>(null);
  const [detailToken, setDetailToken] = useState<string | null>(null);
  const [reissue, setReissue] = useState<ReissueAsk | null>(null);
  const [del, setDel] = useState<DeleteScope | null>(null);
  const [ack, setAck] = useState(false);
  const [word, setWord] = useState("");

  const load = useCallback(async () => { try { setRows(await listQrs()); } catch (e) { toast.error(friendlyError(e)); setRows([]); } }, []);
  useEffect(() => { void load(); }, [load]);
  const shown = useMemo(() => (rows ?? []).filter((r) => matchesSerial(r.token, q)), [rows, q]);
  const uid = user!.uid;
  const detail = rows?.find((r) => r.token === detailToken) ?? null;
  const allShownSelected = shown.length > 0 && shown.every((r) => sel.has(r.token));

  async function generate(n: number) {
    setBusy(true);
    try { setFresh({ ...(await generateBatch(n, uid)), createdAt: new Date() }); await load(); } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); }
  }
  async function act(fn: () => Promise<unknown>, ok: string) { try { await fn(); toast.success(ok); await load(); } catch (e) { toast.error(friendlyError(e)); } }

  async function images(inputs: StickerInput[], label: string) {
    setProgress({ label, done: 0, total: inputs.length });
    try { return await renderStickers(inputs, (done) => setProgress({ label, done, total: inputs.length })); } finally { setProgress(null); }
  }
  async function pdf(inputs: StickerInput[], name: string) {
    try {
      const imgs = await images(inputs, "Rendering cards");
      setProgress({ label: "Building PDF", done: inputs.length, total: inputs.length });
      downloadBlob(name, await buildStickerPdf(imgs, stickerHeightMm()), "application/pdf");
    } catch (e) { toast.error(e instanceof Error ? e.message : friendlyError(e)); } finally { setProgress(null); }
  }
  async function print(inputs: StickerInput[]) {
    try { setSheet(await images(inputs, "Rendering cards")); await printWhenReady(); } catch (e) { toast.error(e instanceof Error ? e.message : friendlyError(e)); }
  }
  const withCodes = (f: Fresh): StickerInput[] => f.items.map((i) => ({ url: qrUrl(i.token), token: i.token, code: i.code }));

  // ---- sheets/PDF of existing QRs: codes are stored only as hashes, so unclaimed QRs get NEW codes (after confirmation)
  function askReissue(mode: "pdf" | "print") {
    const pool = sel.size ? (rows ?? []).filter((r) => sel.has(r.token)) : shown;
    const targets = pool.filter((r) => r.status === "unclaimed");
    if (!targets.length) return toast.error("No unclaimed QRs in this selection. Only unclaimed QRs can be printed with a tear-off activation code.");
    setAck(false);
    setReissue({ mode, targets, skipped: pool.length - targets.length });
  }
  async function confirmReissue() {
    if (!reissue) return;
    setBusy(true);
    try {
      const items = await reissueActivationCodes(reissue.targets, uid);
      const f: Fresh = { batchId: `reissue-${Date.now().toString(36)}`, items, createdAt: new Date() };
      const mode = reissue.mode;
      setReissue(null); setSel(new Set()); setFresh(f); await load(); // never leave rows selected after a print/PDF run: a later "Delete selected" must not include them
      if (mode === "pdf") await pdf(withCodes(f), `qride-cards-${f.batchId}.pdf`); else await print(withCodes(f));
    } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); }
  }

  // ---- deletion
  function openDelete(scope: DeleteScope) { setAck(false); setWord(""); setDel(scope); }
  async function openDeleteAll() {
    try { openDelete({ kind: "all", total: await countAllQrs() }); } catch (e) { toast.error(friendlyError(e)); }
  }
  const delCount = del ? (del.kind === "all" ? del.total : del.records.length) : 0;
  const delCustomers = del && del.kind === "selected" ? del.records.filter((r) => r.status !== "unclaimed").length : 0;
  const needWord = del ? del.kind === "all" || delCustomers > 0 : false;
  const canDelete = !!del && ack && (!needWord || word.trim().toUpperCase() === DELETE_WORD);
  async function confirmDelete() {
    if (!del) return;
    setBusy(true);
    const total = delCount;
    try {
      const onProgress = (done: number) => setProgress({ label: "Deleting QR codes", done, total });
      setProgress({ label: "Deleting QR codes", done: 0, total });
      const n = del.kind === "all" ? await deleteAllQrs(uid, onProgress) : await deleteQrs(del.records, uid, onProgress);
      setSel(new Set()); setDel(null); setDetailToken(null);
      toast.success(`${n} QR code(s) deleted`); await load();
    } catch (e) { toast.error(friendlyError(e)); } finally { setProgress(null); setBusy(false); }
  }

  const working = progress !== null || busy;
  const toggle = (t: string) => setSel((s) => { const n = new Set(s); if (n.has(t)) n.delete(t); else n.add(t); return n; });

  return (
    <>
      <div className="no-print space-y-6">
        <div><h1 className="text-2xl font-semibold tracking-tight text-forest">QR inventory</h1><p className="text-sm text-muted">Generate cards, then download the PDF and activation-code file immediately. Codes are stored only as hashes and can&apos;t be shown again.</p></div>
        <BaseUrlNotice />
        <Card className="space-y-3">
          <h2 className="font-semibold text-forest">Generate new QR codes</h2>
          <div className="flex flex-wrap gap-2">{[1, 10, 50, 100].map((n) => <Button key={n} variant="secondary" loading={busy} disabled={working} onClick={() => generate(n)}>{n === 1 ? "1 QR" : `${n} QRs`}</Button>)}</div>
        </Card>
        {progress && <div className="rounded-xl bg-mint p-3 text-sm text-forest" role="status">{progress.label}… {progress.done}/{progress.total}</div>}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="w-full max-w-xs"><Input label="Search serial number" value={q} onChange={(e) => setQ(e.target.value)} placeholder="#UNYCSBAQPL94" autoCapitalize="characters" spellCheck={false} autoComplete="off" /></div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" disabled={!rows?.length} onClick={() => downloadXlsx("qride-inventory.xlsx", inventoryRows(rows ?? []), buildXlsx)}><Download className="h-4 w-4" />Inventory Excel</Button>
            <Button variant="secondary" size="sm" disabled={!rows?.length} onClick={() => downloadCsv("qride-inventory.csv", inventoryRows(rows ?? []))}><Download className="h-4 w-4" />CSV</Button>
            <Button variant="secondary" size="sm" disabled={!shown.length || working} onClick={() => askReissue("pdf")}><FileDown className="h-4 w-4" />QR sheet PDF</Button>
            <Button variant="secondary" size="sm" disabled={!shown.length || working} onClick={() => askReissue("print")}><Printer className="h-4 w-4" />Print sheet</Button>
          </div>
        </div>
        <p className="-mt-3 text-xs text-muted">Sheet and PDF cover the selected rows (or every row in the current search) that are still unclaimed. Each gets a NEW activation code for its tear-off strip, because existing codes are stored only as hashes.</p>

        {sel.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm text-white" role="status">
            <span>{sel.size} selected</span>
            <span className="flex gap-2">
              <Button size="sm" variant="ghost" className="text-white hover:bg-white/10" onClick={() => setSel(new Set())}>Clear</Button>
              <Button size="sm" variant="danger" onClick={() => openDelete({ kind: "selected", records: (rows ?? []).filter((r) => sel.has(r.token)) })}><Trash2 className="h-4 w-4" />Delete selected</Button>
            </span>
          </div>
        )}

        {rows === null ? <Skeleton className="h-64" /> : shown.length === 0 ? <EmptyState icon={<Search className="h-6 w-6" />} title="No QR codes" body="Generate a batch above, or adjust your search." /> : (
          <div className="overflow-x-auto rounded-2xl border border-forest/10 bg-white shadow-card">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-forest/5 text-muted"><tr>
                <th className="w-10 p-3"><input type="checkbox" aria-label="Select all shown" checked={allShownSelected} onChange={() => setSel(allShownSelected ? new Set() : new Set(shown.map((r) => r.token)))} /></th>
                <th>Serial no</th><th>Status</th><th>Created</th><th>Activated</th><th className="pr-3 text-right">Actions</th></tr></thead>
              <tbody>{shown.map((r) => {
                const ds = displayStatus(r);
                return (
                  <tr key={r.token} className="border-t border-forest/10">
                    <td className="p-3"><input type="checkbox" aria-label={`Select ${formatSerial(r.token)}`} checked={sel.has(r.token)} onChange={() => toggle(r.token)} /></td>
                    <td className="font-mono" translate="no">{formatSerial(r.token)}</td>
                    <td><Badge tone={TONE[ds]}>{LABEL[ds]}</Badge></td>
                    <td>{r.createdAt?.toDate().toLocaleDateString()}</td><td>{r.activatedAt?.toDate().toLocaleDateString() ?? "-"}</td>
                    <td className="space-x-1 whitespace-nowrap pr-3 text-right">
                      <Button size="sm" variant="secondary" onClick={() => setDetailToken(r.token)}>Details / Edit</Button>
                      {r.status === "active" && <Button size="sm" variant="ghost" onClick={() => act(() => adminSetStatus(r.token, "inactive", uid), "Deactivated")}>Deactivate</Button>}
                      {r.status === "inactive" && <Button size="sm" variant="ghost" onClick={() => act(() => adminSetStatus(r.token, "active", uid), "Reactivated")}>Reactivate</Button>}
                      {r.status === "suspended" && <Button size="sm" variant="ghost" onClick={() => act(() => adminSetStatus(r.token, r.ownerId ? "active" : "unclaimed", uid), "Restored")}>Restore</Button>}
                      {r.status !== "suspended" && r.ownerId && <Button size="sm" variant="ghost" onClick={() => act(() => adminSetStatus(r.token, "suspended", uid), "Suspended")}>Suspend</Button>}
                      {ds === "unclaimed" && <Button size="sm" variant="ghost" className="text-red-700" onClick={() => act(() => revokeActivationCode(r.token, r.activationHash, uid, false), "Code revoked. Activation with it is now refused.")}>Revoke code</Button>}
                      {ds === "code_revoked" && <Button size="sm" variant="ghost" onClick={() => act(async () => { const c = await revokeActivationCode(r.token, r.activationHash, uid, true); if (c) setFresh({ batchId: `reissue-${r.token}`, items: [{ token: r.token, code: c }], createdAt: new Date() }); }, "New code issued")}>Issue new code</Button>}
                    </td>
                  </tr>);
              })}</tbody>
            </table>
          </div>
        )}
        {rows && rows.length >= 300 && <p className="text-xs text-muted">Showing the latest 300 QRs. Search and exports cover these; &quot;Delete all&quot; covers everything.</p>}

        <Card className="space-y-2 border-red-200">
          <h2 className="font-semibold text-red-800">Delete all QR codes</h2>
          <p className="text-sm text-muted">Permanently removes every QR, its profile, notes and activation codes, including customers&apos; active QRs. Printed cards will show &quot;QR code not found&quot;.</p>
          <Button variant="danger" size="sm" disabled={working} onClick={openDeleteAll}><Trash2 className="h-4 w-4" />Delete all QR codes…</Button>
        </Card>
      </div>

      {detail && user && (
        <QrDetailDialog record={detail} uid={uid} onClose={() => setDetailToken(null)} onChanged={load}
          onFresh={(f) => { setDetailToken(null); setFresh(f); }} onDelete={(r) => { setDetailToken(null); openDelete({ kind: "selected", records: [r] }); }} />
      )}

      <Dialog open={!!fresh} onClose={() => setFresh(null)} title="Download your cards now">
        {fresh && (
          <div className="space-y-3">
            {siteUrlProblem(siteBase()) && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm font-medium text-red-900">These QR codes point to {siteBase()}, which will not work for customers. Do not print them.</p>}
            {fresh.items.length <= 5 && (
              <ul className="space-y-1 rounded-xl bg-mint p-3 font-mono text-sm" translate="no" aria-label="New activation codes">
                {fresh.items.map((i) => <li key={i.token} className="flex items-center justify-between gap-3"><span>{formatSerial(i.token)}</span><span className="font-semibold">{i.code}</span></li>)}
              </ul>
            )}
            <p className="text-sm text-muted">{fresh.items.length} card(s) ready. Activation codes exist only on this screen: they are stored as hashes and can&apos;t be shown again. Keep printed cards private until the owner tears off the code strip.</p>
            <Button className="w-full" disabled={working} onClick={() => pdf(withCodes(fresh), `qride-cards-${fresh.batchId}.pdf`)}><FileDown className="h-4 w-4" />Download card PDF ({Math.ceil(fresh.items.length / PER_PAGE)} page{fresh.items.length > PER_PAGE ? "s" : ""})</Button>
            <Button variant="secondary" className="w-full" disabled={working} onClick={() => { const f = fresh; setFresh(null); void print(withCodes(f)); }}><Printer className="h-4 w-4" />Print cards</Button>
            <Button variant="secondary" className="w-full" onClick={() => downloadXlsx(`qride-activation-codes-${fresh.batchId}.xlsx`, generatedRows(fresh.items, fresh.batchId, fresh.createdAt), buildXlsx)}><Download className="h-4 w-4" />Activation codes (Excel .xlsx)</Button>
            <Button variant="ghost" className="w-full" onClick={() => downloadCsv(`qride-activation-codes-${fresh.batchId}.csv`, generatedRows(fresh.items, fresh.batchId, fresh.createdAt))}>Same data as CSV (UTF-8, ;)</Button>
          </div>
        )}
      </Dialog>

      <Dialog open={!!reissue} onClose={() => setReissue(null)} title="Issue new activation codes?">
        {reissue && (
          <div className="space-y-4 text-sm">
            <p><strong>{reissue.targets.length}</strong> unclaimed QR(s) will get a <strong>new activation code</strong> for the tear-off strip. Their current codes are revoked immediately, so any card already printed with an old code will be refused at activation.</p>
            {reissue.skipped > 0 && <p className="rounded-lg bg-amber-50 p-2 text-amber-900">{reissue.skipped} selected QR(s) are skipped: only unclaimed QRs can carry a tear-off code.</p>}
            <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={ack} onChange={(e) => setAck(e.target.checked)} />I understand the old codes stop working.</label>
            <div className="flex gap-2"><Button variant="secondary" className="flex-1" onClick={() => setReissue(null)}>Cancel</Button><Button className="flex-1" disabled={!ack} loading={busy} onClick={confirmReissue}>Issue codes &amp; continue</Button></div>
          </div>
        )}
      </Dialog>

      <Dialog open={!!del} onClose={() => !busy && setDel(null)} title={del?.kind === "all" ? "Delete ALL QR codes" : `Delete ${delCount} QR code${delCount === 1 ? "" : "s"}`}>
        {del && (
          <div className="space-y-4 text-sm">
            <p className="rounded-lg bg-red-50 p-3 font-medium text-red-900">This cannot be undone. {delCount} QR code(s), their profiles, notes and activation codes will be permanently deleted. Printed cards of these QRs will show &quot;QR code not found&quot;.</p>
            {del.kind === "selected" && delCustomers > 0 && <p className="rounded-lg bg-amber-50 p-3 text-amber-900"><strong>{delCustomers}</strong> of them already belong to customers (active, deactivated or suspended). Those customers lose their QR.</p>}
            {del.kind === "all" && <p className="rounded-lg bg-amber-50 p-3 text-amber-900">This includes every customer&apos;s active QR.</p>}
            <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={ack} onChange={(e) => setAck(e.target.checked)} />I understand and want to permanently delete {delCount} QR code(s).</label>
            {needWord && <Input label={`Type ${DELETE_WORD} to confirm`} value={word} onChange={(e) => setWord(e.target.value)} autoCapitalize="characters" autoComplete="off" spellCheck={false} />}
            <div className="flex gap-2"><Button variant="secondary" className="flex-1" disabled={busy} onClick={() => setDel(null)}>Cancel</Button><Button variant="danger" className="flex-1" disabled={!canDelete} loading={busy} onClick={confirmDelete}>Delete permanently</Button></div>
          </div>
        )}
      </Dialog>

      {/* Rendered straight into <body>, outside the admin layout, so its padding/min-height cannot shift the cards or the page breaks. */}
      {sheet && createPortal(
        <div className="print-only">
          {Array.from({ length: Math.ceil(sheet.length / PER_PAGE) }, (_, p) => (
            <div key={p} className="print-page">
              {sheet.slice(p * PER_PAGE, (p + 1) * PER_PAGE).map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={src} alt="" />
              ))}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
