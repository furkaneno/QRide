"use client";
import { Info } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";
import { Input, Textarea } from "@/components/ui";
import { useLang } from "@/hooks/use-lang";
import type { ProfileInput } from "@/lib/validation";

const T = {
  en: {
    user: "WhatsApp username", userHint: "Your WhatsApp username allows people to contact you without needing to know your phone number. Never enter your phone number here.",
    link: "WhatsApp profile or communication link (recommended)", linkPh: "https://wa.me/yourname",
    linkHint: "Paste the link WhatsApp gives you for your username. With it, the visitor's \"Open WhatsApp\" button opens your chat directly with the message filled in. Links containing a phone number are rejected.",
    name: "Display name (optional)", nick: "Vehicle nickname (optional)", nickPh: "Blue Corolla", desc: "Short description (optional)", descPh: "Shown to people who scan your QR",
  },
  tr: {
    user: "WhatsApp kullanıcı adı", userHint: "WhatsApp kullanıcı adınız, telefon numaranızı bilmeden size ulaşılmasını sağlar. Buraya asla telefon numaranızı yazmayın.",
    link: "WhatsApp profil veya iletişim bağlantısı (önerilir)", linkPh: "https://wa.me/kullaniciadiniz",
    linkHint: "WhatsApp'ın kullanıcı adınız için verdiği bağlantıyı yapıştırın. Böylece ziyaretçinin \"WhatsApp'ı Aç\" butonu doğrudan sohbetinizi mesaj yazılı olarak açar. Telefon numarası içeren bağlantılar kabul edilmez.",
    name: "Görünen ad (isteğe bağlı)", nick: "Araç takma adı (isteğe bağlı)", nickPh: "Mavi Corolla", desc: "Kısa açıklama (isteğe bağlı)", descPh: "QR'ınızı tarayanlara gösterilir",
  },
} as const;

export function ProfileFields({ form, withOptional = true }: { form: UseFormReturn<ProfileInput>; withOptional?: boolean }) {
  const { lang } = useLang();
  const t = T[lang];
  const { register, formState: { errors } } = form;
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Input label={t.user} prefix="@" placeholder="yourname" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" error={errors.username?.message} {...register("username")} />
        <p className="flex gap-1.5 text-xs text-muted"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{t.userHint}</p>
      </div>
      <Input label={t.link} placeholder={t.linkPh} inputMode="url" autoCapitalize="none" spellCheck={false} hint={t.linkHint} error={errors.link?.message} {...register("link")} />
      {withOptional && (
        <>
          <Input label={t.name} placeholder="Furkan" error={errors.displayName?.message} {...register("displayName")} />
          <Input label={t.nick} placeholder={t.nickPh} error={errors.vehicleNickname?.message} {...register("vehicleNickname")} />
          <Textarea label={t.desc} rows={2} placeholder={t.descPh} error={errors.description?.message} {...register("description")} />
        </>
      )}
    </div>
  );
}
