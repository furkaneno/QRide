"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button, Input } from "@/components/ui";
import { LegalDialog } from "@/components/legal/legal-dialog";
import { GIZLILIK, KVKK, type LegalDoc } from "@/config/legal";
import { useLang } from "@/hooks/use-lang";
import { resetPassword, signIn, signUp } from "@/lib/firebase-auth";
import { friendlyError } from "@/lib/firestore";
import { loginSchema, registerSchema } from "@/lib/validation";
import { cn } from "@/lib/utils";

const formSchema = loginSchema.extend({ displayName: z.string().trim().max(60).optional() });
type Form = z.infer<typeof formSchema>;

const T = {
  en: { login: "Log in", register: "Create account", name: "Full name", email: "Email", password: "Password", forgot: "Forgot password?", needEmail: "Enter your email first.", resetSent: "If the account exists, a reset email is on its way.", needName: "Enter your full name.", consentPre: "I have read and accept the", consentAnd: "and the", consentPost: ".", consentNeeded: "Please tick the box to accept the Aydınlatma Metni and Gizlilik Politikası and continue.", note: "Your email is used only to sign in. We never ask for your phone number." },
  tr: { login: "Giriş Yap", register: "Hesap Oluştur", name: "Ad Soyad", email: "E-posta", password: "Şifre", forgot: "Şifremi unuttum", needEmail: "Önce e-posta adresinizi yazın.", resetSent: "Bu e-posta ile kayıtlı bir hesap varsa, şifre sıfırlama bağlantısı gönderildi.", needName: "Adınızı ve soyadınızı yazın.", consentPre: "", consentAnd: "ve", consentPost: "’nı okudum, kabul ediyorum.", consentNeeded: "Devam etmek için Aydınlatma Metni ve Gizlilik Politikası kutusunu işaretleyin.", note: "E-posta adresiniz yalnızca giriş için kullanılır. Telefon numaranızı asla istemeyiz." },
} as const;

/** Log in / create account without leaving the current page. Auth state updates through AuthProvider. */
export function AuthForm({ defaultMode = "login", onSuccess, requirePolicies = true }: { defaultMode?: "login" | "register"; onSuccess?: () => void; /** Mandatory consent checkbox on the account-creation form only (never on log in). */ requirePolicies?: boolean }) {
  const { lang } = useLang();
  const t = T[lang];
  const [mode, setMode] = useState<"login" | "register">(defaultMode);
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const [viewer, setViewer] = useState<LegalDoc | null>(null);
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
      <div className="grid grid-cols-2 rounded-xl bg-forest/5 p-1 text-sm font-medium" role="tablist">
        {(["register", "login"] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setConsentError(false); }} className={cn("rounded-lg py-2", mode === m ? "bg-white text-forest shadow-sm" : "text-muted")}>{t[m]}</button>
        ))}
      </div>
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        {mode === "register" && <Input label={t.name} autoComplete="name" error={errors.displayName?.message} {...register("displayName")} />}
        <Input label={t.email} type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <Input label={t.password} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} error={errors.password?.message} {...register("password")} />
        {needsConsent && (
          <div className="space-y-1.5">
            <div className="flex items-start gap-3 text-sm text-ink">
              <input id="accept-policies" type="checkbox" checked={accepted} aria-invalid={consentError && !accepted} aria-describedby={consentError && !accepted ? "accept-policies-error" : undefined}
                onChange={(e) => { setAccepted(e.target.checked); if (e.target.checked) setConsentError(false); }} className="mt-1 h-5 w-5 shrink-0 accent-emerald" />
              <label htmlFor="accept-policies" className="leading-relaxed">
                {t.consentPre && <>{t.consentPre} </>}
                <button type="button" onClick={() => setViewer(KVKK)} className="font-medium text-emerald underline">Aydınlatma Metni</button>{" "}{t.consentAnd}{" "}
                <button type="button" onClick={() => setViewer(GIZLILIK)} className="font-medium text-emerald underline">Gizlilik Politikası</button>{t.consentPost}
              </label>
            </div>
            {consentError && !accepted && <p id="accept-policies-error" role="alert" className="text-sm font-medium text-red-700">{t.consentNeeded}</p>}
          </div>
        )}
        <Button type="submit" size="lg" className="w-full" loading={busy}>{t[mode]}</Button>
      </form>
      <LegalDialog doc={viewer} onClose={() => setViewer(null)} />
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
