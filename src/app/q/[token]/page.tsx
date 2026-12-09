import type { Metadata } from "next";
import { PublicQrView } from "@/components/qr/public-qr-view";

export const metadata: Metadata = { title: "Contact the vehicle owner", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PublicQrView token={token} />;
}
