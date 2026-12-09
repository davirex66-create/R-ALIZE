# RƎALIZE.

> **Question everything.** — *The world is not what it seems.*

RƎALIZE. es una plataforma independiente de periodismo ciudadano, investigación colectiva, debate social y pensamiento crítico. No le dice a nadie qué pensar: le da herramientas para contrastar, cuestionar y comprender.

Este repositorio contiene una aplicación web **funcional**: Next.js 16, React 19, TypeScript y Tailwind 4. Funciona de principio a fin en **modo demostración**, con persistencia local real. También incluye las **migraciones de Supabase con Row Level Security**, ya probadas contra PostgreSQL. La sección [Estado real](#estado-real) dice qué falta para pasar a producción.

---

## Índice

1. [Arranque rápido](#arranque-rápido)
2. [Qué incluye](#qué-incluye)
3. [Estado real](#estado-real)
4. [Arquitectura](#arquitectura)
5. [Seguridad y privacidad](#seguridad-y-privacidad)
6. [Variables de entorno](#variables-de-entorno)
7. [Base de datos (Supabase)](#base-de-datos-supabase)
8. [Pruebas](#pruebas)
9. [Despliegue](#despliegue)
10. [Decisiones técnicas](#decisiones-técnicas)

---

## Arranque rápido

Requisitos: **Node.js 20+** (probado con 22) y npm.

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

Abre <http://localhost:3000>. En el primer arranque se crea `.data/db.json` con contenido de demostración.

**Cuentas de demostración.** La contraseña es la de `DEMO_PASSWORD` o, si está vacía, `realize-demo-2026`.

| Usuario     | Rol           | Para probar                                    |
|-------------|---------------|------------------------------------------------|
| `demo`      | usuario       | publicar, comentar, valorar, mensajes          |
| `ines_data` | editora       | THE BIG PICTURE, Daily Question                |
| `mod_lucia` | moderadora    | reportes, decisiones, señales de spam          |
| `redaccion` | administración| roles, avisos, revisión de apelaciones         |

Para volver a los datos iniciales: `npm run db:reset`.

> **Contenido de demostración.** Los perfiles, publicaciones y acontecimientos de WORLD NOW son **ficticios** y llevan la marca **DEMO**. Los acontecimientos ocurren en lugares imaginarios. No se han inventado estudios, estadísticas ni citas. Las referencias bibliográficas de los artículos (Simon 1971, Wu 2016, Bernays 1928, Herman y Chomsky 1988, RGPD, Warren y Brandeis 1890, Postman 1985, Kahneman 2011, Pariser 2011, Putnam 2000…) son obras y normas reales.

---

## Qué incluye

### Identidad y diseño
- Logotipo **RƎALIZE.**: la E se refleja con CSS sobre la misma Space Grotesk, para que sea coherente con el resto de letras. Lleva un punto rojo final.
- Paleta monocromática con acento rojo `#E53935`. Modo oscuro (`#080808`) y modo claro tipo papel prensa (marfil).
- Space Grotesk (marca), Inter (interfaz), Source Serif 4 (artículos) e IBM Plex Mono (metadatos).
- Brutalismo editorial: líneas finas, radios de 2 px, sin gradientes ni sombras decorativas.
- Tres columnas en escritorio. En móvil, barra inferior y paneles desplegables (menú y contexto).

### Funcionalidades (fase 1 completa, fase 2 y parte de la 3)

| Área | Implementado |
|---|---|
| **Portada** | Cabecera de periódico con fecha y buscador, **THE BIG PICTURE** y 8 pestañas (Para ti, Últimas, Tendencias, Siguiendo, Investigaciones, Sin resolver, Más debatidos, Contrapuntos). Paginación, no scroll infinito. |
| **Usuarios** | Lectura sin registro. Registro solo con nombre de usuario (sin nombre legal; correo opcional). Perfil, biografía, intereses, seguidores. **Seudónimos** persistentes (hasta 3). Publicación **anónima** con `Anonymous #A7F2` por hilo. |
| **Formatos** | Artículo, publicación rápida, debate, investigación, testimonio, pregunta abierta, encuesta y contrapunto (enlazado al original). |
| **Editor** | TipTap: negrita, cursiva, subrayado, encabezados, listas, tablas, citas, enlaces, imágenes (subida validada o URL), vídeo de YouTube (nocookie), código, separadores y notas al pie. También contador de palabras, tiempo de lectura, vista previa, autoguardado local, borradores, **historial de versiones con restauración**, publicación programada, identidad y **naturaleza obligatoria** (información, opinión, investigación, análisis, testimonio, hipótesis, sátira). |
| **Pensamiento crítico** | Reacciones de calidad (Bien argumentado, Informativo, Necesita fuentes, Cuestionable, Me hizo reflexionar, Aporta contexto), que no deciden la verdad. **Fuentes** con tipo, autor, fecha, relevancia, afirmación y postura. **Afirmaciones cuestionadas** (con selección de texto). **THE OTHER SIDE** (contrapuntos, evidencias contrarias, afirmaciones abiertas, comentarios en contra), sin forzar un contrario cuando no existe. **CRITICAL MODE**. **Mapa de argumentos** para debates. **Investigaciones** con hipótesis, contexto, cronología, documentos, hallazgos, contradicciones, preguntas pendientes, conclusión provisional e historial. |
| **Comentarios** | Jerárquicos, con tipo (argumento, contraargumento, evidencia, pregunta, corrección, opinión) y postura en debates. Citas verificadas contra el texto, fuente, menciones `@usuario` con aviso, edición con **historial público**, borrado, guardado, reporte, contraer y orden por relevancia argumentativa o fecha. |
| **CREDIBILITY** | Puntos por fuentes, correcciones, contrapuntos, actualizaciones y valoraciones de calidad, con **límites diarios**. Solo cuentan las valoraciones de cuentas con más de 24 h. «Necesita fuentes» y «Cuestionable» no restan. Las sanciones restan y se recuperan si la apelación prospera. Hay página pública que lo explica. |
| **Algoritmo** | Puntuación transparente: actualidad, calidad argumentativa, fuentes, correcciones, profundidad, intereses y diversidad. Penaliza el spam reportado y los votos de cuentas nuevas, nunca la opinión impopular. Cada tarjeta incluye «¿Por qué veo esto?». Se puede desactivar la personalización, elegir orden cronológico, ocultar temas, restablecer el historial y explorar otras perspectivas. |
| **Comunidades** | Las 21 comunidades (`/world/`… `/random/`), cada una con descripción, normas, moderadores, buscador, filtros, destacados y opción de unirse. Las comunidades nuevas propuestas pasan por revisión pública. |
| **Moderación** | Reportes con 14 motivos. Panel por roles: reportes, apelaciones, usuarios y roles, comunidades y normas, **señales de spam**, registro de auditoría y editorial. **Motivo público obligatorio**, sin poder editar contenido ajeno, sin moderar lo propio, **apelación revisada por otra persona**. Advertencias de contenido sensible. Notas de contexto antes que borrar. |
| **Transparencia** | Informe en tiempo real (reportes, decisiones por tipo, tasa de apelaciones aceptadas) y registro público de decisiones (con rol, no identidad, de quien decide). |
| **WORLD NOW** | Acontecimientos con cronología y niveles **confirmado / en desarrollo / sin verificar**, y publicaciones agrupadas por acontecimiento. |
| **Búsqueda** | Publicaciones, personas y seudónimos, comunidades, etiquetas, comentarios y fuentes. Filtros por tipo, fecha, comunidad, autor, idioma, estado de fuentes y orden. Sugerencias y búsquedas recientes (desactivables). |
| **Lectura** | Titular grande, subtítulo, autor con Credibility, fecha, tiempo de lectura, portada con pie, **índice**, **barra de progreso**, **modo sin distracciones**, referencias, correcciones, versiones, relacionados, compartir, guardar, aportar evidencia, cuestionar una afirmación y JSON-LD. |
| **Otros** | Guardados, notificaciones, **mensajes privados**, configuración completa, **THE MANIFESTO** (texto íntegro), THE ARCHIVE, UNANSWERED, BEYOND THE HEADLINES, THE DAILY QUESTION, normas, privacidad, apoyar, 404, sitemap y robots. |
| **Idiomas** | Español e inglés, con detección del navegador y selección manual. La marca y los eslóganes se mantienen en su forma original. |

---

## Estado real

Para no dar por implementado algo que solo se ve en la interfaz:

| Funcionalidad | Estado |
|---|---|
| Toda la aplicación sobre el **adaptador local** (`.data/db.json`) | ✅ Funcional y probada (e2e) |
| Migraciones de **Supabase** (esquema, RLS, vistas, RPC, disparadores) | ✅ Escritas y probadas contra PostgreSQL 16 (`npm run test:db`) |
| **Adaptador Supabase** en la aplicación (sustituir `src/lib/db/store.ts` por consultas a Supabase) | ⏳ **Pendiente.** La app todavía lee y escribe en el archivo local. |
| Verificación de correo y recuperación de contraseña | ⏳ Pendiente. En producción las daría Supabase Auth; en modo local no hay envío de correo. |
| Autenticación en dos pasos (TOTP) | ✅ Implementada (local) |
| Notificaciones | ✅ Se generan y se marcan como leídas. ⏳ Sin tiempo real (Supabase Realtime pendiente): se ven al navegar. |
| Mensajes privados | ✅ Funcionales. ⏳ Sin tiempo real. |
| CRITICAL MODE | ✅ Heurístico por reglas lingüísticas, **sin IA**, con aviso explícito de sus límites. |
| WORLD NOW | ✅ Funcional con datos **ficticios**. ⏳ Sin integración con agencias de noticias. |
| Subida de imágenes | ✅ Validada por firma binaria y servida con CSP `sandbox`. ⏳ Se guarda en disco local (pendiente: Supabase Storage). |
| Limitación de solicitudes | ✅ En memoria, por proceso. ⏳ Con varias instancias hace falta un almacén compartido (Redis o Postgres). |
| Panel de administración | ✅ Funcional. ⚠️ Textos solo en español. |
| PWA | ⚠️ Solo manifiesto e icono; sin service worker ni modo sin conexión. |
| Traducción automática de contenido, herramientas periodísticas avanzadas, financiación comunitaria, pagos | ⏳ No implementado (fase 3). La página «Apoyar» describe el compromiso, no una función activa. |
| Copias de seguridad | ⏳ Las da el plan de Supabase. En modo local basta con copiar `.data/`. |

---

## Arquitectura

```
src/
├── app/
│   ├── (main)/              páginas con la estructura de tres columnas
│   │   ├── page.tsx         portada
│   │   ├── p/[slug]/        lectura (+ /edit)
│   │   ├── publish/         compositor
│   │   ├── c/, now/, search/, u/[handle]/, settings/, admin/ …
│   │   └── manifesto/, about/, rules/, transparency/, credibility/, algorithm/, privacy/, support/
│   ├── (auth)/              login, 2FA y registro
│   ├── actions/             Server Actions (auth, posts, social, settings, moderation)
│   ├── api/me/export/       exportación RGPD
│   ├── media/[name]/        imágenes subidas
│   └── sitemap.ts, robots.ts
├── components/              shell, post, editor, forms, ui, brand
├── lib/
│   ├── db/                  tipos, almacén local, contenido de demostración
│   ├── domain/              vista pública, feed/algoritmo, búsqueda, Critical Mode, servicios
│   ├── auth/                contraseñas (scrypt), sesiones, TOTP, permisos
│   ├── security/            saneado HTML, limitación de solicitudes
│   └── i18n/                diccionarios es/en
└── proxy.ts                 CSP con nonce por petición
supabase/
├── migrations/              0001 esquema · 0002 seguridad · 0003 comunidades
└── tests/                   imitación del entorno Supabase + pruebas de RLS
scripts/
├── e2e.mjs                  prueba de extremo a extremo (Playwright)
└── test-db.sh               migraciones + pruebas de RLS en PostgreSQL efímero
tests/                       pruebas unitarias (Vitest)
```

**Capas:**
- La **interfaz** (componentes) nunca recibe `authorId`.
- La **lógica de dominio** vive en `lib/domain`. En particular, `view.ts` es la única puerta de salida de datos y aplica el anonimato.
- El **acceso a datos** está en `lib/db`.
- La **seguridad** está en `lib/auth`, `lib/security` y `proxy.ts`.

Las mutaciones son Server Actions, con validación Zod en servidor.

---

## Seguridad y privacidad

- **Contraseñas** con scrypt y sal aleatoria. **Sesiones** con token aleatorio de 256 bits; en la base de datos solo se guarda su SHA-256. Cookie `httpOnly`, `SameSite=Lax` y `Secure` en producción.
- **2FA TOTP** opcional (RFC 6238, verificado con el vector oficial).
- **CSRF:** las Server Actions comprueban el origen. No hay endpoints GET con efectos.
- **XSS:** el HTML enriquecido pasa por una lista blanca estricta en servidor (`sanitize-html`): enlaces `nofollow ugc noopener`, iframes solo de `youtube-nocookie` e imágenes solo `https` o propias. El texto plano lo escapa React. **CSP con nonce** y `strict-dynamic`.
- **Inyección SQL:** no hay SQL dinámico en la app. En Supabase se usan consultas parametrizadas y RLS.
- **Subidas:** máximo 5 MB, validadas por **firma binaria** (PNG, JPEG, GIF, WebP; sin SVG). Nombre UUID y `Content-Security-Policy: sandbox`.
- **Anti-bots:** campo trampa, tiempo mínimo de registro y **limitación de solicitudes** por acción.
- **Roles:** usuario, editor, moderador y administrador, con permisos centralizados en `lib/auth/permissions.ts` y replicados en RLS.
- **Anonimato:** el identificador `Anonymous #XXXX` es un HMAC del usuario y el hilo, y cambia en cada hilo. Seguir a alguien nunca revela su actividad anónima. El distintivo **OP** solo aparece si la publicación también es anónima. La autoría se conserva internamente para aplicar las normas: **no se promete anonimato absoluto**.
- **RGPD:** exportación completa en JSON (art. 15 y 20), supresión de cuenta (art. 17), personalización desactivable y solo cookies técnicas.
- **Reglamento de Servicios Digitales (UE):** motivo de cada decisión, registro público, apelaciones con revisión humana independiente e informe de transparencia.
- Las claves privadas (`SUPABASE_SERVICE_ROLE_KEY`) nunca llevan prefijo `NEXT_PUBLIC_`.

---

## Variables de entorno

Ver `.env.example`.

| Variable | Uso |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | URL canónica (Open Graph, sitemap). |
| `DATA_DRIVER` | `local` (único adaptador conectado hoy). |
| `DATA_DIR` | Carpeta de la base de datos local y de las subidas (por defecto `.data`). |
| `ANON_SECRET` | **Obligatorio en producción.** Secreto de los identificadores anónimos (≥ 32 caracteres aleatorios). |
| `DEMO_PASSWORD` | Contraseña de las cuentas de demostración. |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Para el futuro adaptador Supabase. |
| `SUPABASE_SERVICE_ROLE_KEY` | Solo servidor. Nunca en el cliente. |

---

## Base de datos (Supabase)

Las migraciones de `supabase/migrations` crean todas las entidades pedidas: `profiles`, `anonymous_identities`, `posts`, `articles`, `article_versions`, `communities`, `community_members`, `comments`, `reactions`, `sources`, `claims`, `evidence`, `counterpoints`, `investigations`, `investigation_updates`, `tags`, `post_tags`, `bookmarks`, `follows`, `notifications`, `conversations`, `messages`, `polls`, `poll_options`, `poll_votes`, `reports`, `moderation_actions`, `appeals`, `reputation_events`, `user_settings` y `recommendation_preferences`. Añaden además `corrections`, `world_events`, `conversation_participants`, `audit_log`, `announcements` y `site_config`.

Puntos clave de `0002_security.sql`:
- **RLS en todas las tablas** y `revoke all` por defecto.
- `author_id` **no es legible** por `anon` ni `authenticated`. La lectura pública se hace por las vistas `public_posts` y `public_comments`, que proyectan la identidad pública.
- **Disparadores:** el autor no puede cambiar la autoría, los campos de moderación ni su identidad tras publicar. Cada edición crea una versión, y los comentarios guardan su historial automáticamente.
- **RPC** `moderate()`, `resolve_appeal()` y `change_role()`: motivo obligatorio, sin conflicto de interés, revisión por otra persona y auditoría.
- CREDIBILITY y notificaciones calculadas **en servidor**, con límites diarios.

**Aplicar las migraciones:**

```bash
supabase link --project-ref <tu-proyecto>
```

```bash
supabase db push
```

Después del primer despliegue, cambia el secreto anónimo:

```sql
update app_private.secrets set value = '<valor aleatorio largo>' where name = 'anon';
```

---

## Pruebas

```bash
npm run typecheck
```

```bash
npm test
```

```bash
npm run test:db
```

```bash
npm run build
```

```bash
npm run test:e2e
```

Qué cubre cada una:
- `npm test`: unitarias (contraseñas, TOTP, anonimato, saneado XSS, permisos y Critical Mode).
- `npm run test:db`: migraciones y 28 comprobaciones de RLS. Necesita los binarios de PostgreSQL.
- `npm run test:e2e`: 19 flujos con Playwright sobre el build de producción y una base de datos nueva. Necesita haber ejecutado `npm run build` antes.

Los flujos e2e cubren:
- lectura pública y CRITICAL MODE;
- ausencia de errores de CSP;
- registro, y publicación anónima sin fuga de identidad;
- artículo con el editor;
- comentario, reacción, guardado, fuente y reporte;
- permisos (edición ajena, `/admin`, mensajes ajenos);
- ocultación por moderación, notificación y apelación;
- bloqueo de la autorrevisión y reversión por otra persona;
- exportación RGPD;
- inglés y modo claro;
- móvil sin desbordamiento.

Las pruebas encontraron y permitieron corregir, entre otros:
- una posible desanonimización en la vista pública de Supabase;
- una intrusión en conversaciones ajenas;
- páginas de error que devolvían HTTP 200;
- el saneador eliminaba `rel="nofollow"` de los enlaces.

---

## Despliegue

**Modo demostración en un servidor (VPS o contenedor):**

```bash
npm ci
```

```bash
npm run build
```

```bash
ANON_SECRET=<secreto> NEXT_PUBLIC_SITE_URL=https://tu-dominio npm start
```

Monta `DATA_DIR` en un volumen persistente.

**Vercel + Supabase (producción):** Vercel tiene un sistema de archivos efímero, así que el adaptador local **no es válido allí**. Antes hay que conectar el adaptador Supabase (ver [Estado real](#estado-real)). Pasos:

1. Crea el proyecto en Supabase y aplica las migraciones.
2. Importa el repositorio en Vercel.
3. Define `NEXT_PUBLIC_SITE_URL`, `ANON_SECRET` y las variables de Supabase (la clave `service_role`, solo como variable de servidor).
4. Configura Supabase Auth: confirmación de correo, recuperación de contraseña y URL del sitio.

---

## Decisiones técnicas

- **Server Actions en lugar de una API REST propia:** protección CSRF integrada, validación en servidor y menos superficie.
- **Adaptador local primero:** el entorno de desarrollo no tenía un proyecto de Supabase. Se priorizó un MVP funcional y probado de principio a fin, con el esquema de producción escrito y verificado aparte.
- **CRITICAL MODE sin IA:** reglas deterministas y explicables, sin enviar contenido a terceros ni presentar conjeturas como verdades. Se podría añadir un análisis por IA más adelante, siempre marcado como tal.
- **Sin Framer Motion:** las transiciones son CSS y respetan `prefers-reduced-motion`. Animar más no aportaba a la lectura.
- **Fuentes de Google por `<link>`** en lugar de `next/font`: el build no depende de la red.
- **Accesibilidad (objetivo WCAG 2.2 AA):** enlace «saltar al contenido», navegación por teclado, `aria-*` en controles y foco visible. El contraste está calculado (WCAG 2.x): todos los pares de texto superan 4.5:1. Para lograrlo hubo dos ajustes. El texto terciario usa `#7D7D7D`, porque `#666666` da 3.49:1 sobre `#080808`. Los fondos rojos con texto blanco usan `#D32F2F` (4.98:1), porque `#E53935` da 4.23:1; `#E53935` se mantiene como acento de marca para texto y detalles (4.74:1).

---

**RƎALIZE.** — Read. Question. Investigate. Understand.
