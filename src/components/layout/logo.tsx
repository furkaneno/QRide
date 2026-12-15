import Link from "next/link";
import { LOGO } from "@/config/logo";
import { SITE } from "@/config/site";
import { cn } from "@/lib/utils";

/** QRwith mark on a white rounded tile: scan frame + chat bubble. Pure SVG, scales to any size. */
export function LogoMark({ className }: { className?: string }) {
  const [cx, cy] = LOGO.glyphCenter;
  const pal = LOGO.light;
  return (
    <svg viewBox="0 0 192 192" className={cn("h-8 w-8 shrink-0", className)} role="img" aria-label={SITE.name}>
      <rect x="1.5" y="1.5" width="189" height="189" rx="43" fill={pal.tile} stroke={pal.edge} strokeOpacity=".16" strokeWidth="3" />
      <g transform={`translate(96 96) scale(${LOGO.tileScale}) translate(${-cx} ${-cy})`}>
        <g fill="none" stroke={pal.frame} strokeWidth={LOGO.bracketWidth} strokeLinecap="round" strokeLinejoin="miter">
          {LOGO.brackets.map((d) => <path key={d} d={d} />)}
        </g>
        <path d={LOGO.bubble} fill={pal.bubble} />
        <g fill="none" stroke={pal.lines} strokeWidth={LOGO.lineWidth} strokeLinecap="round">
          {LOGO.lines.map((d) => <path key={d} d={d} />)}
        </g>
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
