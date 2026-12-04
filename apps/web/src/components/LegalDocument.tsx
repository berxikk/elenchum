'use client';

export interface DocSection {
  heading: string;
  body: string;
}

export function LegalDocument({
  title,
  updated,
  sections,
}: {
  title: string;
  updated?: string;
  sections: DocSection[];
}) {
  return (
    <article className="mx-auto max-w-2xl space-y-8 py-4">
      <header className="border-b border-[var(--line)] pb-5">
        <h1 className="font-serif-display text-3xl text-[var(--ink)]">
          {title}
        </h1>
        {updated && (
          <p className="mt-2 font-mono-tabular text-xs text-[var(--muted)]">
            {updated}
          </p>
        )}
      </header>

      <div className="space-y-7">
        {sections.map((s) => (
          <section key={s.heading} className="space-y-2">
            <h2 className="text-sm font-medium text-[var(--ink)]">
              {s.heading}
            </h2>
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              {s.body}
            </p>
          </section>
        ))}
      </div>
    </article>
  );
}
