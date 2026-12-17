import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { Toaster } from "sonner";
import { KeyboardAssist } from "@/components/layout/keyboard-assist";
import { AuthProvider } from "@/hooks/use-auth";
import { LangProvider } from "@/hooks/use-lang";
import { SITE } from "@/config/site";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${SITE.name} – ${SITE.tagline}`, template: `%s · ${SITE.name}` },
  description: "A QR tag for your windshield. People contact you through WhatsApp without ever seeing your phone number.",
  metadataBase: new URL(SITE.url),
  robots: { index: true, follow: true },
  // The app has its own EN / TR switch. Browser auto-translation (Chrome / Google Translate) treated the Turkish text as
  // English ("Ad" -> "Reklam", "Hesap oluştur" -> "Hesap") and its DOM rewriting made React crash on button clicks.
  other: { google: "notranslate" },
};

// interactiveWidget: Android Chrome shrinks the page itself when the keyboard opens (iOS ignores it; KeyboardAssist covers iOS)
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#123C32", interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" translate="no" suppressHydrationWarning className={`notranslate ${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="notranslate">
        <LangProvider>
          <AuthProvider>{children}</AuthProvider>
        </LangProvider>
        <KeyboardAssist />
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
