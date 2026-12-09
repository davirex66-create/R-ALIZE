import { PageHeader } from "./PageHeader";

export interface InfoSection {
  title: string;
  body?: string[];
  list?: string[];
}

export function InfoPage({ kicker, title, intro, sections, children }: { kicker?: string; title: string; intro?: string; sections: InfoSection[]; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[820px]">
      <PageHeader kicker={kicker} title={title} intro={intro} />
      <div className="space-y-10 px-4 py-8 sm:px-6">
        {sections.map((s) => (
          <section key={s.title}>
            <h2 className="section-title">{s.title}</h2>
            {s.body?.map((p, i) => (
              <p key={i} className="mt-3 font-serif text-[1.0625rem] leading-relaxed text-fg-2">
                {p}
              </p>
            ))}
            {s.list && (
              <ul className="mt-3 space-y-1.5 text-[0.9375rem]">
                {s.list.map((li, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-accent" aria-hidden="true">
                      —
                    </span>
                    <span>{li}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
        {children}
      </div>
    </div>
  );
}
