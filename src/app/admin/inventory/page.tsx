"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, FileDown, Printer, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, Dialog, EmptyState, Input, Skeleton } from "@/components/ui";
import { useAuth } from "@/hooks/use-auth";
import { adminSetStatus, generateBatch, listQrs, revokeActivationCode, type GeneratedItem } from "@/lib/admin-service";
import { generatedRows, inventoryRows } from "@/lib/export";
import { friendlyError } from "@/lib/firestore";
import { buildStickerPdf } from "@/lib/sticker-pdf";
import { renderSticker, renderStickers, stickerHeightMm, type StickerInput } from "@/lib/sticker";
import { buildXlsx } from "@/lib/xlsx";
import { downloadBlob, downloadDataUrl, downloadCsv, downloadXlsx, qrUrl, siteBase, siteUrlProblem } from "@/lib/utils";
import type { QrRecord } from "@/types";

const PER_PAGE = 9;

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
interface Fresh { batchId: string; items: GeneratedItem[]; createdAt: Date }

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
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<Fresh | null>(null);
  const [progress, setProgress] = useState<{ label: string; done: number; total: number } | null>(null);
  const [sheet, setSheet] = useState<string[] | null>(null);

  const load = useCallback(async () => { try { setRows(await listQrs()); } catch (e) { toast.error(friendlyError(e)); setRows([]); } }, []);
  useEffect(() => { void load(); }, [load]);
  const shown = useMemo(() => (rows ?? []).filter((r) => r.token.toLowerCase().includes(q.trim().toLowerCase())), [rows, q]);
  const uid = user!.uid;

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
      const imgs = await images(inputs, "Rendering stickers");
      setProgress({ label: "Building PDF", done: inputs.length, total: inputs.length });
      downloadBlob(name, await buildStickerPdf(imgs, stickerHeightMm(!!inputs[0]?.code)), "application/pdf");
    } catch (e) { toast.error(e instanceof Error ? e.message : friendlyError(e)); } finally { setProgress(null); }
  }
  async function print(inputs: StickerInput[]) {
    try { setSheet(await images(inputs, "Rendering stickers")); await printWhenReady(); } catch (e) { toast.error(e instanceof Error ? e.message : friendlyError(e)); }
  }

  const reprint = (list: QrRecord[]): StickerInput[] => list.map((r) => ({ url: qrUrl(r.token), token: r.token }));
  const withCodes = (f: Fresh): StickerInput[] => f.items.map((i) => ({ url: qrUrl(i.token), token: i.token, code: i.code }));
  const working = progress !== null;

  return (
    <>
      <div className="no-print space-y-6">
        <div><h1 className="text-2xl font-semibold tracking-tight text-forest">QR inventory</h1><p className="text-sm text-muted">Generate stickers, then download the PDF and activation-code file immediately. Codes are stored only as hashes and can&apos;t be shown again.</p></div>
        <BaseUrlNotice />
        <Card className="space-y-3">
          <h2 className="font-semibold text-forest">Generate new QR codes</h2>
          <div className="flex flex-wrap gap-2">{[1, 10, 50, 100].map((n) => <Button key={n} variant="secondary" loading={busy} disabled={working} onClick={() => generate(n)}>{n === 1 ? "1 QR" : `${n} QRs`}</Button>)}</div>
        </Card>
        {progress && <div className="rounded-xl bg-mint p-3 text-sm text-forest" role="status">{progress.label}… {progress.done}/{progress.total}</div>}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="w-full max-w-xs"><Input label="Search token" value={q} onChange={(e) => setQ(e.target.value.toUpperCase())} placeholder="A8X92K…" /></div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" disabled={!rows?.length} onClick={() => downloadXlsx("qride-inventory.xlsx", inventoryRows(rows ?? []), buildXlsx)}><Download className="h-4 w-4" />Inventory Excel</Button>
            <Button variant="secondary" size="sm" disabled={!rows?.length} onClick={() => downloadCsv("qride-inventory.csv", inventoryRows(rows ?? []))}><Download className="h-4 w-4" />CSV</Button>
            <Button variant="secondary" size="sm" disabled={!shown.length || working} onClick={() => pdf(reprint(shown), "qride-qr-sheet.pdf")}><FileDown className="h-4 w-4" />QR sheet PDF</Button>
            <Button variant="secondary" size="sm" disabled={!shown.length || working} onClick={() => print(reprint(shown))}><Printer className="h-4 w-4" />Print sheet</Button>
          </div>
        </div>
        <p className="-mt-3 text-xs text-muted">Sheets from this list contain the QR only. The tear-off activation code can only be printed right after generation, because codes are not stored.</p>
        {rows === null ? <Skeleton className="h-64" /> : shown.length === 0 ? <EmptyState icon={<Search className="h-6 w-6" />} title="No QR codes" body="Generate a batch above, or adjust your search." /> : (
          <div className="overflow-x-auto rounded-2xl border border-forest/10 bg-white shadow-card">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-forest/5 text-muted"><tr><th className="p-3">Token</th><th>Status</th><th>Created</th><th>Activated</th><th className="pr-3 text-right">Actions</th></tr></thead>
              <tbody>{shown.map((r) => {
                const revoked = r.status === "unclaimed" && (r.codeRevoked === true || !r.activationHash);
                return (
                  <tr key={r.token} className="border-t border-forest/10">
                    <td className="p-3 font-mono" translate="no">{r.token}</td>
                    <td className="space-x-1"><Badge tone={r.status}>{r.status}</Badge>{revoked && <Badge tone="suspended">code revoked</Badge>}</td>
                    <td>{r.createdAt?.toDate().toLocaleDateString()}</td><td>{r.activatedAt?.toDate().toLocaleDateString() ?? "-"}</td>
                    <td className="space-x-1 whitespace-nowrap pr-3 text-right">
                      <Button size="sm" variant="ghost" onClick={() => downloadDataUrl(`qride-${r.token}.png`, renderSticker({ url: qrUrl(r.token), token: r.token }))}>PNG</Button>
                      {r.status === "active" && <Button size="sm" variant="ghost" onClick={() => act(() => adminSetStatus(r.token, "inactive", uid), "Deactivated")}>Deactivate</Button>}
                      {r.status === "inactive" && <Button size="sm" variant="ghost" onClick={() => act(() => adminSetStatus(r.token, "active", uid), "Reactivated")}>Reactivate</Button>}
                      {r.status === "suspended" && <Button size="sm" variant="ghost" onClick={() => act(() => adminSetStatus(r.token, r.ownerId ? "active" : "unclaimed", uid), "Restored")}>Restore</Button>}
                      {r.status !== "suspended" && r.ownerId && <Button size="sm" variant="ghost" onClick={() => act(() => adminSetStatus(r.token, "suspended", uid), "Suspended")}>Suspend</Button>}
                      {r.status === "unclaimed" && !revoked && <Button size="sm" variant="ghost" className="text-red-700" onClick={() => act(() => revokeActivationCode(r.token, r.activationHash, uid, false), "Code revoked. Activation with it is now refused.")}>Revoke code</Button>}
                      {revoked && <Button size="sm" variant="ghost" onClick={() => act(async () => { const c = await revokeActivationCode(r.token, r.activationHash, uid, true); if (c) setFresh({ batchId: `reissue-${r.token}`, items: [{ token: r.token, code: c }], createdAt: new Date() }); }, "New code issued")}>Issue new code</Button>}
                    </td>
                  </tr>);
              })}</tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={!!fresh} onClose={() => setFresh(null)} title="Download your stickers now">
        {fresh && (
          <div className="space-y-3">
            {siteUrlProblem(siteBase()) && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm font-medium text-red-900">These QR codes point to {siteBase()}, which will not work for customers. Do not print them.</p>}
            <p className="text-sm text-muted">{fresh.items.length} QR sticker(s) ready. Activation codes exist only on this screen: they are stored as hashes and can&apos;t be shown again. Keep printed stickers private until the owner tears off the code strip.</p>
            <Button className="w-full" disabled={working} onClick={() => pdf(withCodes(fresh), `qride-stickers-${fresh.batchId}.pdf`)}><FileDown className="h-4 w-4" />Download sticker PDF ({Math.ceil(fresh.items.length / PER_PAGE)} page{fresh.items.length > PER_PAGE ? "s" : ""})</Button>
            <Button variant="secondary" className="w-full" disabled={working} onClick={() => { const f = fresh; setFresh(null); void print(withCodes(f)); }}><Printer className="h-4 w-4" />Print stickers</Button>
            <Button variant="secondary" className="w-full" onClick={() => downloadXlsx(`qride-activation-codes-${fresh.batchId}.xlsx`, generatedRows(fresh.items, fresh.batchId, fresh.createdAt), buildXlsx)}><Download className="h-4 w-4" />Activation codes (Excel .xlsx)</Button>
            <Button variant="ghost" className="w-full" onClick={() => downloadCsv(`qride-activation-codes-${fresh.batchId}.csv`, generatedRows(fresh.items, fresh.batchId, fresh.createdAt))}>Same data as CSV (UTF-8, ;)</Button>
          </div>
        )}
      </Dialog>

      {sheet && (
        <div className="print-only">
          {Array.from({ length: Math.ceil(sheet.length / PER_PAGE) }, (_, p) => (
            <div key={p} className="print-page">
              {sheet.slice(p * PER_PAGE, (p + 1) * PER_PAGE).map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={src} alt="" />
              ))}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
