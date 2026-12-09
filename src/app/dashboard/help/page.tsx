import Link from "next/link";
import { Card } from "@/components/ui";

const items = [
  ["How do I activate my QR?", "Scan the QR on your tag, sign in, enter the activation code from the insert in the box and your WhatsApp username."],
  ["Visitors can't open WhatsApp", "Add your WhatsApp-generated link in QR Settings so the chat opens directly. Without it, visitors are shown your username to copy and search."],
  ["Someone is misusing my QR", "Deactivate it from the dashboard, or report abuse so an administrator can suspend it."],
  ["I'm selling my vehicle", "Use Sell or transfer in QR Settings to hand the tag to the next owner. Your data is erased when they claim it."],
];

export default function Help() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-forest">Help & Support</h1>
      <div className="space-y-3">{items.map(([q, a]) => <Card key={q}><h2 className="font-semibold text-forest">{q}</h2><p className="mt-1 text-sm text-muted">{a}</p></Card>)}</div>
      <p className="text-sm text-muted">Still stuck? <Link href="/contact" className="text-emerald underline">Contact us</Link>.</p>
    </>
  );
}
