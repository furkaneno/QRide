import { MessageCircle, ShieldCheck } from "lucide-react";
import { QrImage } from "@/components/qr/qr-image";
import { LogoMark } from "@/components/layout/logo";
import { SITE } from "@/config/site";

/** Original product mockup: windshield, black acrylic tag with QR, phone showing the public page. No third-party logos. */
export function HeroMockup() {
  return (
    <div className="relative mx-auto w-full max-w-[520px]" aria-hidden>
      <div className="relative aspect-[5/4] overflow-hidden rounded-[2rem] bg-forest">
        <div className="absolute inset-x-[6%] top-[8%] h-[70%] bg-gradient-to-br from-white/25 via-white/5 to-transparent" style={{ clipPath: "polygon(8% 0, 92% 0, 100% 100%, 0 100%)" }} />
        <div className="absolute inset-x-[6%] top-[8%] h-[70%] opacity-40" style={{ clipPath: "polygon(8% 0, 92% 0, 100% 100%, 0 100%)", background: "repeating-linear-gradient(115deg, transparent 0 38px, rgba(255,255,255,.12) 38px 40px)" }} />
        <div className="absolute inset-x-0 bottom-0 h-[26%] bg-charcoal" />
        <div className="absolute left-[10%] top-[16%] w-[42%] rotate-[-3deg] rounded-2xl bg-charcoal p-[5%] shadow-[0_20px_40px_-10px_rgba(0,0,0,.6)] ring-1 ring-white/15">
          <div className="mb-[6%] flex items-center justify-between text-white"><div className="flex items-center gap-1.5"><LogoMark className="h-5 w-5" /><span className="text-[11px] font-semibold">{SITE.name}</span></div><span className="text-[8px] text-white/60">Scan to contact</span></div>
          <div className="rounded-lg bg-white p-[5%]"><QrImage value={SITE.url} size={256} className="rounded-none" /></div>
        </div>
      </div>
      <div className="absolute -bottom-6 right-[3%] w-[40%] min-w-[150px] rotate-[3deg] rounded-[1.6rem] border-[5px] border-charcoal bg-paper p-3 shadow-[0_24px_48px_-12px_rgba(0,0,0,.45)]">
        <div className="mx-auto mb-2 h-1 w-8 rounded-full bg-charcoal/20" />
        <p className="text-[11px] font-semibold leading-tight text-forest">Contact the vehicle owner</p>
        <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-white p-1.5 ring-1 ring-forest/10"><span className="grid h-6 w-6 place-items-center rounded-md bg-forest text-lime"><MessageCircle className="h-3.5 w-3.5" /></span><span className="text-[11px] font-semibold text-forest">@furkan34</span></div>
        <div className="mt-1.5 space-y-1">{["Your vehicle is blocking the exit…", "Your headlights appear to be on."].map((m, i) => <div key={m} className={`rounded-md border p-1.5 text-[8.5px] leading-snug ${i === 0 ? "border-emerald bg-mint" : "border-forest/15 bg-white"}`}>{m}</div>)}</div>
        <div className="mt-2 flex items-center justify-center gap-1 rounded-lg bg-emerald py-1.5 text-[9px] font-medium text-white"><ShieldCheck className="h-3 w-3" />Continue</div>
      </div>
    </div>
  );
}
