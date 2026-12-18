"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Check } from "lucide-react";
import { toast } from "sonner";
import { AuthForm } from "@/components/forms/auth-form";
import { ProfileFields } from "@/components/forms/profile-fields";
import { ConfigGate } from "@/components/layout/config-gate";
import { LangToggle } from "@/components/layout/site-chrome";
import { Logo } from "@/components/layout/logo";
import { Button, Card, Input, linkButtonClass, Skeleton } from "@/components/ui";
import { useAuth } from "@/hooks/use-auth";
import { useLang } from "@/hooks/use-lang";
import { ActivationError, claimQr } from "@/lib/activation-service";
import { signOut } from "@/lib/firebase-auth";
import { friendlyError } from "@/lib/firestore";
import { isFirebaseConfigured } from "@/lib/firebase";
import { ensureUserDoc, getPublicQr, isOwnedBy } from "@/lib/qr-service";
import { formatCode, isValidTokenShape } from "@/lib/token";
import { profileSchema, type ProfileInput } from "@/lib/validation";
import type { QrStatus } from "@/types";
import { cn } from "@/lib/utils";

const T = {
  en: {
    title: "Activate your QR", transferTitle: "Claim this transferred QR",
    intro: "Connect your WhatsApp username to your QR code so people can message you without seeing your phone number.",
    transferIntro: "The previous owner started a transfer. Enter the transfer code they gave you and connect your own WhatsApp username. Their details are erased.",
    step1: "Account", step2: "Code & username", step3: "Ready",
    authIntro: "Create a free account or log in.",
    signedIn: "Signed in as", signOut: "Sign out",
    code: "Activation code", transferCode: "Transfer code", codePh: "XXXX XXXX XXXX XXXX", codeHint: "16 characters in four groups. Spaces and dashes are fine.", prefilled: "Filled in from your link.",
    codeHintTransfer: "Given to you by the previous owner.",
    submit: "Activate QR", submitTransfer: "Claim QR", never: "We never ask for your phone number, WhatsApp password or SMS codes.",
    ready: "Your QR is ready", readyBody: "Your QR is ready, you can use it with confidence. People who scan it reach you through WhatsApp without seeing your phone number.", preview: "Preview public page", dashboard: "Open dashboard",
    mineTitle: "Your QR is active", mineBody: "This QR is already connected to your account and ready to use.",
    notFound: "QR code not found", notFoundBody: "This activation link doesn't match any QR code.", loadErr: "Couldn't load this page", loadErrBody: "Check your connection and reload.",
    suspended: "This QR is unavailable", suspendedBody: "It has been suspended and can't be activated.",
    activeTitle: "This QR is already active", activeBody: "Anyone can scan it to contact its owner. If you are the new owner and received a transfer code, continue below.", openQr: "Open the QR page", haveTransfer: "I received a transfer code",
    denied: "This code is invalid, already used, revoked, or belongs to a different QR.", shape: "Enter the 16-character activation code.",
    invalid: "This activation code is not valid. Check it and try again.", revoked: "This activation code has been revoked and can no longer be used. Please contact the seller.", used: "This activation code has already been used.", wrong_qr: "This code belongs to a different QR.", expired: "This code has expired.",
  },
  tr: {
    title: "QR'ınızı Aktifleştirin", transferTitle: "Devredilen QR'ı Üstlenin",
    intro: "WhatsApp kullanıcı adınızı QR kodunuza bağlayın; insanlar telefon numaranızı görmeden size mesaj gönderebilsin.",
    transferIntro: "Önceki sahip devir başlattı. Size verdiği devir kodunu ve kendi WhatsApp kullanıcı adınızı girin. Önceki sahibin bilgileri silinir.",
    step1: "Hesap", step2: "Kod ve kullanıcı adı", step3: "Hazır",
    authIntro: "Ücretsiz hesap oluşturun veya giriş yapın.",
    signedIn: "Giriş yapılan hesap:", signOut: "Çıkış yap",
    code: "Aktivasyon kodu", transferCode: "Devir kodu", codePh: "XXXX XXXX XXXX XXXX", codeHint: "Dörder haneli dört gruptan oluşan 16 karakter. Boşluk veya tire kullanabilirsiniz.", prefilled: "Bağlantınızdan otomatik dolduruldu.",
    codeHintTransfer: "Önceki sahip size bu kodu verdi.",
    submit: "QR'ı Aktifleştir", submitTransfer: "QR'ı Üstlen", never: "Telefon numaranızı, WhatsApp şifrenizi veya SMS kodlarınızı asla istemeyiz.",
    ready: "QR'ınız hazır", readyBody: "QR'ınız hazır, güvenle kullanabilirsiniz. QR'ı tarayanlar telefon numaranızı görmeden size WhatsApp üzerinden ulaşır.", preview: "Herkese açık sayfayı önizle", dashboard: "Panele git",
    mineTitle: "QR'ınız aktif", mineBody: "Bu QR hesabınıza bağlı ve kullanıma hazır.",
    notFound: "QR kod bulunamadı", notFoundBody: "Bu aktivasyon bağlantısı hiçbir QR kodla eşleşmiyor.", loadErr: "Sayfa yüklenemedi", loadErrBody: "Bağlantınızı kontrol edip sayfayı yenileyin.",
    suspended: "Bu QR kullanılamıyor", suspendedBody: "Askıya alınmış, aktifleştirilemez.",
    activeTitle: "Bu QR zaten aktif", activeBody: "Herkes tarayıp sahibine ulaşabilir. Yeni sahibiyseniz ve devir kodu aldıysanız aşağıdan devam edin.", openQr: "QR sayfasını aç", haveTransfer: "Devir kodum var",
    denied: "Bu kod geçersiz, daha önce kullanılmış, iptal edilmiş veya başka bir QR'a ait.", shape: "16 karakterlik aktivasyon kodunu girin.",
    invalid: "Bu aktivasyon kodu geçerli değil. Kontrol edip tekrar deneyin.", revoked: "Bu aktivasyon kodu iptal edilmiş, artık kullanılamaz. Lütfen satıcıyla iletişime geçin.", used: "Bu aktivasyon kodu daha önce kullanılmış.", wrong_qr: "Bu kod başka bir QR'a ait.", expired: "Bu kodun süresi dolmuş.",
  },
} as const;

export default function ActivatePage({ params }: { params: Promise<{ token: string }> }) {
  const token = use(params).token.toUpperCase();
  return <ConfigGate><Activate token={token} /></ConfigGate>;
}

function Activate({ token }: { token: string }) {
  const { lang } = useLang();
  const t = T[lang];
  const { user, loading } = useAuth();
  const [status, setStatus] = useState<QrStatus | "missing" | "error" | null>(null);
  const [done, setDone] = useState(false);
  const [code, setCode] = useState("");
  const [prefilled, setPrefilled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [transferMode, setTransferMode] = useState(false);
  /** The signed-in user already owns this QR (e.g. page reloaded right after activating): show "ready", not "already active". */
  const [owner, setOwner] = useState<"unknown" | "mine" | "other">("unknown");
  const form = useForm<ProfileInput>({ resolver: zodResolver(profileSchema), defaultValues: { username: "", link: "", displayName: "", vehicleNickname: "", description: "" } });

  // Prefill from ?code=… or #code=… then remove it from the address bar so it doesn't linger in history.
  useEffect(() => {
    const fromQuery = new URLSearchParams(window.location.search).get("code");
    const fromHash = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("code");
    const c = fromQuery || fromHash;
    if (c) {
      setCode(formatCode(c)); setPrefilled(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    if (!isValidTokenShape(token)) { setStatus("missing"); return; }
    getPublicQr(token).then((q) => setStatus(q ? q.status : "missing")).catch(() => setStatus("error"));
  }, [token]);

  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!uid || (status !== "active" && status !== "inactive")) { setOwner("other"); return; }
    let alive = true;
    setOwner("unknown");
    void isOwnedBy(token, uid).then((mine) => { if (alive) setOwner(mine ? "mine" : "other"); });
    return () => { alive = false; };
  }, [token, uid, status]);

  async function onSubmit(values: ProfileInput) {
    if (!user) return;
    setBusy(true);
    setCodeError(null);
    try {
      await ensureUserDoc(user.uid, user.displayName, user.email).catch(() => undefined);
      await claimQr({ token, code, uid: user.uid, profile: values });
      setStatus("active"); // the QR is active now: never fall back to "already active" or to the transfer wording
      setDone(true);
    } catch (e) {
      if (e instanceof ActivationError) {
        const msg = e.kind === "input" ? e.message : e.kind === "code" ? t.shape : t[e.kind];
        if (e.kind !== "input") setCodeError(msg);
        toast.error(msg);
      }
      else toast.error(friendlyError(e));
    } finally { setBusy(false); }
  }

  const isTransfer = status === "active" || status === "inactive";
  // An already-active QR is for visitors: only show the transfer form to someone who says they have a transfer code
  // (or arrived with one in the link).
  const checkingOwner = !done && !loading && isTransfer && !!uid && owner === "unknown";
  const showMine = !done && !loading && isTransfer && owner === "mine" && !prefilled && !transferMode;
  const showAlreadyActive = !done && !loading && !checkingOwner && isTransfer && !prefilled && !transferMode && owner !== "mine";
  const canActivate = !done && !loading && !checkingOwner && status !== null && ["unclaimed", "active", "inactive"].includes(status) && !showAlreadyActive && !showMine;
  const step = done ? 3 : user ? 2 : 1;

  return (
    <main className="mx-auto flex min-h-[100svh] max-w-md flex-col px-4 pb-[40svh] pt-safe sm:pb-safe">
      <header className="flex items-center justify-between py-4"><Logo /><LangToggle /></header>
      {(status === null || loading || checkingOwner) && <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-64" /></div>}
      {status === "missing" && <Card><h1 className="text-xl font-semibold text-forest">{t.notFound}</h1><p className="mt-1 text-sm text-muted">{t.notFoundBody}</p></Card>}
      {status === "error" && <Card><h1 className="text-xl font-semibold text-forest">{t.loadErr}</h1><p className="mt-1 text-sm text-muted">{t.loadErrBody}</p></Card>}
      {status === "suspended" && <Card><h1 className="text-xl font-semibold text-forest">{t.suspended}</h1><p className="mt-1 text-sm text-muted">{t.suspendedBody}</p></Card>}

      {showAlreadyActive && (
        <Card className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald" />
          <h1 className="text-xl font-semibold text-forest">{t.activeTitle}</h1>
          <p className="text-sm text-muted">{t.activeBody}</p>
          <Link href={`/q/${token}`} className={linkButtonClass("primary", "lg") + " w-full"}>{t.openQr}</Link>
          <Button variant="ghost" className="w-full" onClick={() => setTransferMode(true)}>{t.haveTransfer}</Button>
        </Card>
      )}

      {showMine && (
        <Card className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald" />
          <h1 className="text-2xl font-semibold text-forest">{t.mineTitle}</h1>
          <p className="text-sm text-muted">{t.mineBody}</p>
          <Link href={`/q/${token}`} className={linkButtonClass("primary", "lg") + " w-full"}>{t.preview}</Link>
          <Link href="/dashboard" className={linkButtonClass("secondary") + " w-full"}>{t.dashboard}</Link>
        </Card>
      )}

      {done && (
        <Card className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald" />
          <h1 className="text-2xl font-semibold text-forest">{t.ready}</h1>
          <p className="text-sm text-muted">{t.readyBody}</p>
          <Link href={`/q/${token}`} className={linkButtonClass("primary", "lg") + " w-full"}>{t.preview}</Link>
          <Link href="/dashboard" className={linkButtonClass("secondary") + " w-full"}>{t.dashboard}</Link>
        </Card>
      )}

      {canActivate && (
        <div className="space-y-4">
          <div className="space-y-1.5 pt-2">
            <h1 className="text-2xl font-semibold tracking-tight text-forest">{isTransfer ? t.transferTitle : t.title}</h1>
            <p className="text-[15px] text-muted">{isTransfer ? t.transferIntro : t.intro}</p>
          </div>
          <ol className="flex items-center gap-2 text-xs font-medium" aria-label="Steps">
            {[t.step1, t.step2, t.step3].map((label, i) => (
              <li key={label} className={cn("flex flex-1 items-center gap-1.5 rounded-lg px-2 py-1.5", step === i + 1 ? "bg-forest text-white" : step > i + 1 ? "bg-mint text-forest" : "bg-forest/5 text-muted")}>
                {step > i + 1 ? <Check className="h-3.5 w-3.5" /> : <span>{i + 1}</span>}<span className="truncate">{label}</span>
              </li>))}
          </ol>

          {!user ? (
            <Card className="space-y-4">
              <p className="text-sm text-ink">{t.authIntro}</p>
              <AuthForm defaultMode="register" />
            </Card>
          ) : (
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <p className="flex items-center justify-between gap-2 text-xs text-muted"><span className="truncate">{t.signedIn} {user.email}</span><button type="button" className="shrink-0 underline" onClick={() => signOut()}>{t.signOut}</button></p>
              <Card className="space-y-4">
                <Input label={isTransfer ? t.transferCode : t.code} placeholder={t.codePh} value={code} onChange={(e) => { setCode(formatCode(e.target.value)); setPrefilled(false); setCodeError(null); }}
                  autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={19} className="font-mono tracking-wider"
                  hint={prefilled ? t.prefilled : isTransfer ? t.codeHintTransfer : t.codeHint} error={codeError ?? undefined} />
                <ProfileFields form={form} />
              </Card>
              <Button type="submit" size="lg" className="w-full" loading={busy}>{isTransfer ? t.submitTransfer : t.submit}</Button>
              <p className="text-center text-xs text-muted">{t.never}</p>
            </form>
          )}
        </div>
      )}
    </main>
  );
}
