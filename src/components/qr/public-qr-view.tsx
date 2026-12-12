"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, ExternalLink, EyeOff, Lock, MessageCircle, PauseCircle, QrCode, ShieldCheck, WifiOff } from "lucide-react";
import { motion } from "framer-motion";
import { dict } from "@/config/i18n";
import { MAX_CUSTOM_MESSAGE, PRESET_MESSAGES } from "@/config/site";
import { useLang } from "@/hooks/use-lang";
import { isFirebaseConfigured } from "@/lib/firebase";
import { getPublicQr } from "@/lib/qr-service";
import { isValidTokenShape } from "@/lib/token";
import { openExternal, openNewTab } from "@/lib/navigate";
import { copyText } from "@/lib/utils";
import { cleanMessage } from "@/lib/validation";
import { buildContactLink, displayUsername } from "@/lib/whatsapp-service";
import { detectPlatform, homePlan, planLaunch, type LaunchPlan } from "@/lib/whatsapp-launch";
import type { PublicQr } from "@/types";
import { Button, Card, linkButtonClass, Skeleton } from "@/components/ui";
import { LangToggle } from "@/components/layout/site-chrome";
import { Logo } from "@/components/layout/logo";
import { CopyButton } from "./copy-button";
import { cn } from "@/lib/utils";

type Load = { s: "loading" } | { s: "error" } | { s: "notfound" } | { s: "ok"; qr: PublicQr };

export function PublicQrView({ token: rawToken }: { token: string }) {
  const token = rawToken.toUpperCase(); // printed tokens are upper case; tolerate lower-cased links
  const { lang } = useLang();
  const t = dict[lang].pub;
  const [state, setState] = useState<Load>({ s: "loading" });

  const load = useCallback(async () => {
    setState({ s: "loading" });
    if (!isValidTokenShape(token) || !isFirebaseConfigured) return setState({ s: isFirebaseConfigured ? "notfound" : "error" });
    try {
      const qr = await getPublicQr(token);
      setState(qr ? { s: "ok", qr } : { s: "notfound" });
    } catch { setState({ s: "error" }); }
  }, [token]);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col px-4 pb-safe pt-safe">
      <header className="flex items-center justify-between py-4">
        <Logo />
        <LangToggle />
      </header>
      <main className="flex-1 space-y-4 pb-6">
        {state.s === "loading" && <div className="space-y-3"><Skeleton className="h-10 w-3/4" /><Skeleton className="h-24" /><Skeleton className="h-48" /></div>}
        {state.s === "error" && <Notice icon={<WifiOff />} title={t.errorTitle} body={t.errorBody} action={<Button onClick={load}>{t.reload}</Button>} />}
        {state.s === "notfound" && <Notice icon={<QrCode />} title={t.notFoundTitle} body={t.notFoundBody} />}
        {state.s === "ok" && state.qr.status === "inactive" && <Notice icon={<PauseCircle />} title={t.inactiveTitle} body={t.inactiveBody} action={<Link href="/login?next=/dashboard" className="text-sm text-emerald underline">{t.ownerLogin}</Link>} />}
        {state.s === "ok" && state.qr.status === "suspended" && <Notice icon={<Lock />} title={t.suspendedTitle} body={t.suspendedBody} />}
        {state.s === "ok" && state.qr.status === "unclaimed" && (
          <Notice icon={<QrCode />} title={t.unclaimedTitle} body={t.unclaimedBody} action={<Link href={`/activate/${token}${window.location.search}${window.location.hash}`} className={linkButtonClass("primary", "lg") + " w-full"}>{t.activate}</Link>} />
        )}
        {state.s === "ok" && state.qr.status === "active" && <ContactForm qr={state.qr} />}
      </main>
      <footer className="space-y-1 pb-2 text-center text-xs text-muted">
        <p>{t.independent}</p>
        <Link href={`/report?qr=${token}`} className="underline">{t.report}</Link>
      </footer>
    </div>
  );
}

function Notice({ icon, title, body, action }: { icon: React.ReactNode; title: string; body: string; action?: React.ReactNode }) {
  return (
    <Card className="mt-6 space-y-3 text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-mint text-forest [&>svg]:h-6 [&>svg]:w-6">{icon}</div>
      <h1 className="text-xl font-semibold text-forest">{title}</h1>
      <p className="text-sm text-muted">{body}</p>
      {action && <div className="pt-2">{action}</div>}
    </Card>
  );
}

/** The visitor's own draft survives a reload / coming back from WhatsApp. Session-only, on their device, never sent anywhere. */
function readDraft(token: string): { choice: string | null; custom: string } {
  try {
    const v = JSON.parse(sessionStorage.getItem(`qride-draft-${token}`) ?? "null");
    const choice = typeof v?.choice === "string" && (v.choice === "custom" || PRESET_MESSAGES.some((m) => m.id === v.choice)) ? v.choice : null;
    return { choice, custom: typeof v?.custom === "string" ? v.custom.slice(0, MAX_CUSTOM_MESSAGE) : "" };
  } catch { return { choice: null, custom: "" }; }
}

function ContactForm({ qr }: { qr: PublicQr }) {
  const { lang } = useLang();
  const t = dict[lang].pub;
  const [draft] = useState(() => readDraft(qr.token));
  const [choice, setChoice] = useState<string | null>(draft.choice);
  const [custom, setCustom] = useState(draft.custom);
  const [error, setError] = useState<string | null>(null);
  const [launched, setLaunched] = useState<{ plan: LaunchPlan } | null>(null);
  const [copyState, setCopyState] = useState<"ok" | "failed" | null>(null);
  useEffect(() => { try { sessionStorage.setItem(`qride-draft-${qr.token}`, JSON.stringify({ choice, custom })); } catch { /* storage unavailable */ } }, [qr.token, choice, custom]);
  const username = qr.whatsappUsername ?? "";

  const message = choice === "custom" ? cleanMessage(custom) : PRESET_MESSAGES.find((m) => m.id === choice)?.[lang] ?? "";

  const hint = (kind: LaunchPlan["kind"]) => {
    const key = copyState === "ok" ? "Ok" : copyState === "failed" ? "Fail" : "Wait";
    const text = kind === "chat" ? t.hintChat : kind === "username" ? t[`hintUser${key}`] : t[`hintApp${key}`];
    return text.replace("{user}", displayUsername(username));
  };

  useEffect(() => { setCopyState(null); }, [message]); // a changed message makes an old "copied" notice untrue

  /** `home`: skip the chat URL and just open the WhatsApp home screen (safe fallback). The message is copied in every case. */
  async function go(home = false) {
    if (!choice) return setError(t.pickMessage);
    if (!message) return setError(t.empty);
    setError(null);
    // 1) Start the clipboard write FIRST and synchronously, inside the tap (iOS/Android only allow it during a user gesture).
    const copying = copyText(message);
    // 2) Launch WhatsApp straight away from the same tap so popup blockers and iOS/Android scheme rules are satisfied.
    const platform = detectPlatform(navigator.userAgent, navigator.maxTouchPoints);
    const plan = home ? homePlan(platform) : planLaunch(platform, buildContactLink({ username, whatsappLink: qr.whatsappLink, message }));
    setLaunched({ plan });
    if (plan.newTab) {
      openNewTab(plan.url); // this page stays alive, and a popup must be opened synchronously inside the tap
    } else {
      // Same-tab navigation unloads this page, which can cancel a clipboard write that is still pending. Give the copy a
      // moment (at most 0.7 s) to finish first; the tap's user activation is still valid, so the navigation is allowed.
      await Promise.race([copying, new Promise((r) => setTimeout(r, 700))]);
      openExternal(plan.url);
    }
    // 3) Tell the visitor whether the copy worked (shown in the always-visible action bar).
    setCopyState((await copying) ? "ok" : "failed");
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="space-y-4">
      <div className="space-y-1.5 pt-2">
        <h1 className="text-2xl font-semibold leading-tight tracking-tight text-forest">{t.title}</h1>
        <p className="text-[15px] text-muted">{t.sub}</p>
      </div>

      <Card className="flex items-center gap-3.5 !p-4">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-forest text-lime"><MessageCircle className="h-6 w-6" /></div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <p className="max-w-full truncate text-xl font-semibold text-forest" translate="no">{displayUsername(username)}</p>
            <CopyButton text={displayUsername(username)} label={t.copyUser} doneLabel={t.copied} size="sm" className="px-2.5" />
          </div>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted"><ShieldCheck className="h-3.5 w-3.5 text-emerald" />{t.private}</p>
          {(qr.vehicleNickname || qr.displayName) && <p className="mt-0.5 truncate text-xs text-ink">{[qr.displayName, qr.vehicleNickname].filter(Boolean).join(" · ")}</p>}
        </div>
      </Card>
      {qr.description && <p className="px-1 text-sm text-muted">{qr.description}</p>}

      <div role="radiogroup" aria-label={t.pickMessage} className="space-y-2">
        {PRESET_MESSAGES.map((m) => <Choice key={m.id} selected={choice === m.id} onSelect={() => { setChoice(m.id); setError(null); }}>{m[lang]}</Choice>)}
        <Choice selected={choice === "custom"} onSelect={() => { setChoice("custom"); setError(null); }}>{t.custom}</Choice>
        {choice === "custom" && (
          <div className="space-y-1">
            <textarea value={custom} onChange={(e) => setCustom(e.target.value.slice(0, MAX_CUSTOM_MESSAGE))} placeholder={t.placeholder} aria-label={t.custom} maxLength={MAX_CUSTOM_MESSAGE} rows={4}
              className="w-full rounded-xl border border-forest/15 bg-white p-3.5 text-base outline-none focus:border-emerald focus:ring-2 focus:ring-emerald/20" />
            <p className="text-right text-xs text-muted">{custom.length}/{MAX_CUSTOM_MESSAGE} {t.chars}</p>
          </div>
        )}
      </div>

      <p className="text-center text-xs text-muted">{t.note}</p>

      {launched && (
        <Card className="space-y-3 !p-4">
          <p className="text-sm text-ink">{hint(launched.plan.kind)}</p>
          <p className="flex items-center gap-2 border-t border-forest/10 pt-3 text-sm font-medium text-forest"><AlertTriangle className="h-4 w-4 text-amber-600" />{t.fallbackTitle}</p>
          <div className={cn("grid gap-2", launched.plan.kind === "home" ? "grid-cols-1" : "grid-cols-2")}>
            <Button variant="ghost" size="sm" onClick={() => go()}>{t.retry}</Button>
            {launched.plan.kind !== "home" && <Button variant="ghost" size="sm" onClick={() => go(true)}>{t.openHome}</Button>}
          </div>
        </Card>
      )}

      <div className="flex gap-2.5 rounded-xl bg-white/70 p-3 text-xs leading-relaxed text-muted ring-1 ring-forest/10">
        <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-emerald" /><p>{t.privacyNote}</p>
      </div>
      <p className="text-center text-xs text-muted">{t.sentinel}</p>

      <div data-testid="action-bar" className="sticky bottom-0 z-20 -mx-4 space-y-2 border-t border-forest/10 bg-paper/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {copyState && (
          <p role="status" className={cn("flex items-center gap-1.5 text-sm font-medium", copyState === "ok" ? "text-emerald" : "text-amber-800")}>
            {copyState === "ok" ? <Check className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}{copyState === "ok" ? t.copiedNotice : t.copyFailedNotice}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <CopyButton text={message} label={t.copyMsg} doneLabel={t.copied} variant="secondary" className="h-12 px-3" disabled={!message} />
          <Button className="h-12 px-3" onClick={() => go()}><ExternalLink className="h-4 w-4 shrink-0" />{t.cont}</Button>
        </div>
      </div>
    </motion.div>
  );
}

function Choice({ selected, onSelect, children }: { selected: boolean; onSelect: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={selected} onClick={onSelect}
      className={cn("flex min-h-14 w-full items-center gap-3 rounded-xl border p-3.5 text-left text-[15px] transition-colors", selected ? "border-emerald bg-mint ring-2 ring-emerald/20" : "border-forest/15 bg-white hover:border-emerald/50")}>
      <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-full border-2", selected ? "border-emerald" : "border-forest/25")}>{selected && <span className="h-2.5 w-2.5 rounded-full bg-emerald" />}</span>
      <span>{children}</span>
    </button>
  );
}
