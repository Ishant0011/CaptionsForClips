import Link from "next/link";
import type { ReactNode } from "react";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-5 py-12 leading-relaxed text-ink-secondary">
      <Link href="/" className="text-ink underline">ClipCaptions home</Link>
      <h1 className="text-4xl font-bold text-ink">{title}</h1>
      {children}
      <nav aria-label="Policies" className="flex gap-4 border-t border-ink/12 pt-5 underline">
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/copyright">Copyright</Link>
      </nav>
    </main>
  );
}
