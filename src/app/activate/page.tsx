"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, QrCode } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { LangToggle } from "@/components/layout/site-chrome";
import { Button, Card, Input } from "@/components/ui";
import { useLang } from "@/hooks/use-lang";
import { parseQrId } from "@/lib/token";

const T = {
  en: { title: "Activate your QR", intro: "Scanning the QR with your camera takes you straight to activation. You can also start here with the QR ID printed under the QR code.", label: "QR ID", ph: "XXXX XXXX XXXX", hint: "12 characters under the QR code. You can also paste the QR link.", next: "Continue", bad: "That doesn't look like a QR ID. Check the 12 characters under the QR code.", steps: "Next: create your account (or log in), enter the activation code from the tear-off strip and your WhatsApp username." },
  tr: { title: "QR'ı Aktive Et", intro: "QR'ı kamerayla taratırsanız doğrudan aktivasyona gelirsiniz. Buradan da QR'ın altında yazan QR kimliği ile başlayabilirsiniz.", label: "QR kimliği", ph: "XXXX XXXX XXXX", hint: "QR kodun altındaki 12 karakter. QR bağlantısını da yapıştırabilirsiniz.", next: "Devam", bad: "Bu bir QR kimliğine benzemiyor. QR kodun altındaki 12 karakteri kontrol edin.", steps: "Sonraki adım: hesabınızı oluşturun (veya giriş yapın), koparma kısmındaki aktivasyon kodunu ve WhatsApp kullanıcı adınızı girin." },
} as const;

export default function ActivateIndex() {
  const { lang } = useLang();
  const t = T[lang];
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const token = parseQrId(value);
    if (!token) return setError(t.bad);
    router.push(`/activate/${token}`);
  }

  return (
    <main className="mx-auto flex min-h-[100svh] max-w-md flex-col px-4 pb-[40svh] pt-safe sm:pb-safe">
      <header className="flex items-center justify-between py-4"><Logo /><LangToggle /></header>
      <div className="space-y-4">
        <div className="space-y-1.5 pt-2">
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-forest"><QrCode className="h-6 w-6 text-emerald" />{t.title}</h1>
          <p className="text-[15px] text-muted">{t.intro}</p>
        </div>
        <form onSubmit={submit} noValidate className="space-y-4">
          <Card className="space-y-4">
            <Input label={t.label} placeholder={t.ph} value={value} onChange={(e) => { setValue(e.target.value); setError(null); }} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} className="font-mono tracking-wider" hint={t.hint} error={error ?? undefined} />
          </Card>
          <Button type="submit" size="lg" className="w-full">{t.next}<ArrowRight className="h-5 w-5" /></Button>
          <p className="text-center text-xs text-muted">{t.steps}</p>
        </form>
      </div>
    </main>
  );
}
