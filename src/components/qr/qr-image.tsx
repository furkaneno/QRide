"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { cn } from "@/lib/utils";

const OPTS = { margin: 2, errorCorrectionLevel: "M" as const, color: { dark: "#123C32", light: "#FFFFFF" } };

export const qrPng = (text: string, width = 1024) => QRCode.toDataURL(text, { ...OPTS, width });
export const qrSvg = (text: string) => QRCode.toString(text, { ...OPTS, type: "svg" });

export function QrImage({ value, className, size = 512 }: { value: string; className?: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    qrPng(value, size).then((s) => alive && setSrc(s)).catch(() => alive && setSrc(null));
    return () => { alive = false; };
  }, [value, size]);
  if (!src) return <div className={cn("aspect-square animate-pulse rounded-xl bg-forest/10", className)} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="QR code" className={cn("aspect-square h-auto w-full rounded-xl bg-white", className)} />;
}
