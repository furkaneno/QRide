"use client";
import { QrCard } from "@/components/dashboard/qr-card";
import { WithQr } from "@/components/dashboard/shell";

export default function MyQr() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-forest">My QR Code</h1>
      <WithQr>{(qr) => <QrCard qr={qr} />}</WithQr>
      <p className="text-sm text-muted">Print the PNG or SVG at least 3 cm wide, on a light background. The QR never contains your username, so changing it later doesn&apos;t affect the printed code.</p>
    </>
  );
}
