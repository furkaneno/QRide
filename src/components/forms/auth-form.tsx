"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button, Input } from "@/components/ui";
import { LegalDialog } from "@/components/legal/legal-dialog";
import { Segmented } from "@/components/ui/segmented";
import { useLang } from "@/hooks/use-lang";
import { resetPassword, signIn, signUp } from "@/lib/firebase-auth";
import { friendlyError } from "@/lib/firestore";
import { loginSchema, registerSchema } from "@/lib/validation";

const formSchema = loginSchema.extend({ displayName: z.string().trim().max(60).optional() });
type Form = z.infer<typeof formSchema>;

const T = {
  en: { login: "Log in", register: "Create account", name: "Full name", email: "Email", password: "Password", forgot: "Forgot password?", needEmail: "Enter your email first.", resetSent: "If the account exists, a reset email is on its way.", needName: "Enter your full name.", consentPre: "I have read and accept the", kvkkLink: "KVKK Privacy Notice", consentAnd: "and the", privacyLink: "Privacy Policy", consentPost: ".", consentNeeded: "Please tick the box to accept the KVKK Privacy Notice and the Privacy Policy and continue.", note: "Your email is used only to sign in. We never ask for your phone number." },
  tr: { login: "Giriş Yap", register: "Hesap Oluştur", name: "Ad Soyad", email: "E-posta", password: "Şifre", forgot: "Şifremi unuttum", needEmail: "Önce e-posta adresinizi yazın.", resetSent: "Bu e-posta ile kayıtlı bir hesap varsa, şifre sıfırlama bağlantısı gönderildi.", needName: "Adınızı ve soyadınızı yazın.", consentPre: "", kvkkLink: "Aydınlatma Metni", consentAnd: "ve", privacyLink: "Gizlilik Politikası", consentPost: "’nı okudum, kabul ediyorum.", consentNeeded: "Devam etmek için Aydınlatma Metni ve Gizlilik Politikası kutusunu işaretleyin.", note: "E-posta adresiniz yalnızca giriş için kullanılır. Telefon numaranızı asla istemeyiz." },
} as const;

/** Log in / create account without leaving the current page. Auth state updates through AuthProvider. */
export function AuthForm({ defaultMode = "login", onSuccess, requirePolicies = true }: { defaultMode?: "login" | "register"; onSuccess?: () => void; /** Mandatory consent checkbox on the account-creation form only (never on log in). */ requirePolicies?: boolean }) {
  const { lang } = useLang();
  const t = T[lang];
  const [mode, setMode] = useState<"login" | "register">(defaultMode);
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const [viewer, setViewer] = useState<"kvkk" | "gizlilik" | null>(null);
  const needsConsent = mode === "register" && requirePolicies;
  const form = useForm<Form>({ resolver: zodResolver(formSchema), defaultValues: { email: "", password: "", displayName: "" } });
  const { register, handleSubmit, formState: { errors }, getValues, setError } = form;

  async function submit(v: Form) {
    if (mode === "register" && !registerSchema.shape.displayName.safeParse(v.displayName ?? "").success) {
      setError("displayName", { message: t.needName });
      return;
    }
    if (needsConsent && !accepted) { setConsentError(true); return; } // blocked until the box is ticked
    setBusy(true);
    try {
      if (mode === "login") await signIn(v.email, v.password); else await signUp(v.email, v.password, (v.displayName ?? "").trim(), needsConsent && accepted);
      onSuccess?.();
    } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <Segmented variant="tabs" fullWidth value={mode} onChange={(m) => { setMode(m); setConsentError(false); }}
        options={[{ value: "register", label: t.register }, { value: "login", label: t.login }]} />
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        {mode === "register" && <Input label={t.name} autoComplete="name" autoCapitalize="words" enterKeyHint="next" error={errors.displayName?.message} {...register("displayName")} />}
        <Input label={t.email} type="email" autoComplete="email" enterKeyHint="next" error={errors.email?.message} {...register("email")} />
        <Input label={t.password} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} enterKeyHint="go" error={errors.password?.message} {...register("password")} />
        {needsConsent && (
          <div className="space-y-1.5">
            <div className="flex items-start gap-3 text-sm text-ink">
              <input id="accept-policies" type="checkbox" checked={accepted} aria-invalid={consentError && !accepted} aria-describedby={consentError && !accepted ? "accept-policies-error" : undefined}
                onChange={(e) => { setAccepted(e.target.checked); if (e.target.checked) setConsentError(false); }} className="mt-1 h-5 w-5 shrink-0 accent-emerald" />
              <label htmlFor="accept-policies" className="leading-relaxed">
                {t.consentPre && <>{t.consentPre} </>}
                <button type="button" onClick={() => setViewer("kvkk")} className="font-medium text-emerald underline">{t.kvkkLink}</button>{" "}{t.consentAnd}{" "}
                <button type="button" onClick={() => setViewer("gizlilik")} className="font-medium text-emerald underline">{t.privacyLink}</button>{t.consentPost}
              </label>
            </div>
            {consentError && !accepted && <p id="accept-policies-error" role="alert" className="text-sm font-medium text-red-700">{t.consentNeeded}</p>}
          </div>
        )}
        <Button type="submit" size="lg" className="w-full" loading={busy}>{t[mode]}</Button>
      </form>
      <LegalDialog id={viewer} onClose={() => setViewer(null)} />
      {mode === "login" && (
        <button type="button" className="w-full text-center text-sm text-emerald underline" onClick={async () => {
          const email = getValues("email");
          if (!email) return toast.error(t.needEmail);
          try { await resetPassword(email); toast.success(t.resetSent); } catch (e) { toast.error(friendlyError(e)); }
        }}>{t.forgot}</button>
      )}
      <p className="text-center text-xs text-muted">{t.note}</p>
    </div>
  );
}
