import { randomUUID } from "node:crypto";
import { hashPassword } from "../auth/password";
import { countWords, excerptOf, htmlToText, readingMinutes, slugify } from "../util";
import type {
  Comment,
  CommentKind,
  Community,
  Database,
  IdentityMode,
  Nature,
  Post,
  PostKind,
  ReactionType,
  Role,
  Source,
  SourceType,
  Stance,
  User,
  UserSettings,
} from "./types";
import * as C from "./seed-content";

export const SEED_VERSION = 3;

const DAY = 86_400_000;
const HOUR = 3_600_000;

export function defaultSettings(userId: string, locale: "es" | "en" = "es"): UserSettings {
  return {
    userId,
    theme: "dark",
    locale,
    personalization: true,
    feedOrder: "recommended",
    interests: [],
    hiddenTopics: [],
    showSensitive: false,
    keepSearchHistory: true,
    recentSearches: [],
    affinity: {},
    exploreOtherPerspectives: true,
  };
}

const COMMUNITIES: [string, string, string, string][] = [
  ["world", "World", "Actualidad internacional.", "International news and affairs."],
  ["politics", "Politics", "Política: instituciones, partidos, políticas públicas.", "Politics: institutions, parties and public policy."],
  ["economy", "Economy", "Economía, trabajo, consumo y mercados.", "Economy, labour, consumption and markets."],
  ["society", "Society", "Sociedad y vida colectiva.", "Society and collective life."],
  ["technology", "Technology", "Tecnología y su impacto.", "Technology and its impact."],
  ["science", "Science", "Ciencia, método y divulgación.", "Science, method and outreach."],
  ["philosophy", "Philosophy", "Filosofía y pensamiento.", "Philosophy and thought."],
  ["psychology", "Psychology", "Psicología y comportamiento.", "Psychology and behaviour."],
  ["history", "History", "Historia y memoria.", "History and memory."],
  ["environment", "Environment", "Medioambiente y clima.", "Environment and climate."],
  ["education", "Education", "Educación y aprendizaje.", "Education and learning."],
  ["media", "Media", "Medios de comunicación y periodismo.", "Media and journalism."],
  ["privacy", "Privacy", "Privacidad digital y vigilancia.", "Digital privacy and surveillance."],
  ["corruption", "Corruption", "Corrupción y rendición de cuentas.", "Corruption and accountability."],
  ["humanrights", "Human Rights", "Derechos humanos.", "Human rights."],
  ["war", "War", "Conflictos internacionales.", "International conflicts."],
  ["culture", "Culture", "Cultura, arte e ideas.", "Culture, art and ideas."],
  ["investigations", "Investigations", "Investigaciones colaborativas.", "Collaborative investigations."],
  ["unanswered", "Unanswered", "Preguntas todavía sin resolver.", "Questions still unanswered."],
  ["personal", "Personal", "Experiencias personales y testimonios.", "Personal experiences and testimonies."],
  ["random", "Random", "Discusión general.", "General discussion."],
];

const BASE_RULES = [
  "Debate ideas, no ataques a personas.",
  "Distingue hechos, opiniones e hipótesis; usa la etiqueta adecuada.",
  "Aporta fuentes cuando hagas afirmaciones factuales.",
  "Prohibido publicar datos personales de terceros (doxxing).",
  "Sin spam, estafas ni manipulación coordinada.",
];

const EXTRA_RULES: Record<string, string> = {
  war: "Advertencia obligatoria para contenido sensible. No se permite usar imágenes de sufrimiento como reclamo.",
  personal: "Los testimonios son experiencias personales: no se presentan como hechos verificados.",
  investigations: "Cada afirmación nueva debe ir acompañada de una fuente o marcarse como hipótesis.",
  privacy: "No compartas información privada de nadie, ni siquiera para ilustrar un argumento.",
  unanswered: "Las respuestas deben intentar responder; los desacuerdos se argumentan.",
};

export function buildSeed(): Database {
  const now = Date.now();
  const at = (msAgo: number) => new Date(now - msAgo).toISOString();
  const password = process.env.DEMO_PASSWORD || "realize-demo-2026";
  const pw = hashPassword(password);

  const db: Database = {
    version: SEED_VERSION,
    users: [],
    pseudonyms: [],
    sessions: [],
    posts: [],
    postVersions: [],
    corrections: [],
    investigationUpdates: [],
    comments: [],
    reactions: [],
    sources: [],
    claims: [],
    communities: [],
    communityMembers: [],
    bookmarks: [],
    follows: [],
    notifications: [],
    conversations: [],
    messages: [],
    pollVotes: [],
    reports: [],
    moderationActions: [],
    appeals: [],
    reputationEvents: [],
    settings: [],
    events: [],
    announcements: [],
    audit: [],
    site: {
      dailyQuestion: {
        es: "¿Qué creencia tuya has cambiado en el último año, y qué te hizo cambiarla?",
        en: "Which of your beliefs have you changed in the last year, and what made you change it?",
      },
    },
  };

  // ── Usuarios (todos ficticios) ───────────────────────────────
  const mkUser = (handle: string, displayName: string, role: Role, bio: string, interests: string[], daysAgo: number): User => {
    const u: User = {
      id: randomUUID(),
      handle,
      displayName,
      email: `${handle}@demo.realize.invalid`,
      passwordHash: pw,
      role,
      bio,
      interests,
      status: "active",
      totpEnabled: false,
      isDemo: true,
      createdAt: at(daysAgo * DAY),
      updatedAt: at(daysAgo * DAY),
    };
    db.users.push(u);
    db.settings.push({ ...defaultSettings(u.id), interests });
    return u;
  };

  const editorial = mkUser("redaccion", "Redacción RƎALIZE.", "admin", "Cuenta editorial de demostración. Selecciona THE BIG PICTURE y publica BEYOND THE HEADLINES.", ["media", "society"], 120);
  const mod = mkUser("mod_lucia", "Lucía Marín", "moderator", "Moderadora (perfil ficticio). Revisa reportes y apelaciones.", ["humanrights", "privacy"], 100);
  const ines = mkUser("ines_data", "Inés Duarte", "editor", "Periodista de datos (perfil ficticio). Escribo sobre tecnología y medios.", ["technology", "media", "economy"], 90);
  const marco = mkUser("marco_v", "Marco Vidal", "user", "Profesor de secundaria (perfil ficticio). Me interesan la propaganda y la educación mediática.", ["media", "education", "history"], 80);
  const tomas = mkUser("tomas_r", "Tomás Robles", "user", "Economista aficionado (perfil ficticio). Escribo opinión, siempre etiquetada como tal.", ["economy", "environment"], 60);
  const sara = mkUser("sara_k", "Sara Kovač", "user", "Ingeniera de software (perfil ficticio). Escéptica de los grandes relatos, también de los míos.", ["technology", "privacy", "philosophy"], 45);
  const demo = mkUser("demo", "Cuenta de prueba", "user", "Usuario de demostración para probar la plataforma.", ["philosophy", "society"], 10);
  const all = [editorial, mod, ines, marco, tomas, sara, demo];

  db.pseudonyms.push({
    id: randomUUID(),
    ownerId: marco.id,
    handle: "casandra",
    displayName: "Casandra",
    bio: "Seudónimo (ficticio). Escribo sobre lo que nadie quiere escuchar.",
    createdAt: at(30 * DAY),
  });

  // ── Comunidades ──────────────────────────────────────────────
  const comm: Record<string, Community> = {};
  for (const [slug, name, es, en] of COMMUNITIES) {
    const c: Community = {
      id: randomUUID(),
      slug,
      name,
      description: { es, en },
      rules: EXTRA_RULES[slug] ? [...BASE_RULES, EXTRA_RULES[slug]] : BASE_RULES,
      createdBy: editorial.id,
      status: "active",
      createdAt: at(120 * DAY),
      isDemo: true,
    };
    comm[slug] = c;
    db.communities.push(c);
    db.communityMembers.push({ communityId: c.id, userId: mod.id, role: "moderator", joinedAt: at(100 * DAY) });
  }
  for (const u of [ines, marco, tomas, sara, demo]) {
    for (const s of u.interests) db.communityMembers.push({ communityId: comm[s].id, userId: u.id, role: "member", joinedAt: at(20 * DAY) });
  }

  // ── Publicaciones ────────────────────────────────────────────
  type PostInput = {
    kind: PostKind;
    author: User;
    identity?: IdentityMode;
    community: string;
    title: string;
    subtitle?: string;
    body: string;
    nature: Nature;
    tags: string[];
    hoursAgo: number;
    cover?: string;
    coverCaption?: string;
    extra?: Partial<Post>;
  };
  const mkPost = (p: PostInput): Post => {
    const text = htmlToText(p.body);
    const words = countWords(text);
    const post: Post = {
      id: randomUUID(),
      slug: `${slugify(p.title)}-${randomUUID().slice(0, 6)}`,
      kind: p.kind,
      authorId: p.author.id,
      identityMode: p.identity ?? "profile",
      communityId: comm[p.community].id,
      title: p.title,
      subtitle: p.subtitle,
      body: p.body.trim(),
      excerpt: excerptOf(p.subtitle ?? text, 240),
      coverUrl: p.cover,
      coverCaption: p.coverCaption,
      nature: p.nature,
      tags: p.tags,
      lang: "es",
      status: "published",
      publishAt: at(p.hoursAgo * HOUR),
      createdAt: at(p.hoursAgo * HOUR),
      updatedAt: at(p.hoursAgo * HOUR),
      wordCount: words,
      readingMinutes: readingMinutes(words),
      footnotes: [],
      locked: false,
      featured: false,
      isDemo: true,
      ...p.extra,
    };
    db.posts.push(post);
    db.postVersions.push({
      id: randomUUID(),
      postId: post.id,
      title: post.title,
      subtitle: post.subtitle,
      body: post.body,
      note: "Versión inicial",
      createdAt: post.createdAt,
    });
    return post;
  };

  const attention = mkPost({
    kind: "article",
    author: ines,
    community: "media",
    title: "La economía de la atención: ¿quién controla lo que pensamos?",
    subtitle: "Cuando un servicio es gratuito, lo que se comercia es nuestro tiempo. Un análisis de cómo se decide qué vemos y qué podemos hacer para recuperar el control.",
    body: C.ARTICLE_ATTENTION,
    nature: "analysis",
    tags: ["atención", "algoritmos", "medios", "publicidad"],
    hoursAgo: 5,
    cover: "/covers/attention.svg",
    coverCaption: "Ilustración generada para la demostración. Composición tipográfica: RƎALIZE.",
    extra: { featured: true },
  });
  db.site.bigPictureId = attention.id;

  const propaganda = mkPost({
    kind: "article",
    author: marco,
    community: "media",
    title: "¿Por qué cada vez es más difícil distinguir la información de la propaganda?",
    subtitle: "El formato se ha igualado, el emisor se ha difuminado y la velocidad premia la emoción. Algunas herramientas para no confundirlas.",
    body: C.ARTICLE_PROPAGANDA,
    nature: "analysis",
    tags: ["propaganda", "desinformación", "educación mediática"],
    hoursAgo: 20,
    cover: "/covers/propaganda.svg",
    coverCaption: "Ilustración generada para la demostración.",
  });

  const privacy = mkPost({
    kind: "article",
    author: sara,
    community: "privacy",
    title: "La privacidad digital en una sociedad permanentemente conectada",
    subtitle: "De «The Right to Privacy» (1890) al RGPD: por qué la privacidad no consiste en esconder algo, sino en decidir quién sabe qué sobre ti.",
    body: C.ARTICLE_PRIVACY,
    nature: "information",
    tags: ["privacidad", "RGPD", "derechos"],
    hoursAgo: 30,
    cover: "/covers/privacy.svg",
    coverCaption: "Ilustración generada para la demostración.",
  });

  const informed = mkPost({
    kind: "article",
    author: editorial,
    community: "media",
    title: "La diferencia entre estar informado y comprender la realidad",
    subtitle: "BEYOND THE HEADLINES · Un titular comprime la realidad hasta eliminar sus matices. Comprender exige recuperar el razonamiento que hay detrás.",
    body: C.ARTICLE_INFORMED,
    nature: "analysis",
    tags: ["beyond-the-headlines", "pensamiento crítico", "medios"],
    hoursAgo: 52,
    cover: "/covers/informed.svg",
    coverCaption: "Ilustración generada para la demostración.",
  });

  const consumption = mkPost({
    kind: "article",
    author: tomas,
    community: "economy",
    title: "El precio invisible del consumo",
    subtitle: "Una opinión sobre los costes que no aparecen en la etiqueta y sobre quién los paga.",
    body: C.ARTICLE_CONSUMPTION,
    nature: "opinion",
    tags: ["consumo", "transparencia", "economía"],
    hoursAgo: 70,
    cover: "/covers/consumption.svg",
    coverCaption: "Ilustración generada para la demostración.",
  });

  const counter = mkPost({
    kind: "counterpoint",
    author: sara,
    community: "media",
    title: "Cuando la información se convierte en un producto",
    subtitle: "Contrapunto a «La economía de la atención»: los lectores no son receptores pasivos, y el énfasis debería estar en devolverles el control.",
    body: C.COUNTERPOINT_PRODUCT,
    nature: "opinion",
    tags: ["atención", "responsabilidad", "contrapunto"],
    hoursAgo: 3,
    extra: { counterpointOf: attention.id },
  });

  const debate = mkPost({
    kind: "debate",
    author: marco,
    community: "philosophy",
    title: "¿Estamos perdiendo nuestra capacidad de pensamiento crítico?",
    body: C.DEBATE_CRITICAL,
    nature: "opinion",
    tags: ["pensamiento crítico", "tecnología", "educación"],
    hoursAgo: 26,
    extra: { debateClaim: "La tecnología digital está reduciendo nuestra capacidad de pensamiento crítico." },
  });

  const testimony = mkPost({
    kind: "testimony",
    author: tomas,
    identity: "anonymous",
    community: "personal",
    title: "La soledad en la era de la hiperconectividad",
    body: C.TESTIMONY_LONELINESS,
    nature: "testimony",
    tags: ["soledad", "relaciones", "tecnología"],
    hoursAgo: 14,
  });

  const investigation = mkPost({
    kind: "investigation",
    author: ines,
    community: "investigations",
    title: "¿Quién se beneficia de la polarización social?",
    subtitle: "Investigación colaborativa abierta. Hipótesis, fuentes, contradicciones y preguntas pendientes.",
    body: C.INVESTIGATION_POLARIZATION,
    nature: "investigation",
    tags: ["polarización", "incentivos", "investigación"],
    hoursAgo: 24 * 9,
    cover: "/covers/polarization.svg",
    coverCaption: "Ilustración generada para la demostración.",
    extra: {
      investigation: {
        hypothesis:
          "Distintos actores (plataformas, medios, organizaciones políticas) obtienen beneficios de la polarización, lo que reduce sus incentivos para mitigarla.",
        context:
          "La polarización se discute a menudo como un fenómeno espontáneo. Esta investigación examina si existen incentivos estructurales que la refuerzan y cuáles están documentados.",
        openQuestions: [
          "¿Qué diferencia hay entre polarización ideológica y polarización afectiva, y cuál está creciendo?",
          "¿Existe evidencia sólida de que los sistemas de recomendación aumentan la polarización, o es una correlación?",
          "¿Qué actores pierden con la polarización y por qué no tienen más influencia?",
        ],
        findings: [
          "La literatura distingue entre «cámaras de eco» (elección propia) y «burbujas de filtro» (selección algorítmica); el término «filter bubble» lo popularizó Eli Pariser en 2011.",
          "El modelo de negocio basado en publicidad premia el tiempo de uso; si el contenido polarizador retiene más atención es una cuestión empírica todavía discutida.",
        ],
        contradictions: [
          "Algunas fuentes atribuyen la polarización principalmente a las redes sociales, pero el fenómeno tiene antecedentes anteriores a su existencia.",
        ],
        provisional:
          "No hay todavía base suficiente para afirmar una causa principal. La hipótesis de incentivos es plausible, pero requiere distinguir actores y mecanismos concretos.",
        timeline: [
          { id: randomUUID(), date: at(9 * DAY).slice(0, 10), text: "Apertura de la investigación y formulación de la hipótesis inicial." },
          { id: randomUUID(), date: at(6 * DAY).slice(0, 10), text: "Se incorpora la distinción entre polarización ideológica y afectiva propuesta por participantes." },
          { id: randomUUID(), date: at(2 * DAY).slice(0, 10), text: "Se señala una contradicción: antecedentes del fenómeno anteriores a las redes sociales." },
        ],
        documents: [],
      },
    },
  });
  db.investigationUpdates.push(
    { id: randomUUID(), postId: investigation.id, authorId: ines.id, text: "Se abre la investigación. Se invita a aportar fuentes primarias y estudios revisados por pares.", createdAt: at(9 * DAY) },
    { id: randomUUID(), postId: investigation.id, authorId: ines.id, text: "Añadida la distinción ideológica/afectiva y una nueva pregunta pendiente.", createdAt: at(6 * DAY) },
    { id: randomUUID(), postId: investigation.id, authorId: ines.id, text: "Registrada una contradicción y actualizada la conclusión provisional.", createdAt: at(2 * DAY) },
  );

  const question = mkPost({
    kind: "question",
    author: sara,
    community: "unanswered",
    title: "¿Puede existir una sociedad verdaderamente libre sin privacidad?",
    body: C.QUESTION_PRIVACY_FREEDOM,
    nature: "opinion",
    tags: ["privacidad", "libertad", "filosofía"],
    hoursAgo: 40,
  });

  const poll = mkPost({
    kind: "poll",
    author: editorial,
    community: "media",
    title: "¿Desde dónde te informas principalmente?",
    body: "<p>Encuesta abierta a la comunidad. Recuerda: los resultados reflejan solo a quienes participan en RƎALIZE. y no representan a la población general.</p>",
    nature: "information",
    tags: ["hábitos", "medios"],
    hoursAgo: 12,
    extra: {
      poll: {
        options: [
          { id: "o1", label: "Prensa digital o impresa" },
          { id: "o2", label: "Redes sociales" },
          { id: "o3", label: "Radio, pódcast o televisión" },
          { id: "o4", label: "Boletines y fuentes especializadas" },
          { id: "o5", label: "Conversaciones con personas cercanas" },
        ],
      },
    },
  });

  // ── WORLD NOW: acontecimientos ficticios en lugares imaginarios ──
  const ev = (slug: string, title: string, summary: string, region: string, category: string, status: "confirmed" | "developing" | "unverified", updates: [number, string, "confirmed" | "developing" | "unverified", string][]) => {
    const e = {
      id: randomUUID(),
      slug,
      title,
      summary,
      region,
      category,
      status,
      createdAt: at(updates[updates.length - 1][0] * HOUR),
      isDemo: true,
      updates: updates.map(([h, text, verification, sourceLabel]) => ({ id: randomUUID(), at: at(h * HOUR), text, verification, sourceLabel })),
    };
    db.events.push(e);
    return e;
  };
  const evData = ev(
    "valdora-tratado-de-datos",
    "Valdora y la Liga de Ostria negocian un tratado sobre transferencia de datos",
    "Acontecimiento ficticio de demostración. Dos territorios imaginarios negocian las condiciones para compartir datos personales entre administraciones.",
    "Valdora (ficticio)",
    "politics",
    "developing",
    [
      [2, "Fuentes de la delegación valdorense afirman que el borrador incluye una cláusula de supervisión independiente. No confirmado por la otra parte.", "unverified", "Declaraciones anónimas (ficticio)"],
      [9, "Se publica el orden del día oficial de la tercera ronda de negociaciones.", "confirmed", "Documento oficial (ficticio)"],
      [30, "Organizaciones civiles piden que el texto se someta a consulta pública antes de su firma.", "developing", "Comunicado de organizaciones (ficticio)"],
    ],
  );
  const evFlood = ev(
    "norhaven-crecida-del-delta",
    "Crecida del delta en Norhaven: evacuaciones preventivas",
    "Acontecimiento ficticio de demostración. Las autoridades imaginarias de Norhaven ordenan evacuaciones preventivas ante la crecida del río.",
    "Norhaven (ficticio)",
    "environment",
    "confirmed",
    [
      [1, "Las autoridades confirman la reapertura de dos carreteras secundarias.", "confirmed", "Autoridad regional (ficticio)"],
      [6, "Circulan imágenes atribuidas a la crecida cuya procedencia no ha podido verificarse.", "unverified", "Redes sociales (sin verificar)"],
      [18, "Se ordena la evacuación preventiva de barrios ribereños.", "confirmed", "Autoridad regional (ficticio)"],
    ],
  );
  ev(
    "ostria-precios-energia",
    "La Liga de Ostria revisa la regulación de precios de la energía",
    "Acontecimiento ficticio de demostración. El parlamento imaginario de Ostria debate una reforma del mercado eléctrico.",
    "Ostria (ficticio)",
    "economy",
    "developing",
    [
      [4, "Comienza el debate parlamentario de la reforma.", "confirmed", "Diario de sesiones (ficticio)"],
      [20, "Analistas consultados discrepan sobre el efecto de la reforma en los hogares.", "developing", "Prensa especializada (ficticio)"],
    ],
  );

  // ── Publicaciones rápidas ────────────────────────────────────
  const quick = (author: User, community: string, body: string, hoursAgo: number, nature: Nature, tags: string[], identity: IdentityMode = "profile", extra?: Partial<Post>) =>
    mkPost({ kind: "quick", author, community, identity, title: htmlToText(body).slice(0, 90), body, nature, tags, hoursAgo, extra });

  quick(sara, "technology", "<p>Recordatorio para quien construye producto: «engagement» no es sinónimo de valor. Un sistema puede retenerte durante horas sin haberte aportado nada. ¿Qué métricas usaríais en su lugar?</p>", 2, "opinion", ["producto", "métricas"]);
  quick(marco, "world", "<p>Sobre Valdora: varias cuentas están difundiendo como confirmado algo que, de momento, solo atribuyen fuentes anónimas. Merece la pena esperar a la confirmación oficial antes de compartir.</p>", 1.5, "information", ["valdora", "verificación"], "profile", { eventId: evData.id });
  quick(demo, "environment", "<p>¿Alguien ha conseguido verificar el origen de las imágenes de la crecida de Norhaven que circulan desde esta mañana? No encuentro la fuente original.</p>", 5, "information", ["norhaven", "verificación"], "anonymous", { eventId: evFlood.id });
  quick(tomas, "random", "<p>Última hora: un titular admite públicamente que no ha leído el artículo que encabeza. «Yo solo resumía», declara.</p>", 8, "satire", ["humor", "titulares"]);
  quick(sara, "science", "<p>Hipótesis, no conclusión: sospecho que leer en pantallas pequeñas favorece la lectura en diagonal. ¿Conocéis investigación seria al respecto, a favor o en contra?</p>", 16, "hypothesis", ["lectura", "pantallas"]);
  quick(marco, "random", "<p>Spam de prueba: GANA DINERO RÁPIDO con este método secreto, haz clic aquí.</p>", 22, "opinion", ["demo-moderación"], "anonymous");
  mkPost({
    kind: "quick",
    author: ines,
    identity: "pseudonym",
    community: "corruption",
    title: "Cuando los contratos públicos no se publican",
    body: "<p>Una pregunta que me hago a menudo: si un contrato se paga con dinero público, ¿hay alguna razón legítima para que su contenido no sea accesible? Pienso en excepciones de seguridad, pero me cuesta encontrar otras.</p>",
    nature: "opinion",
    tags: ["transparencia", "contratos públicos"],
    hoursAgo: 33,
  });
  // El seudónimo de la publicación anterior pertenece a marco; corregimos autoría para la demo.
  const pseudoPost = db.posts[db.posts.length - 1];
  pseudoPost.authorId = marco.id;
  pseudoPost.pseudonymId = db.pseudonyms[0].id;

  const spamPost = db.posts.find((p) => p.tags.includes("demo-moderación"))!;

  // ── Fuentes (obras y normas reales; ver nota en seed-content.ts) ──
  const src = (postId: string, by: User, s: Partial<Source> & { title: string; type: SourceType; claim: string; relevance: string }) =>
    db.sources.push({
      id: randomUUID(),
      postId,
      addedBy: by.id,
      stance: "supports",
      createdAt: at(2 * HOUR),
      isDemo: true,
      ...s,
    });
  src(attention.id, ines, {
    title: "Designing Organizations for an Information-Rich World",
    author: "Herbert A. Simon",
    date: "1971",
    type: "primary",
    claim: "Una abundancia de información produce una pobreza de atención.",
    relevance: "Texto original en el que se formula la idea de la atención como recurso escaso. Publicado en M. Greenberger (ed.), Computers, Communications, and the Public Interest.",
  });
  src(attention.id, marco, {
    title: "The Attention Merchants: The Epic Scramble to Get Inside Our Heads",
    author: "Tim Wu",
    date: "2016",
    type: "journalism",
    claim: "Los modelos financiados por publicidad compiten por capturar atención.",
    relevance: "Historia del negocio de la atención desde la prensa de masas hasta internet.",
  });
  src(attention.id, sara, {
    title: "The Age of Surveillance Capitalism",
    author: "Shoshana Zuboff",
    date: "2019",
    type: "opinion",
    claim: "Los datos de comportamiento se convierten en materia prima económica.",
    relevance: "Ensayo influyente y también criticado; útil para conocer la tesis, no como prueba concluyente.",
    stance: "context",
  });
  src(propaganda.id, marco, {
    title: "Propaganda",
    author: "Edward L. Bernays",
    date: "1928",
    type: "primary",
    claim: "Bernays defendía la manipulación consciente de la opinión como parte de la sociedad democrática.",
    relevance: "Fuente primaria: el propio autor expone sus ideas.",
  });
  src(propaganda.id, marco, {
    title: "Manufacturing Consent: The Political Economy of the Mass Media",
    author: "Edward S. Herman y Noam Chomsky",
    date: "1988",
    type: "scientific",
    claim: "Modelo de filtros estructurales que sesgan la cobertura informativa.",
    relevance: "Modelo teórico debatido en la literatura académica; se cita como hipótesis influyente.",
  });
  src(privacy.id, sara, {
    url: "https://eur-lex.europa.eu/eli/reg/2016/679/oj",
    title: "Reglamento (UE) 2016/679 (Reglamento General de Protección de Datos)",
    author: "Parlamento Europeo y Consejo de la UE",
    date: "2016",
    type: "official",
    claim: "El RGPD establece minimización de datos, limitación de finalidad y derechos de acceso y supresión.",
    relevance: "Texto legal oficial.",
  });
  src(privacy.id, sara, {
    title: "The Right to Privacy",
    author: "Samuel D. Warren y Louis D. Brandeis (Harvard Law Review, vol. 4, n.º 5)",
    date: "1890",
    type: "primary",
    claim: "Formulación temprana del derecho a la privacidad.",
    relevance: "Artículo original citado en el texto.",
  });
  src(privacy.id, mod, {
    url: "https://www.un.org/en/about-us/universal-declaration-of-human-rights",
    title: "Declaración Universal de los Derechos Humanos, artículo 12",
    author: "Naciones Unidas",
    date: "1948",
    type: "official",
    claim: "Protección frente a injerencias arbitrarias en la vida privada.",
    relevance: "Texto oficial.",
  });
  src(informed.id, editorial, {
    title: "Amusing Ourselves to Death",
    author: "Neil Postman",
    date: "1985",
    type: "opinion",
    claim: "El formato de un medio condiciona el discurso que permite.",
    relevance: "Ensayo de referencia sobre medios y discurso público.",
  });
  src(informed.id, editorial, {
    title: "Thinking, Fast and Slow",
    author: "Daniel Kahneman",
    date: "2011",
    type: "scientific",
    claim: "Distinción divulgativa entre pensamiento rápido e intuitivo y pensamiento lento y deliberado.",
    relevance: "Obra divulgativa basada en décadas de investigación del autor.",
  });
  src(investigation.id, sara, {
    title: "The Filter Bubble: What the Internet Is Hiding from You",
    author: "Eli Pariser",
    date: "2011",
    type: "journalism",
    claim: "Popularización del concepto de «burbuja de filtro».",
    relevance: "Origen del término; su alcance empírico es objeto de debate.",
  });
  src(investigation.id, marco, {
    title: "Bowling Alone: The Collapse and Revival of American Community",
    author: "Robert D. Putnam",
    date: "2000",
    type: "scientific",
    claim: "Procesos de fragmentación social anteriores a las redes sociales.",
    relevance: "Aporta contexto histórico a la contradicción señalada.",
    stance: "challenges",
  });

  // ── Correcciones ─────────────────────────────────────────────
  db.corrections.push({
    id: randomUUID(),
    postId: propaganda.id,
    authorId: marco.id,
    text: "Una versión anterior atribuía a Herman y Chomsky la afirmación de que existe censura explícita. Su modelo sostiene justo lo contrario: que el sesgo puede producirse sin censura explícita. Corregido.",
    createdAt: at(10 * HOUR),
  });

  // ── Comentarios ──────────────────────────────────────────────
  const cm = (post: Post, author: User, body: string, kind: CommentKind, hoursAgo: number, opts: { parent?: Comment; stance?: Stance; identity?: IdentityMode; quote?: string; sourceUrl?: string } = {}): Comment => {
    const c: Comment = {
      id: randomUUID(),
      postId: post.id,
      parentId: opts.parent?.id,
      authorId: author.id,
      identityMode: opts.identity ?? "profile",
      body,
      kind,
      stance: opts.stance,
      quote: opts.quote,
      sourceUrl: opts.sourceUrl,
      edits: [],
      status: "visible",
      createdAt: at(hoursAgo * HOUR),
      updatedAt: at(hoursAgo * HOUR),
      isDemo: true,
    };
    db.comments.push(c);
    return c;
  };

  const c1 = cm(attention, marco, "Muy buen análisis. Añadiría que la cronología no es neutral tampoco: favorece a quien publica más a menudo, no a quien publica mejor.", "argument", 4);
  cm(attention, ines, "Totalmente de acuerdo. Ningún orden es neutral; la diferencia está en si el criterio es visible y elegible por el lector.", "argument", 3.5, { parent: c1 });
  const c2 = cm(attention, sara, "Discrepo en el titular: «quién controla lo que pensamos» sugiere un control que el propio texto matiza después. He escrito un contrapunto.", "counterargument", 3, { quote: "La economía de la atención no decide directamente lo que pensamos" });
  cm(attention, tomas, "¿Hay algún estudio que mida cuánto cambia el consumo informativo al pasar a orden cronológico? Sería interesante verlo.", "question", 2.5, { parent: c2, identity: "anonymous" });
  cm(attention, demo, "Mi experiencia: desactivé las recomendaciones en una red y leo menos, pero recuerdo mejor lo que leo. Es solo mi caso.", "opinion", 1, { identity: "anonymous" });

  // Debate: argumentos organizados por postura
  const a1 = cm(debate, marco, "La lectura fragmentada en pantallas favorece la exploración rápida frente a la lectura profunda. Si leemos menos textos largos, practicamos menos el razonamiento sostenido.", "argument", 24, { stance: "for" });
  cm(debate, sara, "Eso describe un cambio de hábito, no necesariamente una pérdida de capacidad. Las capacidades se recuperan con práctica.", "counterargument", 22, { parent: a1, stance: "against" });
  const a2 = cm(debate, sara, "Nunca ha sido tan fácil acceder a fuentes primarias, datos abiertos y perspectivas distintas. Las herramientas para pensar críticamente son más accesibles que nunca.", "argument", 23, { stance: "against" });
  cm(debate, tomas, "Acceso no es uso. Tener la biblioteca abierta no garantiza que alguien entre.", "counterargument", 20, { parent: a2, stance: "for" });
  cm(debate, ines, "Quizá la pregunta está mal planteada: no perdemos la capacidad, pero el entorno premia no ejercerla. El problema sería de incentivos, no de cognición.", "argument", 18, { stance: "alternative" });
  cm(debate, marco, "Postman (1985) planteaba una preocupación parecida respecto a la televisión, lo que sugiere que el temor no es nuevo.", "evidence", 15, { stance: "against" });
  cm(debate, demo, "¿Qué evidencia haría cambiar de opinión a cada lado? Creo que sería útil escribirla explícitamente.", "question", 10);

  cm(testimony, sara, "Gracias por compartirlo. Me pasa algo parecido con los grupos de mensajería: mucha actividad, poca conversación.", "opinion", 12);
  cm(testimony, tomas, "Soy quien escribió el testimonio. Gracias por leerlo; me ayuda saber que no es solo cosa mía.", "opinion", 11, { identity: "anonymous" });

  cm(investigation, sara, "Propongo distinguir explícitamente entre polarización ideológica (distancia entre posiciones) y afectiva (rechazo hacia el otro grupo). Son fenómenos distintos.", "argument", 24 * 6);
  cm(investigation, marco, "Contradicción relevante: hay procesos de fragmentación social documentados antes de las redes sociales (ver Putnam, 2000).", "evidence", 24 * 2, { stance: "against" });
  cm(question, marco, "Creo que no: la libertad requiere un espacio en el que equivocarse sin público. Sin privacidad, todo pensamiento se convierte en actuación.", "argument", 30);
  cm(question, tomas, "Matiz: también hay sociedades con poca privacidad comunitaria (pueblos pequeños) que no considero menos libres. Depende de quién observa y con qué poder.", "counterargument", 28);
  cm(propaganda, sara, "La frase «¿quién gana si me lo creo sin comprobarlo?» me parece la herramienta más útil del texto.", "opinion", 12);
  cm(privacy, ines, "Faltaría mencionar el Reglamento de Servicios Digitales (Reglamento (UE) 2022/2065), que añade obligaciones de transparencia a las plataformas.", "correction", 20, { sourceUrl: "https://eur-lex.europa.eu/eli/reg/2022/2065/oj" });

  // ── Reacciones ───────────────────────────────────────────────
  const react = (postId: string, users: User[], types: ReactionType[]) => {
    for (const u of users)
      for (const t of types)
        db.reactions.push({ id: randomUUID(), targetType: "post", targetId: postId, userId: u.id, type: t, createdAt: at(HOUR) });
  };
  react(attention.id, [marco, tomas, demo, mod], ["well_argued", "made_me_think"]);
  react(attention.id, [sara], ["questionable"]);
  react(attention.id, [editorial, mod], ["informative"]);
  react(propaganda.id, [sara, ines, demo], ["informative", "well_argued"]);
  react(privacy.id, [ines, marco, editorial], ["informative", "adds_context"]);
  react(informed.id, [marco, sara, tomas, demo], ["made_me_think"]);
  react(consumption.id, [sara, demo], ["needs_sources"]);
  react(consumption.id, [marco], ["made_me_think"]);
  react(counter.id, [ines, marco], ["well_argued", "adds_context"]);
  react(debate.id, [sara, ines, demo, tomas], ["made_me_think"]);
  react(investigation.id, [sara, marco, tomas], ["informative"]);
  react(testimony.id, [sara, demo, marco], ["made_me_think"]);
  react(question.id, [marco, tomas], ["made_me_think"]);

  // Votos de la encuesta
  const votes: [User, string][] = [[marco, "o1"], [sara, "o4"], [ines, "o1"], [tomas, "o2"], [mod, "o3"]];
  for (const [u, o] of votes) db.pollVotes.push({ postId: poll.id, optionId: o, userId: u.id, createdAt: at(HOUR) });

  // Afirmación cuestionada (Critical Mode)
  db.claims.push({
    id: randomUUID(),
    postId: consumption.id,
    raisedBy: sara.id,
    quote: "alguien en la cadena asume un coste que no se refleja en el precio",
    question: "¿Hay casos documentados concretos para el tipo de producto del que hablas? Sin ellos parece una generalización.",
    status: "open",
    createdAt: at(30 * HOUR),
  });

  // ── Seguimientos, guardados ──────────────────────────────────
  for (const [a, b] of [[demo, ines], [demo, sara], [marco, ines], [sara, marco], [tomas, ines]] as [User, User][])
    db.follows.push({ followerId: a.id, followeeId: b.id, createdAt: at(5 * DAY) });
  db.bookmarks.push({ userId: demo.id, targetType: "post", targetId: informed.id, createdAt: at(HOUR) });

  // ── Moderación de demostración ───────────────────────────────
  db.reports.push({
    id: randomUUID(),
    targetType: "post",
    targetId: spamPost.id,
    reporterId: sara.id,
    reason: "spam",
    details: "Parece publicidad engañosa.",
    status: "open",
    createdAt: at(20 * HOUR),
  });
  const ctxAction = {
    id: randomUUID(),
    actorId: mod.id,
    actorRole: "moderator" as Role,
    action: "add_context" as const,
    targetType: "post" as const,
    targetId: consumption.id,
    affectedUserId: tomas.id,
    reason: "Se añade contexto: el texto es una opinión y no aporta casos documentados. No se elimina ni se modifica el contenido.",
    rule: "Distingue hechos, opiniones e hipótesis",
    createdAt: at(28 * HOUR),
  };
  db.moderationActions.push(ctxAction);
  consumption.contextNote = {
    text: "Este artículo es una opinión. Las afirmaciones sobre costes ocultos se presentan sin casos documentados; consulta THE OTHER SIDE y las afirmaciones cuestionadas.",
    actionId: ctxAction.id,
    createdAt: ctxAction.createdAt,
  };
  db.appeals.push({
    id: randomUUID(),
    actionId: ctxAction.id,
    userId: tomas.id,
    text: "El artículo ya está etiquetado como opinión desde el principio; considero que la nota es redundante.",
    status: "open",
    createdAt: at(26 * HOUR),
  });

  // ── Reputación (CREDIBILITY) ─────────────────────────────────
  const rep = (u: User, delta: number, reason: Database["reputationEvents"][number]["reason"], n = 1) => {
    for (let i = 0; i < n; i++) db.reputationEvents.push({ id: randomUUID(), userId: u.id, delta, reason, createdAt: at((i + 1) * DAY) });
  };
  rep(ines, 3, "source_added", 2); rep(ines, 1, "quality_reaction", 12); rep(ines, 2, "investigation_update", 3);
  rep(marco, 3, "source_added", 4); rep(marco, 5, "correction_published"); rep(marco, 1, "quality_reaction", 8);
  rep(sara, 3, "source_added", 4); rep(sara, 2, "counterpoint_published"); rep(sara, 1, "quality_reaction", 6);
  rep(tomas, 1, "quality_reaction", 2);
  rep(mod, 3, "source_added"); rep(editorial, 3, "source_added", 2);

  // ── Notificaciones y mensajes de ejemplo para la cuenta demo ──
  db.notifications.push(
    { id: randomUUID(), userId: demo.id, type: "follow", text: "Inés Duarte ha empezado a seguirte.", href: "/u/ines_data", read: false, createdAt: at(3 * HOUR) },
    { id: randomUUID(), userId: ines.id, type: "counterpoint", text: "Sara Kovač ha publicado un contrapunto a tu artículo.", href: `/p/${counter.slug}`, read: false, createdAt: at(3 * HOUR) },
  );
  const conv = { id: randomUUID(), participantIds: [demo.id, sara.id], createdAt: at(2 * DAY), updatedAt: at(2 * HOUR) };
  db.conversations.push(conv);
  db.messages.push(
    { id: randomUUID(), conversationId: conv.id, senderId: sara.id, body: "Hola, vi tu comentario en el debate. ¿Te interesaría colaborar en la investigación sobre polarización?", createdAt: at(2 * DAY), readBy: [sara.id] },
    { id: randomUUID(), conversationId: conv.id, senderId: demo.id, body: "¡Claro! Tengo algunas fuentes que podrían servir.", createdAt: at(2 * HOUR), readBy: [demo.id, sara.id] },
  );

  db.announcements.push({
    id: randomUUID(),
    text: "Estás viendo RƎALIZE. en modo demostración: perfiles, publicaciones y acontecimientos son ficticios.",
    active: true,
    createdAt: at(DAY),
  });

  void all;
  return db;
}
