"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Download, FileDown, Printer, Search, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { QrDetailDialog, type Fresh } from "@/components/admin/qr-detail-dialog";
import { CopyButton } from "@/components/qr/copy-button";
import { Badge, Button, Card, Dialog, EmptyState, Input, Skeleton } from "@/components/ui";
import { useAuth } from "@/hooks/use-auth";
import { useMediaQuery } from "@/hooks/use-media";
import { adminSetStatus, checkRules, deleteAllQrs, deleteQrs, generateBatch, getAdminCodes, isKept, listAllQrs, listQrs, reissueActivationCodes, revokeActivationCode } from "@/lib/admin-service";
import { generatedRows, inventoryRows } from "@/lib/export";
import { friendlyError } from "@/lib/firestore";
import { Segmented } from "@/components/ui/segmented";
import { planPrint, usableCode, type CodeCopy, type PrintFilter } from "@/lib/print-plan";
import { parseRange, rangeLabel, withSequence } from "@/lib/sequence";
import { displayStatus, formatSerial, matchesQuery } from "@/lib/serial";
import { buildVectorSheetPdf } from "@/lib/sticker-vector";
import { SHEET_PER_PAGE } from "@/lib/sticker-layout";
import { renderStickers, type StickerInput } from "@/lib/sticker";
import { buildXlsx } from "@/lib/xlsx";
import { canShareFile, downloadFile, isTouchDevice, openFile, shareFile, toFile } from "@/lib/save-file";
import { downloadBlob, downloadCsv, downloadXlsx, qrUrl, siteBase, siteUrlProblem } from "@/lib/utils";
import type { QrRecord } from "@/types";

const PER_PAGE = SHEET_PER_PAGE; // 3 x 3 cards per A4 page (cards are 60 x 92 mm), both in the PDF and in the browser print
const MAX_LOADED = 2000;
const DELETE_WORD = "DELETE";
const LABEL = { unclaimed: "Unclaimed", active: "Active", deactivated: "Deactivated", suspended: "Suspended", code_revoked: "Code revoked" } as const;
const TONE = { unclaimed: "unclaimed", active: "active", deactivated: "inactive", suspended: "suspended", code_revoked: "suspended" } as const;

type DeleteScope = { kind: "selected"; records: QrRecord[] } | { kind: "all"; all: QrRecord[] };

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
  const [newestFirst, setNewestFirst] = useState(true);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<Fresh | null>(null);
  const [progress, setProgress] = useState<{ label: string; done: number; total: number } | null>(null);
  const [sheet, setSheet] = useState<string[] | null>(null);
  const [detailToken, setDetailToken] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  /** A finished file waiting for ONE more tap on a phone (the share sheet / viewer only open from a fresh tap). */
  const [ready, setReady] = useState<{ blob: Blob; name: string } | null>(null);
  const [filter, setFilter] = useState<PrintFilter>("unclaimed");
  const [copies, setCopies] = useState<Map<string, CodeCopy> | null>(null);
  const [scope, setScope] = useState<"range" | "selected">("range");
  const [from, setFrom] = useState("1");
  const [to, setTo] = useState("");
  const [del, setDel] = useState<DeleteScope | null>(null);
  const [keepMine, setKeepMine] = useState(true);
  const [ack, setAck] = useState(false);
  const [word, setWord] = useState("");
  const [rulesProblem, setRulesProblem] = useState<string[] | null>(null);

  const uid = user!.uid;

  /** Permission errors are explained, not just shown: they almost always mean the published rules are out of date. */
  const fail = useCallback(async (e: unknown) => {
    if ((e as { code?: string }).code === "permission-denied") {
      toast.error("Firestore refused this action. Checking your published rules…");
      try { setRulesProblem(await checkRules()); } catch { setRulesProblem([]); }
    } else toast.error(friendlyError(e));
  }, []);

  const load = useCallback(async () => { try { setRows(await listQrs(MAX_LOADED)); } catch (e) { await fail(e); setRows([]); } }, [fail]);
  useEffect(() => { void load(); }, [load]);

  const ordered = useMemo(() => withSequence(rows ?? []), [rows]);
  const noOf = useMemo(() => new Map(ordered.map((x) => [x.r.token, x.no])), [ordered]);
  const shown = useMemo(() => {
    const list = ordered.filter((x) => matchesQuery(x.r.token, x.no, q));
    return newestFirst ? [...list].reverse() : list;
  }, [ordered, q, newestFirst]);
  const detail = rows?.find((r) => r.token === detailToken) ?? null;
  const allShownSelected = shown.length > 0 && shown.every((x) => sel.has(x.r.token));
  const working = progress !== null || busy;
  const toggle = (t: string) => setSel((s) => { const n = new Set(s); if (n.has(t)) n.delete(t); else n.add(t); return n; });

  async function generate(n: number) {
    setBusy(true);
    try { setFresh({ ...(await generateBatch(n, uid)), createdAt: new Date() }); await load(); } catch (e) { await fail(e); } finally { setBusy(false); }
  }
  async function act(fn: () => Promise<unknown>, ok: string) { try { await fn(); toast.success(ok); await load(); } catch (e) { await fail(e); } }

  async function images(inputs: StickerInput[], label: string) {
    setProgress({ label, done: 0, total: inputs.length });
    try { return await renderStickers(inputs, (done) => setProgress({ label, done, total: inputs.length })); } finally { setProgress(null); }
  }
  /** Computers download the file. Phones show a "ready" dialog whose buttons are fresh taps (share sheet = Print / Save to Files). */
  function deliver(blob: Blob, name: string, mime: string) {
    if (isTouchDevice()) setReady({ blob, name }); else downloadBlob(name, blob, mime);
  }
  async function pdf(inputs: StickerInput[], name: string) {
    try {
      // Print-shop file: pure vector (QR and logo as paths, letters as outlines, no images), one card per page, 3 mm bleed.
      setProgress({ label: "Building vector PDF", done: 0, total: inputs.length });
      deliver(await buildVectorSheetPdf(inputs, { onProgress: (done) => setProgress({ label: "Building vector PDF", done, total: inputs.length }) }), name, "application/pdf");
    } catch (e) { toast.error(e instanceof Error ? e.message : friendlyError(e)); } finally { setProgress(null); }
  }
  async function print(inputs: StickerInput[]) {
    try { setSheet(await images(inputs, "Rendering cards")); await printWhenReady(); } catch (e) { toast.error(e instanceof Error ? e.message : friendlyError(e)); }
  }
  const withCodes = (f: Fresh): StickerInput[] => f.items.map((i) => ({ url: qrUrl(i.token), token: i.token, code: i.code }));

  /** Inventory Excel: includes each QR's activation code when a readable copy exists (admin only). */
  async function exportInventory() {
    let codes: Record<string, string> = {};
    try {
      const copies = await getAdminCodes();
      for (const r of rows ?? []) { const c = usableCode(r, copies.get(r.token)); if (c) codes[r.token] = c; }
    } catch { codes = {}; }
    const table = inventoryRows(rows ?? [], codes);
    if (isTouchDevice()) setReady({ blob: new Blob([buildXlsx(table) as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name: "qrwith-inventory.xlsx" });
    else downloadXlsx("qrwith-inventory.xlsx", table, buildXlsx);
  }

  // ---- print sheet: a number range (or the selected rows), filtered by status. Existing codes are printed as they are.
  function openSheet() {
    setScope(sel.size > 0 ? "selected" : "range");
    setCopies(null);
    setSheetOpen(true);
    void getAdminCodes().then(setCopies).catch(() => setCopies(new Map())); // without copies, only QRs that need a new code are affected
  }
  const range = parseRange(from, to, ordered.length);
  const sheetPool = useMemo(() => {
    if (!sheetOpen) return [] as QrRecord[];
    if (scope === "selected") return ordered.filter((x) => sel.has(x.r.token)).map((x) => x.r);
    return range.ok ? ordered.slice(range.from - 1, range.to).map((x) => x.r) : [];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetOpen, scope, ordered, sel, from, to]);
  const plan = useMemo(() => planPrint(sheetPool, filter, copies ?? new Map()), [sheetPool, filter, copies]);
  const sheetValid = scope === "selected" ? sel.size > 0 : range.ok;
  const sheetLabel = scope === "selected" ? "selected" : range.ok ? (range.toLast ? `${range.from}-last` : `${range.from}-${range.to}`) : "range";

  async function confirmSheet(mode: "pdf" | "print") {
    setBusy(true);
    try {
      const issued = plan.needNew.length ? await reissueActivationCodes(plan.needNew, uid) : [];
      const fresh = new Map(issued.map((i) => [i.token, i.code]));
      const inputs: StickerInput[] = plan.included.map((r) => {
        const code = fresh.get(r.token) ?? plan.existing.get(r.token);
        return { url: qrUrl(r.token), token: r.token, ...(code ? { code } : {}) };
      });
      setSheetOpen(false); setSel(new Set()); // never leave rows selected after a run: a later "Delete selected" must not include them
      if (issued.length) { toast.success(`${issued.length} new activation code(s) issued. They are saved in Details / Edit.`); await load(); }
      const fileName = `qrwith-vector-cards-${filter}-${sheetLabel}.pdf`;
      // The browser print dialog cannot be opened from here on a phone (the tap is long gone after rendering): phones get the PDF + share sheet.
      if (mode === "pdf" || isTouchDevice()) await pdf(inputs, fileName); else await print(inputs);
    } catch (e) { await fail(e); } finally { setBusy(false); }
  }

  // ---- deletion
  function openDelete(s: DeleteScope, keepDefault: boolean) { setAck(false); setWord(""); setKeepMine(keepDefault); setDel(s); }
  async function openDeleteAll() {
    try { openDelete({ kind: "all", all: await listAllQrs() }, true); } catch (e) { await fail(e); }
  }
  const delCandidates = del ? (del.kind === "all" ? del.all : del.records) : [];
  const keptList = keepMine ? delCandidates.filter((r) => isKept(r, uid)) : [];
  const delTargets = delCandidates.filter((r) => !keptList.includes(r));
  const delCustomers = delTargets.filter((r) => r.status !== "unclaimed").length;
  const needWord = !!del && (del.kind === "all" || delCustomers > 0);
  const canDelete = !!del && ack && delTargets.length > 0 && (!needWord || word.trim().toUpperCase() === DELETE_WORD);
  async function confirmDelete() {
    if (!del) return;
    setBusy(true);
    const total = delTargets.length;
    try {
      const onProgress = (done: number) => setProgress({ label: "Deleting QR codes", done, total });
      setProgress({ label: "Deleting QR codes", done: 0, total });
      let deleted: number; let kept = keptList.length;
      if (del.kind === "all") { const r = await deleteAllQrs(uid, onProgress, keepMine); deleted = r.deleted; kept = r.kept; }
      else deleted = await deleteQrs(delTargets, uid, onProgress);
      setSel(new Set()); setDel(null); setDetailToken(null);
      toast.success(`${deleted} QR code(s) deleted${kept ? `, ${kept} kept` : ""}`); await load();
    } catch (e) { await fail(e); } finally { setProgress(null); setBusy(false); }
  }

  async function runRulesCheck() {
    setBusy(true);
    try {
      const bad = await checkRules();
      setRulesProblem(bad.length ? bad : null);
      if (bad.length) toast.error("Some actions are blocked by the published rules."); else toast.success("Firestore rules OK: delete, notes and activation-code copies are allowed.");
    } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); }
  }

  /** Status badges of one QR (table and phone cards). */
  const statusBadges = (r: QrRecord, ds: ReturnType<typeof displayStatus>) => (
    <>
      <Badge tone={TONE[ds]}>{LABEL[ds]}</Badge>
      {r.ownerId === uid && <Badge tone="info">Yours</Badge>}
      {r.adminProtected && <span title="Protected from bulk deletion" className="inline-flex align-middle"><ShieldCheck className="h-4 w-4 text-emerald" aria-label="Protected" /></span>}
    </>
  );
  /** Action buttons of one QR (table and phone cards). */
  const rowActions = (r: QrRecord, ds: ReturnType<typeof displayStatus>) => (
    <>
                <Button size="sm" variant="secondary" onClick={() => setDetailToken(r.token)}>Details / Edit</Button>
                {r.status === "active" && <Button size="sm" variant="ghost" onClick={() => act(() => adminSetStatus(r.token, "inactive", uid), "Deactivated")}>Deactivate</Button>}
                {r.status === "inactive" && <Button size="sm" variant="ghost" onClick={() => act(() => adminSetStatus(r.token, "active", uid), "Reactivated")}>Reactivate</Button>}
                {r.status === "suspended" && <Button size="sm" variant="ghost" onClick={() => act(() => adminSetStatus(r.token, r.ownerId ? "active" : "unclaimed", uid), "Restored")}>Restore</Button>}
                {r.status !== "suspended" && r.ownerId && <Button size="sm" variant="ghost" onClick={() => act(() => adminSetStatus(r.token, "suspended", uid), "Suspended")}>Suspend</Button>}
                {ds === "unclaimed" && <Button size="sm" variant="ghost" className="text-red-700" onClick={() => act(() => revokeActivationCode(r.token, r.activationHash, uid, false), "Code revoked. Activation with it is now refused.")}>Revoke code</Button>}
                {ds === "code_revoked" && <Button size="sm" variant="ghost" onClick={() => act(async () => { const c = await revokeActivationCode(r.token, r.activationHash, uid, true); if (c) setFresh({ batchId: `reissue-${r.token}`, items: [{ token: r.token, code: c }], createdAt: new Date() }); }, "New code issued")}>Issue new code</Button>}
    </>
  );
  const phone = useMediaQuery("(max-width: 767px)");

  return (
    <>
      <div className="no-print space-y-6">
        <div><h1 className="text-2xl font-semibold tracking-tight text-forest">QR inventory</h1><p className="text-sm text-muted">Generate cards, then download the PDF and activation-code file. Each code is also kept in an admin-only copy: open Details / Edit on any QR to see and copy it.</p></div>
        <BaseUrlNotice />
        {rulesProblem && (
          <div role="alert" className="space-y-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">
            <p className="font-semibold">Your published Firestore rules do not match this app.</p>
            {rulesProblem.length > 0 && <p>Blocked: {rulesProblem.join(", ")}.</p>}
            <p>Open Firebase console &gt; Firestore Database &gt; Rules, paste the full contents of <code>firestore.rules</code> from this release, press <strong>Publish</strong>, wait a minute, then check again. If nothing is blocked, make sure a document <code>admins/&lt;your UID&gt;</code> exists. Details: <code>docs/DEPLOY_NOTES.md</code>.</p>
            <Button size="sm" variant="secondary" loading={busy} onClick={runRulesCheck}>Check again</Button>
          </div>
        )}
        <Card className="space-y-3">
          <h2 className="font-semibold text-forest">Generate new QR codes</h2>
          <div className="flex flex-wrap gap-2">{[1, 10, 50, 100].map((n) => <Button key={n} variant="secondary" loading={busy} disabled={working} onClick={() => generate(n)}>{n === 1 ? "1 QR" : `${n} QRs`}</Button>)}</div>
        </Card>
        {progress && <div className="rounded-xl bg-mint p-3 text-sm text-forest" role="status">{progress.label}… {progress.done}/{progress.total}</div>}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full max-w-xs"><Input label="Search serial or number" value={q} onChange={(e) => setQ(e.target.value)} placeholder="#UNYCSBAQPL94 or 51" autoCapitalize="characters" spellCheck={false} autoComplete="off" /></div>
            <label className="text-sm"><span className="mb-1.5 block font-medium">Order</span>
              <select aria-label="Order" value={newestFirst ? "new" : "old"} onChange={(e) => setNewestFirst(e.target.value === "new")} className="h-12 rounded-xl border border-forest/15 bg-white px-3 text-base outline-none focus:border-emerald">
                <option value="new">Newest first</option><option value="old">Oldest first (1, 2, 3…)</option>
              </select></label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" disabled={!rows?.length} onClick={() => void exportInventory()}><Download className="h-4 w-4" />Inventory Excel</Button>
            <Button variant="secondary" size="sm" disabled={!rows?.length || working} onClick={openSheet}><Printer className="h-4 w-4" />Print sheet</Button>
          </div>
        </div>
        <p className="-mt-3 text-xs text-muted">No. is the running number in creation order (oldest = 1). Print sheet lets you choose a number range and whether to print not-activated QRs, activated ones, or both; cards show each QR&apos;s activation code.</p>

        {sel.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm text-white" role="status">
            <span>{sel.size} selected</span>
            <span className="flex gap-2">
              <Button size="sm" variant="ghost" className="text-white hover:bg-white/10" onClick={() => setSel(new Set())}>Clear</Button>
              <Button size="sm" variant="danger" onClick={() => openDelete({ kind: "selected", records: ordered.filter((x) => sel.has(x.r.token)).map((x) => x.r) }, sel.size > 1)}><Trash2 className="h-4 w-4" />Delete selected</Button>
            </span>
          </div>
        )}

        {rows === null ? <Skeleton className="h-64" /> : shown.length === 0 ? <EmptyState icon={<Search className="h-6 w-6" />} title="No QR codes" body="Generate a batch above, or adjust your search." /> : (
          phone ? (
            <div className="space-y-3">
              <label className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-medium shadow-card"><input type="checkbox" className="h-5 w-5" aria-label="Select all shown" checked={allShownSelected} onChange={() => setSel(allShownSelected ? new Set() : new Set(shown.map((x) => x.r.token)))} />Select all shown</label>
              <ul className="space-y-3">
                {shown.map(({ r, no }) => {
                  const ds = displayStatus(r);
                  return (
                    <li key={r.token} data-testid="qr-card" className="rounded-2xl border border-forest/10 bg-white p-4 shadow-card">
                      <div className="flex items-start gap-3">
                        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" aria-label={`Select ${formatSerial(r.token)}`} checked={sel.has(r.token)} onChange={() => toggle(r.token)} />
                        <div className="min-w-0 flex-1 space-y-2">
                          <p className="flex flex-wrap items-baseline gap-x-3"><span className="text-lg font-semibold tabular-nums" data-testid="seq">No. {no}</span><span className="break-all font-mono text-sm" translate="no">{formatSerial(r.token)}</span></p>
                          <p className="flex flex-wrap items-center gap-1.5">{statusBadges(r, ds)}</p>
                          <p className="text-xs text-muted">Created {r.createdAt?.toDate().toLocaleDateString() ?? "-"} · Activated {r.activatedAt?.toDate().toLocaleDateString() ?? "-"}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2 [&>button]:min-h-10">{rowActions(r, ds)}</div>
                    </li>);
                })}
              </ul>
            </div>
          ) : (
          <div className="overflow-x-auto rounded-2xl border border-forest/10 bg-white shadow-card">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-forest/5 text-muted"><tr>
                <th className="w-10 p-3"><input type="checkbox" aria-label="Select all shown" checked={allShownSelected} onChange={() => setSel(allShownSelected ? new Set() : new Set(shown.map((x) => x.r.token)))} /></th>
                <th>No.</th><th>Serial no</th><th>Status</th><th>Created</th><th>Activated</th><th className="pr-3 text-right">Actions</th></tr></thead>
              <tbody>{shown.map(({ r, no }) => {
                const ds = displayStatus(r);
                return (
                  <tr key={r.token} className="border-t border-forest/10">
                    <td className="p-3"><input type="checkbox" aria-label={`Select ${formatSerial(r.token)}`} checked={sel.has(r.token)} onChange={() => toggle(r.token)} /></td>
                    <td className="font-semibold tabular-nums" data-testid="seq">{no}</td>
                    <td className="font-mono" translate="no">{formatSerial(r.token)}</td>
                    <td className="space-x-1 whitespace-nowrap">{statusBadges(r, ds)}</td>
                    <td>{r.createdAt?.toDate().toLocaleDateString()}</td><td>{r.activatedAt?.toDate().toLocaleDateString() ?? "-"}</td>
                    <td className="space-x-1 whitespace-nowrap pr-3 text-right">{rowActions(r, ds)}</td>
                  </tr>);
              })}</tbody>
            </table>
          </div>
          )
        )}
        {rows && rows.length >= MAX_LOADED && <p className="text-xs text-muted">Only the first {MAX_LOADED} QRs (by creation date) are loaded, so numbers and ranges cover those. &quot;Delete all&quot; covers everything.</p>}

        <Card className="space-y-3 border-red-200">
          <h2 className="font-semibold text-red-800">Danger zone</h2>
          <p className="text-sm text-muted">Delete all permanently removes every QR, its profile, notes and activation codes, including customers&apos; active QRs, unless you keep your own and protected QRs in the confirmation step. Printed cards will show &quot;QR code not found&quot;.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" size="sm" disabled={working} onClick={openDeleteAll}><Trash2 className="h-4 w-4" />Delete all QR codes…</Button>
            <Button variant="secondary" size="sm" disabled={working} onClick={runRulesCheck}><ShieldCheck className="h-4 w-4" />Check Firestore rules</Button>
          </div>
        </Card>
      </div>

      {detail && user && (
        <QrDetailDialog record={detail} no={noOf.get(detail.token)} uid={uid} onClose={() => setDetailToken(null)} onChanged={load}
          onDelete={(r) => { setDetailToken(null); openDelete({ kind: "selected", records: [r] }, false); }} />
      )}

      <Dialog open={!!fresh} onClose={() => setFresh(null)} title="Download your cards now">
        {fresh && (
          <div className="space-y-3">
            {siteUrlProblem(siteBase()) && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm font-medium text-red-900">These QR codes point to {siteBase()}, which will not work for customers. Do not print them.</p>}
            {fresh.items.length <= 5 && (
              <ul className="space-y-1 rounded-xl bg-mint p-3 font-mono text-sm" translate="no" aria-label="New activation codes">
                {fresh.items.map((i) => (
                  <li key={i.token} className="flex items-center justify-between gap-3">
                    <span>{formatSerial(i.token)}</span><span className="font-semibold">{i.code}</span>
                    <CopyButton text={i.code} label="Copy" doneLabel="Copied" size="sm" />
                  </li>
                ))}
              </ul>
            )}
            <p className="text-sm text-muted">{fresh.items.length} card(s) ready. Download them now. The codes are also kept in the admin-only section of Details / Edit. Keep printed cards private until the owner tears off the code strip.</p>
            <Button className="w-full" disabled={working} onClick={() => pdf(withCodes(fresh), `qrwith-vector-cards-${fresh.batchId}.pdf`)}><FileDown className="h-4 w-4" />Download vector PDF for the print shop ({Math.ceil(fresh.items.length / PER_PAGE)} A4 page{fresh.items.length > PER_PAGE ? "s" : ""}, 9 cards each)</Button>
            <Button variant="secondary" className="w-full" disabled={working} onClick={() => { const f = fresh; setFresh(null); void (isTouchDevice() ? pdf(withCodes(f), `qrwith-vector-cards-${f.batchId}.pdf`) : print(withCodes(f))); }}><Printer className="h-4 w-4" />Print cards</Button>
            <Button variant="secondary" className="w-full" onClick={() => downloadXlsx(`qrwith-activation-codes-${fresh.batchId}.xlsx`, generatedRows(fresh.items, fresh.batchId, fresh.createdAt), buildXlsx)}><Download className="h-4 w-4" />Activation codes (Excel .xlsx)</Button>
            <Button variant="ghost" className="w-full" onClick={() => downloadCsv(`qrwith-activation-codes-${fresh.batchId}.csv`, generatedRows(fresh.items, fresh.batchId, fresh.createdAt))}>Same data as CSV (UTF-8, ;)</Button>
          </div>
        )}
      </Dialog>

      <Dialog open={!!ready} onClose={() => setReady(null)} title="Your file is ready">
        {ready && (
          <div className="space-y-4 text-sm">
            <p className="break-all font-mono text-xs text-muted" translate="no">{ready.name}</p>
            <p>{ready.name.endsWith(".pdf") ? "Tap Share / Print to send it to the printer, save it to Files or AirDrop it." : "Tap Share / Save to keep it in Files or send it to another app."}</p>
            <div className="grid gap-2">
              {canShareFile(toFile(ready.blob, ready.name)) && <Button onClick={async () => { const r = await shareFile(toFile(ready.blob, ready.name)); if (r === "shared") setReady(null); else if (r === "failed") toast.error("Sharing is not available here. Use Open or Download."); }}><Printer className="h-4 w-4" />Share / Print / Save</Button>}
              {ready.name.endsWith(".pdf") && <Button variant="secondary" onClick={() => { if (!openFile(ready.blob)) toast.error("The browser blocked the new tab. Allow pop-ups for this site or use Download."); }}><FileDown className="h-4 w-4" />Open PDF</Button>}
              <Button variant="secondary" onClick={() => downloadFile(ready.blob, ready.name)}><Download className="h-4 w-4" />Download</Button>
              <Button variant="ghost" onClick={() => setReady(null)}>Close</Button>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog open={sheetOpen} onClose={() => !busy && setSheetOpen(false)} title="Print sheet">
        {sheetOpen && (
          <div className="space-y-4 text-sm">
            <Segmented variant="tabs" fullWidth ariaLabel="Which QRs" value={scope} onChange={setScope}
              options={[{ value: "range", label: "Number range" }, { value: "selected", label: `Selected (${sel.size})`, disabled: sel.size === 0 }]} />
            {scope === "range" && (
              <div className="grid grid-cols-2 gap-3">
                <Input label="Start no." inputMode="numeric" enterKeyHint="next" value={from} onChange={(e) => setFrom(e.target.value)} autoComplete="off" />
                <Input label="End no. (empty = to last)" inputMode="numeric" enterKeyHint="done" value={to} onChange={(e) => setTo(e.target.value)} placeholder="last" autoComplete="off" />
              </div>
            )}
            <div className="space-y-1.5">
              <p className="font-medium">Which cards</p>
              <Segmented fullWidth ariaLabel="Which cards" value={filter} onChange={setFilter}
                options={[{ value: "unclaimed", label: "Not activated" }, { value: "activated", label: "Activated" }, { value: "all", label: "All" }]} />
              <p className="text-xs text-muted">{filter === "unclaimed" ? "Only QRs nobody has activated yet." : filter === "activated" ? "Only QRs that customers have already activated." : "Activated and not activated QRs together."}</p>
            </div>
            {scope === "range" && !range.ok ? <p role="alert" className="rounded-lg bg-red-50 p-2 font-medium text-red-900">{range.error}</p> : (
              <p role="status" className="rounded-lg bg-mint p-2 font-medium text-forest">
                {scope === "range" && range.ok ? `${rangeLabel(range)}: ${range.count} QR${range.count === 1 ? "" : "s"} in range` : `${sheetPool.length} selected`}
                {scope === "range" && range.ok && range.clamped && <span className="font-normal text-muted"> (end set to the last number, {ordered.length})</span>}
                <span className="block font-normal text-ink">{plan.included.length} will be printed ({plan.unclaimed} not activated, {plan.activated} activated){plan.skipped > 0 ? `, ${plan.skipped} skipped by the filter` : ""}.</span>
                {scope === "range" && sheetPool.length > 0 && <span className="block text-xs font-normal text-muted" translate="no">First: No. {noOf.get(sheetPool[0].token)} {formatSerial(sheetPool[0].token)} · Last: No. {noOf.get(sheetPool[sheetPool.length - 1].token)} {formatSerial(sheetPool[sheetPool.length - 1].token)}</span>}
              </p>
            )}
            {copies === null ? <p className="text-xs text-muted">Loading activation codes…</p> : plan.needNew.length > 0 ? (
              <p className="rounded-lg bg-amber-50 p-2 text-amber-900"><strong>{plan.needNew.length}</strong> not-activated QR(s) have no stored activation code (created before codes were kept). They get a <strong>new code</strong> for the tear-off strip and their old code stops working.</p>
            ) : (
              <p className="text-xs text-muted">Cards show each QR&apos;s current activation code. No code is changed.</p>
            )}
            <p className="text-xs text-muted"><strong>Download PDF</strong> is the print-shop file: pure vector (QR code, logo and letters as outlines, no images), A4 pages with 3 x 3 = 9 cards and gaps between them, 1.5 mm bleed, cut line on a non-printing layer. <strong>Print</strong> prints the same layout on your own printer.</p>
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" disabled={busy} onClick={() => setSheetOpen(false)}>Cancel</Button>
              <Button variant="secondary" className="flex-1" disabled={!sheetValid || plan.included.length === 0 || copies === null || busy} onClick={() => void confirmSheet("pdf")}><FileDown className="h-4 w-4" />Download PDF</Button>
              <Button className="flex-1" disabled={!sheetValid || plan.included.length === 0 || copies === null || busy} loading={busy} onClick={() => void confirmSheet("print")}><Printer className="h-4 w-4" />Print</Button>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog open={!!del} onClose={() => !busy && setDel(null)} title={del?.kind === "all" ? "Delete ALL QR codes" : `Delete ${delCandidates.length} QR code${delCandidates.length === 1 ? "" : "s"}`}>
        {del && (
          <div className="space-y-4 text-sm">
            <label className="flex items-start gap-2 rounded-xl bg-mint p-3">
              <input type="checkbox" className="mt-0.5" checked={keepMine} onChange={(e) => { setKeepMine(e.target.checked); setAck(false); }} />
              <span><strong>Keep my own active QRs and QRs I marked as protected</strong> (exclude them from deletion). {keepMine ? `${keptList.length} of ${delCandidates.length} will be kept.` : "Nothing is excluded."}</span>
            </label>
            {delTargets.length === 0 ? (
              <p className="rounded-lg bg-amber-50 p-3 text-amber-900">Nothing would be deleted: every one of these QRs is yours or protected. Untick the box above to include them.</p>
            ) : (
              <>
                <p className="rounded-lg bg-red-50 p-3 font-medium text-red-900">This cannot be undone. {delTargets.length} QR code(s), their profiles, notes and activation codes will be permanently deleted. Printed cards of these QRs will show &quot;QR code not found&quot;.</p>
                {delCustomers > 0 && del.kind === "selected" && <p className="rounded-lg bg-amber-50 p-3 text-amber-900"><strong>{delCustomers}</strong> of them already belong to customers (active, deactivated or suspended). Those customers lose their QR.</p>}
                {del.kind === "all" && <p className="rounded-lg bg-amber-50 p-3 text-amber-900">This includes every customer&apos;s active QR.</p>}
                <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={ack} onChange={(e) => setAck(e.target.checked)} />I understand and want to permanently delete {delTargets.length} QR code(s).</label>
                {needWord && <Input label={`Type ${DELETE_WORD} to confirm`} value={word} onChange={(e) => setWord(e.target.value)} autoCapitalize="characters" autoComplete="off" spellCheck={false} />}
              </>
            )}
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
