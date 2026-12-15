"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button, Input } from "@/components/ui";
import { useLang } from "@/hooks/use-lang";
import { resetPassword, signIn, signUp } from "@/lib/firebase-auth";
import { friendlyError } from "@/lib/firestore";
import { loginSchema, registerSchema } from "@/lib/validation";
import { cn } from "@/lib/utils";

const formSchema = loginSchema.extend({ displayName: z.string().trim().max(60).optional() });
type Form = z.infer<typeof formSchema>;

const T = {
  en: { login: "Log in", register: "Create account", name: "Full name", email: "Email", password: "Password", forgot: "Forgot password?", needEmail: "Enter your email first.", resetSent: "If the account exists, a reset email is on its way.", needName: "Enter your full name.", note: "Your email is used only to sign in. We never ask for your phone number." },
  tr: { login: "Giriş Yap", register: "Hesap Oluştur", name: "Ad Soyad", email: "E-posta", password: "Şifre", forgot: "Şifremi unuttum", needEmail: "Önce e-posta adresinizi yazın.", resetSent: "Bu e-posta ile kayıtlı bir hesap varsa, şifre sıfırlama bağlantısı gönderildi.", needName: "Adınızı ve soyadınızı yazın.", note: "E-posta adresiniz yalnızca giriş için kullanılır. Telefon numaranızı asla istemeyiz." },
} as const;

/** Log in / create account without leaving the current page. Auth state updates through AuthProvider. */
export function AuthForm({ defaultMode = "login", onSuccess }: { defaultMode?: "login" | "register"; onSuccess?: () => void }) {
  const { lang } = useLang();
  const t = T[lang];
  const [mode, setMode] = useState<"login" | "register">(defaultMode);
  const [busy, setBusy] = useState(false);
  const form = useForm<Form>({ resolver: zodResolver(formSchema), defaultValues: { email: "", password: "", displayName: "" } });
  const { register, handleSubmit, formState: { errors }, getValues, setError } = form;

  async function submit(v: Form) {
    if (mode === "register" && !registerSchema.shape.displayName.safeParse(v.displayName ?? "").success) {
      setError("displayName", { message: t.needName });
      return;
    }
    setBusy(true);
    try {
      if (mode === "login") await signIn(v.email, v.password); else await signUp(v.email, v.password, (v.displayName ?? "").trim());
      onSuccess?.();
    } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 rounded-xl bg-forest/5 p-1 text-sm font-medium" role="tablist">
        {(["register", "login"] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cn("rounded-lg py-2", mode === m ? "bg-white text-forest shadow-sm" : "text-muted")}>{t[m]}</button>
        ))}
      </div>
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        {mode === "register" && <Input label={t.name} autoComplete="name" error={errors.displayName?.message} {...register("displayName")} />}
        <Input label={t.email} type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <Input label={t.password} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} error={errors.password?.message} {...register("password")} />
        <Button type="submit" size="lg" className="w-full" loading={busy}>{t[mode]}</Button>
      </form>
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
