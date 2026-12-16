"use client";
import Link from "next/link";
import { Dialog } from "@/components/ui";
import { LegalDocument } from "./legal-document";
import type { LegalDoc } from "@/config/legal";

/** Opens a written legal text on the spot (no navigation), so nobody has to leave the form to read it. */
export function LegalDialog({ doc, onClose }: { doc: LegalDoc | null; onClose: () => void }) {
  return (
    <Dialog open={!!doc} onClose={onClose} title={doc?.title ?? ""} wide>
      {doc && (
        <div className="space-y-4">
          <LegalDocument doc={doc} headingLevel={3} />
          <div className="flex items-center justify-between gap-3 border-t border-forest/10 pt-4 text-sm">
            <Link href={doc.path} target="_blank" className="text-emerald underline">Ayrı sayfada aç</Link>
            <button type="button" onClick={onClose} className="rounded-xl border border-forest/15 px-4 py-2 font-medium text-forest hover:bg-mint/60">Kapat</button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
