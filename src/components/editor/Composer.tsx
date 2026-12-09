"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { Plus, Trash2, Upload } from "lucide-react";
import { savePostAction, uploadImageAction } from "@/app/actions/posts";
import { NATURES, SOURCE_TYPES, type Nature, type PostKind, type SourceType } from "@/lib/db/types";
import { FormMessage, SubmitButton } from "../forms/Form";
import { useI18n } from "../I18nProvider";

const RichEditor = dynamic(() => import("./RichEditor").then((m) => m.RichEditor), {
  ssr: false,
  loading: () => <div className="h-[24rem] animate-pulse border border-line bg-bg-2" aria-hidden="true" />,
});

export interface ComposerInitial {
  id?: string;
  kind: PostKind;
  title: string;
  subtitle: string;
  body: string;
  community: string;
  tags: string;
  nature: Nature;
  identity: string; // profile | anonymous | pseudonym:<id>
  coverUrl: string;
  coverCaption: string;
  sensitive: string;
  publishAt: string;
  lang: "es" | "en";
  debateClaim: string;
  hypothesis: string;
  context: string;
  openQuestions: string;
  pollOptions: string[];
  footnotes: { n: number; text: string }[];
  eventId: string;
  counterpointOf?: { id: string; title: string; slug: string };
  isDraft: boolean;
}

interface SourceDraft {
  title: string;
  url: string;
  author: string;
  date: string;
  type: SourceType;
  claim: string;
  relevance: string;
  stance: "supports" | "challenges" | "context";
}

const RICH: PostKind[] = ["article", "investigation", "counterpoint", "debate"];
const KINDS: PostKind[] = ["article", "quick", "debate", "investigation", "testimony", "question", "poll", "counterpoint"];
const FACTUAL: Nature[] = ["information", "investigation", "analysis"];

export function KindPicker() {
  const { t } = useI18n();
  return (
    <ul className="grid gap-px bg-line sm:grid-cols-2">
      {KINDS.filter((k) => k !== "counterpoint").map((k) => (
        <li key={k} className="bg-bg">
          <Link href={`/publish?kind=${k}`} className="group block h-full p-5 hover:bg-bg-2">
            <span className="font-display text-xl font-bold uppercase group-hover:text-accent">{t.kind[k]}</span>
            <span className="mt-1 block text-[0.875rem] text-fg-2">{t.kindHelp[k]}</span>
          </Link>
        </li>
      ))}
      <li className="bg-bg p-5 sm:col-span-2">
        <span className="font-display text-xl font-bold uppercase">{t.kind.counterpoint}</span>
        <span className="mt-1 block text-[0.875rem] text-fg-2">{t.kindHelp.counterpoint} → THE OTHER SIDE</span>
      </li>
    </ul>
  );
}

export function Composer({
  initial,
  communities,
  identities,
  events,
}: {
  initial: ComposerInitial;
  communities: { slug: string; name: string }[];
  identities: { value: string; label: string }[];
  events: { id: string; title: string }[];
}) {
  const { t, locale } = useI18n();
  const kind = initial.kind;
  const rich = RICH.includes(kind);
  const storageKey = `rz-draft:${kind}:${initial.id ?? "new"}`;
  const [state, action] = useActionState(savePostAction, null);

  const [title, setTitle] = useState(initial.title);
  const [subtitle, setSubtitle] = useState(initial.subtitle);
  const [html, setHtml] = useState(initial.body);
  const [text, setText] = useState("");
  const [plain, setPlain] = useState(initial.body.replace(/<\/p>\s*<p>/g, "\n\n").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, ""));
  const [community, setCommunity] = useState(initial.community);
  const [tags, setTags] = useState(initial.tags);
  const [nature, setNature] = useState<Nature>(initial.nature);
  const [identity, setIdentity] = useState(initial.identity);
  const [coverUrl, setCoverUrl] = useState(initial.coverUrl);
  const [coverCaption, setCoverCaption] = useState(initial.coverCaption);
  const [sensitive, setSensitive] = useState(initial.sensitive);
  const [publishAt, setPublishAt] = useState(initial.publishAt);
  const [debateClaim, setDebateClaim] = useState(initial.debateClaim);
  const [hypothesis, setHypothesis] = useState(initial.hypothesis);
  const [context, setContext] = useState(initial.context);
  const [openQuestions, setOpenQuestions] = useState(initial.openQuestions);
  const [pollOptions, setPollOptions] = useState<string[]>(initial.pollOptions.length ? initial.pollOptions : ["", ""]);
  const [footnotes, setFootnotes] = useState(initial.footnotes);
  const [sources, setSources] = useState<SourceDraft[]>([]);
  const [eventId, setEventId] = useState(initial.eventId);
  const [lang, setLang] = useState(initial.lang);
  const [versionNote, setVersionNote] = useState("");
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [restored, setRestored] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const loaded = useRef(false);

  // Autoguardado local (borrador del navegador) — restauración al abrir.
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (s.html === initial.body && s.title === initial.title) return;
      setTitle(s.title ?? "");
      setSubtitle(s.subtitle ?? "");
      setHtml(s.html ?? "");
      setPlain(s.plain ?? "");
      setTags(s.tags ?? "");
      setSources(s.sources ?? []);
      setFootnotes(s.footnotes ?? []);
      setPollOptions(s.pollOptions?.length ? s.pollOptions : ["", ""]);
      setEditorKey((k) => k + 1);
      setRestored(true);
    } catch {
      /* almacenamiento no disponible */
    }
  }, [storageKey, initial.body, initial.title]);

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify({ title, subtitle, html, plain, tags, sources, footnotes, pollOptions, at: Date.now() }));
      } catch {
        /* sin almacenamiento */
      }
    }, 800);
    return () => clearTimeout(id);
  }, [storageKey, title, subtitle, html, plain, tags, sources, footnotes, pollOptions]);

  // Al publicar con éxito la acción redirige; limpiamos el borrador local al enviar.
  const clearLocal = () => {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* noop */
    }
  };

  const bodyText = rich ? text || html.replace(/<[^>]+>/g, " ") : plain;
  const words = useMemo(() => (bodyText.trim().match(/\S+/g) ?? []).length, [bodyText]);
  const minutes = Math.max(1, Math.round(words / 220));
  const identityMode = identity.startsWith("pseudonym:") ? "pseudonym" : identity;
  const pseudonymId = identity.startsWith("pseudonym:") ? identity.slice(10) : "";
  const showFactualWarning = FACTUAL.includes(nature) && sources.length === 0 && !initial.id;

  const uploadCover = async (f: File) => {
    setUploadError(null);
    const fd = new FormData();
    fd.set("file", f);
    const r = await uploadImageAction(fd);
    if (r.url) setCoverUrl(r.url);
    else setUploadError(r.error ?? t.common.error);
  };

  const fe = state?.fieldErrors ?? {};
  const label = (s: string) => <span className="field-label">{s}</span>;

  return (
    <form action={action} onSubmit={clearLocal} className="space-y-6">
      {/* Campos ocultos serializados */}
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="body" value={rich ? html : plain} />
      <input type="hidden" name="identityMode" value={identityMode} />
      <input type="hidden" name="pseudonymId" value={pseudonymId} />
      <input type="hidden" name="sources" value={JSON.stringify(sources)} />
      <input type="hidden" name="footnotes" value={JSON.stringify(footnotes)} />
      <input type="hidden" name="pollOptions" value={JSON.stringify(pollOptions.filter((o) => o.trim()))} />
      <input type="hidden" name="coverUrl" value={coverUrl} />
      {initial.counterpointOf && <input type="hidden" name="counterpointOf" value={initial.counterpointOf.id} />}

      {restored && (
        <p role="status" className="flex flex-wrap items-center gap-3 border-l-2 border-warn bg-bg-2 px-3 py-2 text-sm">
          {t.composer.restored}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              clearLocal();
              window.location.reload();
            }}
          >
            {t.composer.discard}
          </button>
        </p>
      )}

      {initial.counterpointOf && (
        <p className="border-l-2 border-accent pl-3 text-sm text-fg-2">
          {t.composer.counterpointOf}:{" "}
          <Link href={`/p/${initial.counterpointOf.slug}`} className="font-semibold text-fg underline">
            {initial.counterpointOf.title}
          </Link>
        </p>
      )}

      <div className="flex border-b border-line" role="tablist">
        {(["write", "preview"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`border-b-2 px-4 py-2 text-sm font-semibold ${tab === k ? "border-accent" : "border-transparent text-fg-2"}`}
          >
            {k === "write" ? t.composer.write : t.composer.preview}
          </button>
        ))}
        <span className="ml-auto self-center font-mono text-[0.6875rem] text-fg-3" aria-live="polite">
          {words} {t.composer.words} · {minutes} {t.common.minRead} · {t.composer.autosaved}
        </span>
      </div>

      <div hidden={tab !== "write"} className="space-y-6">
        {kind !== "quick" && (
          <div>
            <label htmlFor="title" className="sr-only">
              {t.composer.headline}
            </label>
            <input
              id="title"
              name="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={kind === "question" || kind === "debate" ? t.composer.claim : t.composer.headline}
              className="w-full border-0 border-b border-line bg-transparent pb-2 font-display text-[clamp(1.75rem,4vw,2.75rem)] font-bold leading-tight tracking-tight outline-none placeholder:text-fg-3 focus:border-fg"
              maxLength={200}
              required
            />
            {fe.title && <p className="field-error">{fe.title}</p>}
          </div>
        )}
        {kind === "quick" && <input type="hidden" name="title" value="" />}

        {rich && (
          <div>
            <label htmlFor="subtitle" className="sr-only">
              {t.composer.subtitle}
            </label>
            <textarea
              id="subtitle"
              name="subtitle"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder={t.composer.subtitle}
              rows={2}
              maxLength={400}
              className="w-full resize-none border-0 bg-transparent font-serif text-xl text-fg-2 outline-none placeholder:text-fg-3"
            />
          </div>
        )}
        {!rich && <input type="hidden" name="subtitle" value="" />}

        {kind === "debate" && (
          <div>
            {label(t.composer.claim)}
            <input name="debateClaim" value={debateClaim} onChange={(e) => setDebateClaim(e.target.value)} className="input font-display text-lg font-bold" maxLength={400} aria-label={t.composer.claim} />
          </div>
        )}

        {kind === "investigation" && !initial.id && (
          <div className="grid gap-4">
            <div>
              {label(t.composer.hypothesis)}
              <textarea name="hypothesis" value={hypothesis} onChange={(e) => setHypothesis(e.target.value)} className="input" required maxLength={2000} aria-label={t.composer.hypothesis} />
            </div>
            <div>
              {label(t.composer.context)}
              <textarea name="context" value={context} onChange={(e) => setContext(e.target.value)} className="input" maxLength={4000} aria-label={t.composer.context} />
            </div>
            <div>
              {label(t.composer.openQuestions)}
              <textarea name="openQuestions" value={openQuestions} onChange={(e) => setOpenQuestions(e.target.value)} className="input" maxLength={6000} aria-label={t.composer.openQuestions} />
            </div>
          </div>
        )}

        {/* Cuerpo */}
        <div>
          {label(t.composer.body)}
          {rich ? (
            <RichEditor
              key={editorKey}
              initialHtml={html}
              placeholder={t.composer.body}
              onChange={(h, tx) => {
                setHtml(h);
                setText(tx);
              }}
              onFootnote={() => {
                const n = footnotes.length + 1;
                setFootnotes([...footnotes, { n, text: "" }]);
                return n;
              }}
            />
          ) : (
            <textarea
              value={plain}
              onChange={(e) => setPlain(e.target.value)}
              className="input !min-h-40 font-serif !text-lg"
              placeholder={kind === "quick" ? t.composer.quickPlaceholder : t.composer.body}
              maxLength={kind === "quick" ? 2000 : 6000}
              aria-label={t.composer.body}
              required={kind !== "poll"}
            />
          )}
          {fe.text && <p className="field-error">{fe.text}</p>}
          {kind === "quick" && <p className="mt-1 text-right font-mono text-[0.6875rem] text-fg-3">{plain.length}/2000</p>}
        </div>

        {kind === "poll" && !initial.id && (
          <fieldset className="space-y-2">
            <legend className="field-label">{t.composer.pollOptions}</legend>
            {pollOptions.map((o, i) => (
              <div key={i} className="flex gap-2">
                <input
                  value={o}
                  onChange={(e) => setPollOptions(pollOptions.map((x, j) => (j === i ? e.target.value : x)))}
                  className="input"
                  maxLength={120}
                  aria-label={`${t.composer.pollOptions} ${i + 1}`}
                />
                {pollOptions.length > 2 && (
                  <button type="button" className="btn btn-sm" onClick={() => setPollOptions(pollOptions.filter((_, j) => j !== i))} aria-label={t.common.delete}>
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
            {pollOptions.length < 8 && (
              <button type="button" className="btn btn-sm" onClick={() => setPollOptions([...pollOptions, ""])}>
                <Plus size={14} /> {t.composer.addOption}
              </button>
            )}
            {fe.pollOptions && <p className="field-error">{fe.pollOptions}</p>}
            <p className="text-[0.75rem] text-fg-3">{t.post.pollDisclaimer}</p>
          </fieldset>
        )}

        {/* Notas al pie */}
        {rich && footnotes.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="field-label">{t.composer.footnotes}</legend>
            {footnotes.map((f, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="pt-2 font-mono text-sm text-accent">[{i + 1}]</span>
                <input
                  value={f.text}
                  onChange={(e) => setFootnotes(footnotes.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))}
                  className="input"
                  maxLength={1000}
                  aria-label={`${t.composer.footnotes} ${i + 1}`}
                />
              </div>
            ))}
          </fieldset>
        )}
      </div>

      {tab === "preview" && (
        <article className="border border-line p-6">
          <p className="kicker kicker-accent">
            {t.kind[kind]} · /{community}/ · {t.nature[nature]}
          </p>
          {kind !== "quick" && <h2 className="mt-3 font-display text-4xl font-bold leading-tight tracking-tight">{title || "—"}</h2>}
          {subtitle && <p className="mt-3 font-serif text-xl text-fg-2">{subtitle}</p>}
          {coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverUrl} alt="" className="mt-6 w-full border border-line" />
          )}
          {rich ? (
            // Vista previa local del propio autor; el servidor sanea al guardar.
            <div className="prose-r mt-6" dangerouslySetInnerHTML={{ __html: html }} />
          ) : (
            <div className="prose-r no-dropcap mt-6 whitespace-pre-line">{plain}</div>
          )}
          {footnotes.length > 0 && (
            <ol className="mt-6 border-t border-line pt-3 text-sm text-fg-2">
              {footnotes.map((f, i) => (
                <li key={i}>
                  [{i + 1}] {f.text}
                </li>
              ))}
            </ol>
          )}
        </article>
      )}

      {/* Metadatos */}
      <section className="grid gap-5 border-t-[3px] border-fg pt-5 sm:grid-cols-2">
        <div>
          <label htmlFor="community" className="field-label">
            {t.composer.community}
          </label>
          <select id="community" name="community" value={community} onChange={(e) => setCommunity(e.target.value)} className="input font-mono">
            {communities.map((c) => (
              <option key={c.slug} value={c.slug}>
                /{c.slug}/ — {c.name}
              </option>
            ))}
          </select>
          {fe.community && <p className="field-error">{fe.community}</p>}
        </div>
        <div>
          <label htmlFor="tags" className="field-label">
            {t.composer.tags}
          </label>
          <input id="tags" name="tags" value={tags} onChange={(e) => setTags(e.target.value)} className="input font-mono" maxLength={300} placeholder="privacidad, datos" />
        </div>

        <fieldset className="sm:col-span-2">
          <legend className="field-label">
            {t.composer.nature} — <span className="normal-case tracking-normal">{t.composer.natureHelp}</span>
          </legend>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {NATURES.map((n) => (
              <label key={n} className={`cursor-pointer border px-2.5 py-1.5 text-[0.8125rem] ${nature === n ? "border-fg bg-fg text-bg" : "border-line text-fg-2 hover:border-fg-2"}`} title={t.natureHelp[n]}>
                <input type="radio" name="nature" value={n} checked={nature === n} onChange={() => setNature(n)} className="sr-only" />
                {t.nature[n]}
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-[0.75rem] text-fg-3">{t.natureHelp[nature]}</p>
        </fieldset>

        <div>
          <label htmlFor="identity" className="field-label">
            {t.identity.label}
          </label>
          <select id="identity" value={identity} onChange={(e) => setIdentity(e.target.value)} className="input" disabled={!!initial.id && !initial.isDraft}>
            {identities.map((i) => (
              <option key={i.value} value={i.value}>
                {i.label}
              </option>
            ))}
          </select>
          {identityMode === "anonymous" && <p className="mt-1 text-[0.75rem] text-fg-3">{t.identity.anonHelp}</p>}
          {fe.identityMode && <p className="field-error">{fe.identityMode}</p>}
        </div>
        <div>
          <label htmlFor="lang" className="field-label">
            {t.nav.language}
          </label>
          <select id="lang" name="lang" value={lang} onChange={(e) => setLang(e.target.value as "es" | "en")} className="input">
            <option value="es">Español</option>
            <option value="en">English</option>
          </select>
        </div>

        {rich && (
          <div className="sm:col-span-2">
            <span className="field-label">{t.composer.cover}</span>
            <div className="flex flex-wrap items-center gap-2">
              <input value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} className="input max-w-md flex-1 font-mono text-xs" placeholder="https:// · /media/…" aria-label={t.composer.cover} />
              <label className="btn btn-sm cursor-pointer">
                <Upload size={14} /> {t.composer.toolbar.image}
                <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && uploadCover(e.target.files[0])} />
              </label>
            </div>
            {uploadError && <p className="field-error">{uploadError}</p>}
            <input name="coverCaption" value={coverCaption} onChange={(e) => setCoverCaption(e.target.value)} className="input mt-2" placeholder={t.composer.coverCaption} maxLength={300} aria-label={t.composer.coverCaption} />
          </div>
        )}
        {!rich && <input type="hidden" name="coverCaption" value="" />}

        <div>
          <label htmlFor="sensitive" className="field-label">
            {t.composer.sensitive} ({t.common.optional})
          </label>
          <input id="sensitive" name="sensitive" value={sensitive} onChange={(e) => setSensitive(e.target.value)} className="input" placeholder={t.composer.sensitivePlaceholder} maxLength={200} />
        </div>
        {(!initial.id || initial.isDraft) && (
          <div>
            <label htmlFor="publishAt" className="field-label">
              {t.composer.schedule}
            </label>
            <input id="publishAt" name="publishAt" type="datetime-local" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} className="input font-mono" />
            <p className="mt-1 text-[0.75rem] text-fg-3">{t.composer.scheduleHelp}</p>
          </div>
        )}
        {events.length > 0 && (
          <div className="sm:col-span-2">
            <label htmlFor="eventId" className="field-label">
              {t.composer.event} ({t.common.optional})
            </label>
            <select id="eventId" name="eventId" value={eventId} onChange={(e) => setEventId(e.target.value)} className="input">
              <option value="">—</option>
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {/* Fuentes (solo al crear; después se añaden desde la página como evidencias) */}
      {!initial.id && kind !== "poll" && (
        <section className="space-y-3 border-t border-line pt-5">
          <h2 className="field-label">{t.composer.sources}</h2>
          <p className="text-[0.8125rem] text-fg-2">{t.composer.sourcesHint}</p>
          {sources.map((s, i) => (
            <fieldset key={i} className="grid gap-2 border border-line p-3 sm:grid-cols-2">
              <legend className="px-1 font-mono text-[0.6875rem] text-fg-3">#{i + 1}</legend>
              {(
                [
                  ["title", t.sourceForm.titleField],
                  ["url", t.sourceForm.url],
                  ["author", t.sourceForm.author],
                  ["date", t.sourceForm.date],
                  ["claim", t.sourceForm.claim],
                  ["relevance", t.sourceForm.relevance],
                ] as [keyof SourceDraft, string][]
              ).map(([k, l]) => (
                <input
                  key={k}
                  value={s[k] as string}
                  onChange={(e) => setSources(sources.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))}
                  className="input"
                  placeholder={l}
                  aria-label={l}
                  type={k === "url" ? "url" : "text"}
                />
              ))}
              <select value={s.type} onChange={(e) => setSources(sources.map((x, j) => (j === i ? { ...x, type: e.target.value as SourceType } : x)))} className="input" aria-label={t.sourceForm.type}>
                {SOURCE_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {t.sourceType[st]}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <select value={s.stance} onChange={(e) => setSources(sources.map((x, j) => (j === i ? { ...x, stance: e.target.value as SourceDraft["stance"] } : x)))} className="input" aria-label={t.sourceForm.stance}>
                  <option value="supports">{t.sourceStance.supports}</option>
                  <option value="challenges">{t.sourceStance.challenges}</option>
                  <option value="context">{t.sourceStance.context}</option>
                </select>
                <button type="button" className="btn btn-sm" onClick={() => setSources(sources.filter((_, j) => j !== i))} aria-label={t.common.delete}>
                  <Trash2 size={14} />
                </button>
              </div>
            </fieldset>
          ))}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setSources([...sources, { title: "", url: "", author: "", date: "", type: "primary", claim: "", relevance: "", stance: "supports" }])}
          >
            <Plus size={14} /> {t.composer.addSource}
          </button>
        </section>
      )}

      {initial.id && !initial.isDraft && (
        <div>
          <label htmlFor="versionNote" className="field-label">
            {t.composer.versionNote}
          </label>
          <input id="versionNote" name="versionNote" value={versionNote} onChange={(e) => setVersionNote(e.target.value)} className="input" maxLength={300} />
        </div>
      )}

      {showFactualWarning && <p className="border-l-2 border-warn bg-bg-2 px-3 py-2 text-[0.8125rem]">{t.composer.factualWarning}</p>}
      <FormMessage state={state} />
      {state?.fieldErrors && Object.keys(state.fieldErrors).length > 0 && !state.error && (
        <p role="alert" className="text-sm text-accent">
          {Object.values(state.fieldErrors).join(" · ")}
        </p>
      )}

      <div className="sticky bottom-16 z-20 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-bg py-3 md:bottom-0">
        <span className="mr-auto font-mono text-[0.6875rem] text-fg-3">{locale === "es" ? "Se guarda en tu navegador mientras escribes." : "Saved in your browser as you type."}</span>
        {(!initial.id || initial.isDraft) && (
          <SubmitButton className="btn" name="intent" value="draft">
            {t.composer.saveDraft}
          </SubmitButton>
        )}
        <SubmitButton className="btn btn-primary" name="intent" value="publish">
          {initial.id && !initial.isDraft ? t.composer.update : t.composer.publish}
        </SubmitButton>
      </div>
    </form>
  );
}
