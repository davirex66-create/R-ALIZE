"use client";

import { useState } from "react";
import { ScanSearch } from "lucide-react";
import type { CriticalAnalysis, SentenceFlag } from "@/lib/domain/critical";
import { useI18n } from "../I18nProvider";

interface Props {
  html: string;
  analysis: CriticalAnalysis;
  sources: { title: string; type: string; stance: string }[];
  claims: { quote: string; question: string }[];
  dropcap: boolean;
}

const CLS: Partial<Record<SentenceFlag, string>> = {
  claim: "cm-claim",
  uncited: "cm-uncited",
  opinion: "cm-opinion",
  absolute: "cm-absolute",
  hedge: "cm-hedge",
};

export function CriticalBody({ html, analysis, sources, claims, dropcap }: Props) {
  const { t } = useI18n();
  const [on, setOn] = useState(false);
  const c = analysis.counts;
  const sample = (f: SentenceFlag) =>
    analysis.blocks
      .flatMap((b) => b.sentences)
      .filter((s) => s.flags.includes(f))
      .slice(0, 4);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3 border-y border-line py-2">
        <button type="button" onClick={() => setOn(!on)} aria-pressed={on} className={`btn btn-sm ${on ? "!border-accent !bg-accent-strong !text-white" : ""}`}>
          <ScanSearch size={14} /> {on ? t.critical.off : t.critical.on}
        </button>
        <span className="font-mono text-[0.625rem] uppercase tracking-[0.18em] text-fg-3">Critical Mode</span>
      </div>

      {on && (
        <aside className="mb-8 border border-line bg-bg-2 p-4 sm:p-5" aria-label={t.critical.title}>
          <p className="kicker kicker-accent">{t.critical.title}</p>
          <p className="mt-2 text-[0.8125rem] leading-relaxed text-fg-2">{t.critical.disclaimer}</p>

          <dl className="mt-4 grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
            {(
              [
                ["claim", t.critical.claims],
                ["uncited", t.critical.uncited],
                ["opinion", t.critical.opinions],
                ["absolute", t.critical.absolutes],
              ] as [SentenceFlag, string][]
            ).map(([k, label]) => (
              <div key={k} className="bg-bg p-3">
                <dd className="font-mono text-2xl">{c[k]}</dd>
                <dt className="text-[0.6875rem] leading-tight text-fg-2">{label}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-1 meta">
            {analysis.totalSentences} {t.critical.sentences}
          </p>

          <div className="mt-5 grid gap-5 text-[0.875rem] sm:grid-cols-2">
            <section>
              <h3 className="font-display text-[0.8125rem] font-bold uppercase">{t.critical.factVsOpinion}</h3>
              <div className="mt-2 flex h-2 w-full bg-line" aria-hidden="true">
                <div className="bg-fg-2" style={{ width: `${(c.claim / Math.max(1, c.claim + c.opinion)) * 100}%` }} />
                <div className="bg-accent" style={{ width: `${(c.opinion / Math.max(1, c.claim + c.opinion)) * 100}%` }} />
              </div>
              <p className="mt-1 meta">
                {c.claim} {t.critical.legendClaim} · {c.opinion} {t.critical.legendOpinion}
              </p>
              <h3 className="mt-4 font-display text-[0.8125rem] font-bold uppercase">{t.critical.sources}</h3>
              {sources.length ? (
                <ul className="mt-1 space-y-1 text-fg-2">
                  {sources.map((s, i) => (
                    <li key={i}>
                      — {s.title} <span className="meta">({s.type} · {s.stance})</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-fg-3">{t.critical.none}</p>
              )}
            </section>
            <section>
              <h3 className="font-display text-[0.8125rem] font-bold uppercase">{t.critical.biases}</h3>
              <ul className="mt-1 space-y-1 text-fg-2">
                <li>
                  {t.critical.absolutes}: <span className="font-mono">{c.absolute}</span>
                </li>
                <li>
                  {t.critical.loaded}: <span className="font-mono">{c.loaded}</span>
                </li>
                <li>
                  {t.critical.authority}: <span className="font-mono">{c.authority}</span>
                </li>
                <li>
                  {t.critical.dilemma}: <span className="font-mono">{c.dilemma}</span>
                </li>
                <li>
                  {t.critical.hedges}: <span className="font-mono">{c.hedge}</span>
                </li>
              </ul>
              {sample("loaded").length > 0 && (
                <ul className="mt-2 space-y-1 border-l border-accent pl-2 text-[0.8125rem] italic text-fg-2">
                  {sample("loaded").map((s, i) => (
                    <li key={i}>«{s.text}»</li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <h3 className="font-display text-[0.8125rem] font-bold uppercase">{t.critical.community}</h3>
              {claims.length ? (
                <ul className="mt-1 space-y-2">
                  {claims.map((cl, i) => (
                    <li key={i} className="border-l-2 border-accent pl-2">
                      <q className="italic">{cl.quote}</q>
                      <p className="text-fg-2">{cl.question}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-fg-3">{t.critical.none}</p>
              )}
            </section>
            <section>
              <h3 className="font-display text-[0.8125rem] font-bold uppercase">{t.critical.questions}</h3>
              {analysis.investigate.length ? (
                <ol className="mt-1 list-decimal space-y-2 pl-4">
                  {analysis.investigate.map((q, i) => (
                    <li key={i}>
                      <span className="font-semibold">
                        {q.type === "evidence" ? t.critical.qEvidence : q.type === "exceptions" ? t.critical.qExceptions : q.type === "authority" ? t.critical.qAuthority : t.critical.qDilemma}
                      </span>
                      <span className="block text-[0.8125rem] italic text-fg-2">«{q.text.length > 160 ? q.text.slice(0, 160) + "…" : q.text}»</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-1 text-fg-3">{t.critical.none}</p>
              )}
            </section>
          </div>
          <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-[0.75rem] text-fg-2">
            <span className="font-mono uppercase text-fg-3">{t.critical.legend}:</span>
            <span className="cm-sentence cm-claim">{t.critical.legendClaim}</span>
            <span className="cm-sentence cm-uncited">{t.critical.legendUncited}</span>
            <span className="cm-opinion px-1">{t.critical.legendOpinion}</span>
            <span className="cm-absolute">{t.critical.legendAbsolute}</span>
          </div>
        </aside>
      )}

      {on ? (
        <div className="prose-r no-dropcap">
          {analysis.blocks.map((b, i) => {
            if (b.type === "h") return <h2 key={i}>{b.sentences[0].text}</h2>;
            const inner = b.sentences.map((s, j) => (
              <span key={j} className={`cm-sentence ${s.flags.map((f) => CLS[f] ?? "").join(" ")}`} title={s.flags.filter((f) => f !== "question").join(" · ") || undefined}>
                {s.text}{" "}
              </span>
            ));
            if (b.type === "quote") return <blockquote key={i}>{inner}</blockquote>;
            if (b.type === "li")
              return (
                <ul key={i}>
                  <li>{inner}</li>
                </ul>
              );
            return <p key={i}>{inner}</p>;
          })}
        </div>
      ) : (
        <div className={`prose-r ${dropcap ? "" : "no-dropcap"}`} dangerouslySetInnerHTML={{ __html: html }} />
      )}
    </div>
  );
}
