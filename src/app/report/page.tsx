import type { Metadata } from "next";
import { DocPage } from "@/components/layout/doc-page";
import { SITE } from "@/config/site";
export const metadata: Metadata = { title: "Report abuse" };

export default async function Report({ searchParams }: { searchParams: Promise<{ qr?: string }> }) {
  const { qr } = await searchParams;
  const safe = qr && /^[A-Z0-9]{12}$/.test(qr) ? qr : "";
  const subject = encodeURIComponent(`Abuse report${safe ? ` for QR ${safe}` : ""}`);
  return (
    <DocPage title="Report abuse">
      <p>If a QR code is being used to harass, scam or harm someone, tell us. An administrator can suspend it.</p>
      <p>Email <a href={`mailto:${SITE.contactEmail}?subject=${subject}`}>{SITE.contactEmail}</a> {safe ? <>and mention QR <code>{safe}</code>.</> : "and include the QR code identifier or link."} Describe what happened. Do not send passwords or phone numbers.</p>
      <p>In an emergency, contact your local emergency services first.</p>
    </DocPage>
  );
}
