export function PageHeader({ kicker, title, intro, children }: { kicker?: string; title: string; intro?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="border-b-[3px] border-fg px-4 pb-5 pt-8 sm:px-6">
      {kicker && <p className="kicker kicker-accent mb-2">{kicker}</p>}
      <h1 className="font-display text-[clamp(2rem,5vw,3rem)] font-bold uppercase leading-[0.95] tracking-[-0.03em]">{title}</h1>
      {intro && <div className="mt-3 max-w-2xl font-serif text-[1.0625rem] leading-relaxed text-fg-2">{intro}</div>}
      {children && <div className="mt-4">{children}</div>}
    </header>
  );
}
