import type { Metadata } from "next";
import { DocPage } from "@/components/layout/doc-page";
export const metadata: Metadata = { title: "Terms of Service" };

export default function Terms() {
  return (
    <DocPage title="Terms of Service">
      <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">This is a plain-language template, not a legally reviewed document. Have it reviewed before launch.</p>
      <h2>The service</h2>
      <p>We provide QR tags and a web page that helps people open a WhatsApp conversation with you. We do not send, relay, store or read messages.</p>
      <h2>No delivery guarantee</h2>
      <p>The service facilitates communication through third-party WhatsApp infrastructure. We cannot guarantee that WhatsApp opens, that a message is sent, delivered or read, or that a username link works on every device or account.</p>
      <h2>Your responsibilities</h2>
      <ul><li>Provide a username you own and keep it current.</li><li>Do not use the service for harassment, spam, fraud or anything unlawful.</li><li>Keep activation and transfer codes private.</li></ul>
      <h2>Suspension</h2>
      <p>We may suspend a QR that is reported for abuse or used against these terms.</p>
      <h2>Independence</h2>
      <p>This service is independent and is not affiliated with, endorsed by or sponsored by WhatsApp or Meta.</p>
    </DocPage>
  );
}
