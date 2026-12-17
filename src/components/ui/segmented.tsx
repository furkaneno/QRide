"use client";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> { value: T; label: ReactNode; disabled?: boolean }

/**
 * One look for every two/three-way switch: a rounded pill, the chosen option sits on a raised white pill with a small
 * green mark underneath. `tabs` = role tablist/tab (switching a view), `group` = buttons with aria-pressed (choosing a value).
 */
export function Segmented<T extends string>({ options, value, onChange, variant = "group", ariaLabel, size = "md", fullWidth = false, light = false, uppercase = false, className }: {
  options: SegmentedOption<T>[]; value: T; onChange: (v: T) => void; variant?: "tabs" | "group"; ariaLabel?: string;
  size?: "sm" | "md"; fullWidth?: boolean; light?: boolean; uppercase?: boolean; className?: string;
}) {
  return (
    <div role={variant === "tabs" ? "tablist" : "group"} aria-label={ariaLabel}
      className={cn("grid grid-flow-col auto-cols-fr items-stretch rounded-full border p-1", fullWidth ? "w-full" : "inline-grid",
        light ? "border-white/25 bg-white/10" : "border-forest/15 bg-[#EEF2EF]", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" disabled={o.disabled} onClick={() => onChange(o.value)}
            {...(variant === "tabs" ? { role: "tab", "aria-selected": on } : { "aria-pressed": on })}
            className={cn("relative rounded-full font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/60 disabled:cursor-not-allowed disabled:opacity-40",
              size === "sm" ? "px-3.5 pb-2 pt-1 text-xs" : "px-5 pb-2.5 pt-2 text-sm", uppercase && "uppercase",
              on ? "bg-white font-semibold text-forest shadow-[0_6px_14px_-6px_rgba(18,60,50,0.35)]" : light ? "text-white/75 hover:text-white" : "text-muted hover:text-forest")}>
            {o.label}
            {on && <span aria-hidden className={cn("absolute bottom-1 left-1/2 h-[3px] w-3 -translate-x-1/2 rounded-full", light ? "bg-forest/40" : "bg-emerald/45")} />}
          </button>
        );
      })}
    </div>
  );
}
