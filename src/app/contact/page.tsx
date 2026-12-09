import type { Metadata } from "next";
import { DocPage } from "@/components/layout/doc-page";
import { SITE } from "@/config/site";
export const metadata: Metadata = { title: "Contact" };

export default function Contact() {
  return (
    <DocPage title="Contact">
      <p>Questions about orders, activation or your account? Email us at <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.</p>
      {process.env.NEXT_PUBLIC_CONTACT_EMAIL ? null : <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Placeholder address. Set NEXT_PUBLIC_CONTACT_EMAIL before launch.</p>}
      <p>To report someone misusing a QR code, use the <a href="/report">abuse report page</a>.</p>
    </DocPage>
  );
}
