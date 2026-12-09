import Link from "next/link";
import { LOGO } from "@/config/logo";
import { SITE } from "@/config/site";
import { cn } from "@/lib/utils";

/** QRide mark on a dark rounded tile: scan frame + chat bubble. Pure SVG, scales to any size. */
export function LogoMark({ className }: { className?: string }) {
  const [cx, cy] = LOGO.glyphCenter;
  return (
    <svg viewBox="0 0 192 192" className={cn("h-8 w-8 shrink-0", className)} role="img" aria-label={SITE.name}>
      <rect width="192" height="192" rx="44" fill={LOGO.dark} />
      <g transform={`translate(96 96) scale(${LOGO.tileScale}) translate(${-cx} ${-cy})`}>
        <g fill="none" stroke={LOGO.green} strokeWidth={LOGO.bracketWidth} strokeLinecap="round" strokeLinejoin="miter">
          {LOGO.brackets.map((d) => <path key={d} d={d} />)}
        </g>
        <path d={LOGO.bubble} fill={LOGO.green} />
        <g fill="none" stroke={LOGO.dark} strokeWidth={LOGO.lineWidth} strokeLinecap="round">
          {LOGO.lines.map((d) => <path key={d} d={d} />)}
        </g>
        <path d={LOGO.underline} fill="none" stroke={LOGO.green} strokeWidth={LOGO.underlineWidth} strokeLinecap="round" opacity={LOGO.underlineOpacity} />
      </g>
    </svg>
  );
}

export function Logo({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5" aria-label={SITE.name}>
      <LogoMark />
      <span className={cn("text-lg font-semibold tracking-tight", light ? "text-white" : "text-forest")}>{SITE.name}</span>
    </Link>
  );
}
