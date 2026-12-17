"use client";
import { Info } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";
import { Input, Textarea } from "@/components/ui";
import { useLang } from "@/hooks/use-lang";
import type { ProfileInput } from "@/lib/validation";

const T = {
  en: {
    user: "WhatsApp username", userPh: "yourname", userHint: "Your WhatsApp username allows people to contact you without needing to know your phone number. Never enter your phone number here.",
    name: "Display name (optional)", namePh: "Furkan", nick: "Vehicle nickname (optional)", nickPh: "Blue Corolla", desc: "Short description (optional)", descPh: "Shown to people who scan your QR",
  },
  tr: {
    user: "WhatsApp kullanıcı adı", userPh: "kullaniciadiniz", userHint: "WhatsApp kullanıcı adınız, telefon numaranızı paylaşmadan size ulaşılmasını sağlar. Buraya asla telefon numaranızı yazmayın.",
    name: "Görünen ad (isteğe bağlı)", namePh: "Ahmet", nick: "Araç takma adı (isteğe bağlı)", nickPh: "Mavi Corolla", desc: "Kısa açıklama (isteğe bağlı)", descPh: "QR kodunuzu tarayanlara gösterilir",
  },
} as const;

export function ProfileFields({ form, withOptional = true }: { form: UseFormReturn<ProfileInput>; withOptional?: boolean }) {
  const { lang } = useLang();
  const t = T[lang];
  const { register, formState: { errors } } = form;
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Input label={t.user} prefix="@" placeholder={t.userPh} inputMode="text" enterKeyHint="next" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" error={errors.username?.message} {...register("username")} />
        <p className="flex gap-1.5 text-xs text-muted"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{t.userHint}</p>
      </div>
      {withOptional && (
        <>
          <Input label={t.name} placeholder={t.namePh} autoComplete="nickname" enterKeyHint="next" error={errors.displayName?.message} {...register("displayName")} />
          <Input label={t.nick} placeholder={t.nickPh} autoComplete="off" enterKeyHint="next" error={errors.vehicleNickname?.message} {...register("vehicleNickname")} />
          <Textarea label={t.desc} rows={2} placeholder={t.descPh} error={errors.description?.message} {...register("description")} />
        </>
      )}
    </div>
  );
}
