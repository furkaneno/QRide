import { Logo } from "./logo";
import { SiteFooter } from "./site-chrome";

export function DocPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <header className="mx-auto max-w-3xl px-5 py-5"><Logo /></header>
      <main className="mx-auto max-w-3xl space-y-4 px-5 pb-20 pt-4 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-forest [&_li]:ml-5 [&_li]:list-disc [&_p]:leading-relaxed [&_p]:text-ink/90 [&_a]:text-emerald [&_a]:underline">
        <h1 className="text-3xl font-semibold tracking-tight text-forest">{title}</h1>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
