import type { Metadata } from "next";
import { DocPage } from "@/components/layout/doc-page";
export const metadata: Metadata = { title: "Privacy Policy" };

export default function Privacy() {
  return (
    <DocPage title="Privacy Policy">
      <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">This is a plain-language template, not a legally reviewed document. Have it reviewed against the laws that apply to you (for example KVKK or GDPR) before launch.</p>
      <h2>What we collect</h2>
      <ul><li>Account: email address and name for owners who sign in.</li><li>QR record: the QR token, status, and the WhatsApp username, optional WhatsApp-generated link, display name, vehicle nickname and description you choose to add.</li></ul>
      <h2>What we never collect</h2>
      <ul><li>Your phone number, WhatsApp password or SMS verification codes.</li><li>Visitors&apos; phone numbers, email addresses, names or messages.</li><li>The content of any WhatsApp conversation. Messages are never sent through our servers.</li></ul>
      <h2>What visitors can see</h2>
      <p>A person who scans your QR sees your WhatsApp username, optional display name, vehicle nickname and description. Nothing else.</p>
      <h2>WhatsApp and your phone number</h2>
      <p>We can avoid collecting your number, but we cannot control WhatsApp. Depending on your WhatsApp account, privacy settings and username setup, your number may still be visible to someone you chat with. Visitors have the same consideration. Review your WhatsApp privacy settings.</p>
      <h2>Technical data</h2>
      <p>Our hosting and database providers may keep standard short-term request logs for security and reliability. We do not build visitor profiles or track IP addresses for analytics.</p>
      <h2>Your choices</h2>
      <p>You can change your username, deactivate your QR, transfer it, or ask us to delete your account from the contact page.</p>
      <h2>Third parties</h2>
      <p>The service runs on Google Firebase. Messages are delivered through WhatsApp, which is a separate service with its own terms. {`We are an independent product, not affiliated with WhatsApp or Meta.`}</p>
    </DocPage>
  );
}
