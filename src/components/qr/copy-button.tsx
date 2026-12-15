"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui";
import { copyText } from "@/lib/utils";

export function CopyButton({ text, label, doneLabel = "Copied", variant = "secondary", size = "md", className, disabled }: { text: string; label: string; doneLabel?: string; variant?: "primary" | "secondary" | "ghost"; size?: "sm" | "md" | "lg"; className?: string; disabled?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <Button variant={variant} size={size} className={className} disabled={disabled} onClick={async () => { if (await copyText(text)) { setDone(true); setTimeout(() => setDone(false), 1800); } }}>
      {done ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}<span>{done ? doneLabel : label}</span>
    </Button>
  );
}
