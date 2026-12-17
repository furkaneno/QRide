"use client";
import { forwardRef, useEffect, useId } from "react";
import { Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "md" | "lg" | "sm"; loading?: boolean };
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button({ className, variant = "primary", size = "md", loading, children, disabled, ...p }, r) {
  return (
    <button ref={r} disabled={disabled || loading} {...p}
      className={cn("inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 active:scale-[.99]",
        size === "sm" && "h-9 px-3 text-sm", size === "md" && "h-11 px-5 text-sm", size === "lg" && "h-14 px-6 text-base",
        variant === "primary" && "bg-emerald text-white hover:bg-emerald-dark",
        variant === "secondary" && "border border-forest/15 bg-white text-forest hover:bg-mint/60",
        variant === "ghost" && "text-forest hover:bg-forest/5",
        variant === "danger" && "bg-red-600 text-white hover:bg-red-700", className)}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {/* The label lives in its own element (display: contents keeps the layout): when a translator / extension rewrites
          a bare text node, React can no longer insert the spinner next to it and the whole page crashed on tap. */}
      <span className="contents">{children}</span>
    </button>
  );
});

export const linkButtonClass = (variant: "primary" | "secondary" | "ghost" = "primary", size: "md" | "lg" = "md") =>
  cn("inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors", size === "lg" ? "h-14 px-6 text-base" : "h-11 px-5 text-sm",
    variant === "primary" && "bg-emerald text-white hover:bg-emerald-dark", variant === "secondary" && "border border-forest/15 bg-white text-forest hover:bg-mint/60", variant === "ghost" && "text-forest hover:bg-forest/5");

type FieldProps = { label: string; error?: string; hint?: string };

/** Sensible keyboard behaviour per field type (can always be overridden by the caller): no auto-capital / auto-correct for e-mail and passwords. */
const typeDefaults = (type?: string): React.InputHTMLAttributes<HTMLInputElement> =>
  type === "email" ? { inputMode: "email", autoCapitalize: "none", autoCorrect: "off", spellCheck: false }
  : type === "password" ? { autoCapitalize: "none", autoCorrect: "off", spellCheck: false }
  : {};
export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & FieldProps & { prefix?: string }>(function Input({ label, error, hint, prefix, className, id, ...p }, r) {
  const auto = useId();
  const fid = id ?? p.name ?? auto;
  return (
    <div className="space-y-1.5">
      <label htmlFor={fid} className="text-sm font-medium text-ink">{label}</label>
      {/* ONE layer: the wrapper's own border turns green while typing. No halo ring, and the <input> inside has no outline. */}
      <div className={cn("flex h-12 items-center rounded-xl border bg-white px-3.5 transition-colors", error ? "border-red-500" : "border-forest/15 focus-within:border-emerald")}>
        {prefix && <span className="mr-1 select-none text-muted">{prefix}</span>}
        {/* text-base = 16 px: iOS Safari zooms the page into any smaller field */}
        <input ref={r} id={fid} aria-invalid={!!error} {...typeDefaults(p.type)} {...p} className={cn("h-full w-full min-w-0 appearance-none bg-transparent text-base outline-none placeholder:text-muted/60", className)} />
      </div>
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
    </div>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps>(function Textarea({ label, error, hint, id, className, ...p }, r) {
  const auto = useId();
  const fid = id ?? p.name ?? auto;
  return (
    <div className="space-y-1.5">
      <label htmlFor={fid} className="text-sm font-medium text-ink">{label}</label>
      <textarea ref={r} id={fid} aria-invalid={!!error} className={cn("min-h-24 w-full appearance-none rounded-xl border bg-white p-3.5 text-base outline-none transition-colors placeholder:text-muted/60", error ? "border-red-500" : "border-forest/15 focus:border-emerald", className)} {...p} />
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
    </div>
  );
});

export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn("rounded-2xl border border-forest/10 bg-white p-5 shadow-card sm:p-6", className)} {...p} />;

const badgeTone = { active: "bg-mint text-forest", unclaimed: "bg-amber-100 text-amber-900", inactive: "bg-stone-200 text-stone-700", suspended: "bg-red-100 text-red-800", info: "bg-lime/50 text-forest" } as const;
export const Badge = ({ tone = "info", children }: { tone?: keyof typeof badgeTone; children: React.ReactNode }) => (
  <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", badgeTone[tone])}>{children}</span>
);

export const Skeleton = ({ className }: { className?: string }) => <div className={cn("animate-pulse rounded-xl bg-forest/10", className)} aria-hidden />;

export function Dialog({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-charcoal/50 p-0 sm:items-center sm:p-4" onClick={onClose} role="presentation">
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className={cn("pb-safe max-h-[calc(92dvh-var(--kb,0px))] w-full overflow-y-auto scroll-pb-24 rounded-t-3xl bg-white p-6 shadow-card sm:rounded-3xl", wide ? "max-w-2xl" : "max-w-md")}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold text-forest">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-muted hover:bg-forest/5"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: React.ReactNode; title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-forest/20 bg-white/60 px-6 py-12 text-center">
      <div className="mb-4 rounded-2xl bg-mint p-3 text-forest">{icon}</div>
      <h3 className="text-lg font-semibold text-forest">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
