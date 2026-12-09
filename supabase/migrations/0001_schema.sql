-- ════════════════════════════════════════════════════════════════════
-- RƎALIZE. — esquema de base de datos (PostgreSQL / Supabase)
-- 0001: tipos, tablas, restricciones e índices.
-- La seguridad (RLS, permisos de columna, vistas públicas y RPC) está en
-- 0002_security.sql.
-- ════════════════════════════════════════════════════════════════════

-- En Supabase las extensiones viven en el esquema «extensions».
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ── Tipos ───────────────────────────────────────────────────────────
create type public.user_role      as enum ('user', 'editor', 'moderator', 'admin');
create type public.user_status    as enum ('active', 'suspended', 'deleted');
create type public.post_kind      as enum ('article', 'quick', 'debate', 'investigation', 'testimony', 'question', 'poll', 'counterpoint');
create type public.post_nature    as enum ('information', 'opinion', 'investigation', 'analysis', 'testimony', 'hypothesis', 'satire');
create type public.identity_mode  as enum ('profile', 'pseudonym', 'anonymous');
create type public.post_status    as enum ('draft', 'published', 'hidden', 'removed');
create type public.comment_kind   as enum ('argument', 'counterargument', 'evidence', 'question', 'correction', 'opinion');
create type public.comment_status as enum ('visible', 'hidden', 'deleted');
create type public.stance         as enum ('for', 'against', 'alternative');
create type public.reaction_type  as enum ('well_argued', 'informative', 'needs_sources', 'questionable', 'made_me_think', 'adds_context');
create type public.source_type    as enum ('scientific', 'official', 'primary', 'journalism', 'statistics', 'testimony', 'opinion', 'unverified');
create type public.source_stance  as enum ('supports', 'challenges', 'context');
create type public.report_reason  as enum ('threat', 'harassment', 'doxxing', 'sexual_exploitation', 'illegal', 'violence', 'impersonation', 'scam', 'spam', 'coordinated', 'malware', 'intimate', 'misleading', 'other');
create type public.report_status  as enum ('open', 'resolved', 'dismissed');
create type public.appeal_status  as enum ('open', 'upheld', 'reversed');
create type public.verification   as enum ('confirmed', 'developing', 'unverified');

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ── Perfiles e identidades ─────────────────────────────────────────
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  handle          text not null check (handle ~ '^[A-Za-z0-9_]{3,24}$'),
  display_name    text not null check (char_length(display_name) between 1 and 50),
  bio             text not null default '' check (char_length(bio) <= 500),
  avatar_url      text check (avatar_url is null or avatar_url ~ '^https://'),
  interests       text[] not null default '{}',
  role            public.user_role not null default 'user',
  status          public.user_status not null default 'active',
  suspended_until timestamptz,
  is_demo         boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index profiles_handle_lower_idx on public.profiles (lower(handle));
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();

-- Seudónimos persistentes y etiquetas anónimas por hilo.
create table public.anonymous_identities (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references public.profiles (id) on delete cascade,
  kind         text not null check (kind in ('pseudonym', 'thread')),
  handle       text check (handle is null or handle ~ '^[A-Za-z0-9_]{3,24}$'),
  display_name text check (display_name is null or char_length(display_name) between 1 and 50),
  bio          text not null default '' check (char_length(bio) <= 300),
  scope_id     uuid,          -- publicación (hilo) para kind = 'thread'
  tag          char(4),       -- p. ej. A7F2 para kind = 'thread'
  created_at   timestamptz not null default now(),
  check ((kind = 'pseudonym' and handle is not null and display_name is not null) or (kind = 'thread' and scope_id is not null and tag is not null))
);
create unique index anonymous_identities_handle_idx on public.anonymous_identities (lower(handle)) where kind = 'pseudonym';
create unique index anonymous_identities_thread_idx on public.anonymous_identities (owner_id, scope_id) where kind = 'thread';
create index anonymous_identities_owner_idx on public.anonymous_identities (owner_id);

-- ── Comunidades ─────────────────────────────────────────────────────
create table public.communities (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique check (slug ~ '^[a-z0-9]{3,24}$'),
  name           text not null check (char_length(name) between 3 and 40),
  description_es text not null default '',
  description_en text not null default '',
  rules          text[] not null default '{}',
  created_by     uuid references public.profiles (id) on delete set null,
  status         text not null default 'pending' check (status in ('active', 'pending', 'rejected')),
  is_demo        boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create trigger communities_updated_at before update on public.communities for each row execute function public.set_updated_at();

create table public.community_members (
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  role         text not null default 'member' check (role in ('member', 'moderator')),
  joined_at    timestamptz not null default now(),
  primary key (community_id, user_id)
);
create index community_members_user_idx on public.community_members (user_id);

-- ── WORLD NOW ───────────────────────────────────────────────────────
create table public.world_events (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique,
  title      text not null,
  summary    text not null default '',
  region     text not null default '',
  category   text not null default '',
  status     public.verification not null default 'developing',
  is_demo    boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger world_events_updated_at before update on public.world_events for each row execute function public.set_updated_at();

create table public.world_event_updates (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references public.world_events (id) on delete cascade,
  text         text not null,
  verification public.verification not null,
  source_label text not null default '',
  created_at   timestamptz not null default now()
);
create index world_event_updates_event_idx on public.world_event_updates (event_id, created_at desc);

-- ── Publicaciones ───────────────────────────────────────────────────
create table public.posts (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique check (slug ~ '^[a-z0-9-]{3,90}$'),
  kind              public.post_kind not null,
  author_id         uuid not null references public.profiles (id) on delete cascade, -- PRIVADO: sin permiso de lectura para anon/authenticated
  identity_mode     public.identity_mode not null default 'profile',
  pseudonym_id      uuid references public.anonymous_identities (id) on delete restrict,
  community_id      uuid not null references public.communities (id),
  title             text not null check (char_length(title) between 1 and 200),
  body              text not null default '' check (char_length(body) <= 400000), -- HTML saneado en servidor
  excerpt           text not null default '',
  nature            public.post_nature not null,
  lang              text not null default 'es' check (lang in ('es', 'en')),
  status            public.post_status not null default 'draft',
  publish_at        timestamptz not null default now(),
  locked            boolean not null default false,
  featured          boolean not null default false,
  sensitive         text,
  context_note      text,
  context_action_id uuid,
  hidden_reason     text,
  event_id          uuid references public.world_events (id) on delete set null,
  debate_claim      text,
  is_demo           boolean not null default false,
  search            tsvector generated always as (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(excerpt, ''))) stored,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check ((identity_mode = 'pseudonym') = (pseudonym_id is not null))
);
create index posts_public_idx on public.posts (publish_at desc) where status = 'published';
create index posts_community_idx on public.posts (community_id, publish_at desc);
create index posts_author_idx on public.posts (author_id);
create index posts_kind_idx on public.posts (kind, publish_at desc);
create index posts_event_idx on public.posts (event_id) where event_id is not null;
create index posts_search_idx on public.posts using gin (search);
create index posts_title_trgm_idx on public.posts using gin (title extensions.gin_trgm_ops);
create trigger posts_updated_at before update on public.posts for each row execute function public.set_updated_at();

-- Datos específicos de artículos (y formatos extensos).
create table public.articles (
  post_id         uuid primary key references public.posts (id) on delete cascade,
  subtitle        text check (char_length(subtitle) <= 400),
  cover_url       text check (cover_url is null or cover_url ~ '^(https://|/media/)'),
  cover_caption   text,
  word_count      integer not null default 0 check (word_count >= 0),
  reading_minutes integer not null default 1 check (reading_minutes >= 1),
  footnotes       jsonb not null default '[]'::jsonb
);

create table public.article_versions (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  title      text not null,
  subtitle   text,
  body       text not null,
  note       text not null default '',
  created_at timestamptz not null default now()
);
create index article_versions_post_idx on public.article_versions (post_id, created_at desc);

create table public.corrections (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  text       text not null check (char_length(text) between 10 and 2000),
  created_at timestamptz not null default now()
);
create index corrections_post_idx on public.corrections (post_id);

create table public.counterpoints (
  post_id          uuid primary key references public.posts (id) on delete cascade,
  original_post_id uuid not null references public.posts (id) on delete cascade,
  created_at       timestamptz not null default now(),
  check (post_id <> original_post_id)
);
create index counterpoints_original_idx on public.counterpoints (original_post_id);

create table public.investigations (
  post_id        uuid primary key references public.posts (id) on delete cascade,
  hypothesis     text not null default '',
  context        text not null default '',
  open_questions text[] not null default '{}',
  findings       text[] not null default '{}',
  contradictions text[] not null default '{}',
  provisional    text not null default '',
  timeline       jsonb not null default '[]'::jsonb,
  documents      jsonb not null default '[]'::jsonb
);

create table public.investigation_updates (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.investigations (post_id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  text       text not null check (char_length(text) between 3 and 2000),
  created_at timestamptz not null default now()
);
create index investigation_updates_post_idx on public.investigation_updates (post_id, created_at desc);

-- ── Etiquetas ───────────────────────────────────────────────────────
create table public.tags (
  id   uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40)
);
create unique index tags_name_idx on public.tags (lower(name));

create table public.post_tags (
  post_id uuid not null references public.posts (id) on delete cascade,
  tag_id  uuid not null references public.tags (id) on delete cascade,
  primary key (post_id, tag_id)
);
create index post_tags_tag_idx on public.post_tags (tag_id);

-- ── Comentarios ─────────────────────────────────────────────────────
create table public.comments (
  id            uuid primary key default gen_random_uuid(),
  post_id       uuid not null references public.posts (id) on delete cascade,
  parent_id     uuid references public.comments (id) on delete cascade,
  author_id     uuid not null references public.profiles (id) on delete cascade, -- PRIVADO
  identity_mode public.identity_mode not null default 'profile',
  pseudonym_id  uuid references public.anonymous_identities (id) on delete restrict,
  body          text not null default '' check (char_length(body) <= 5000),
  kind          public.comment_kind not null default 'opinion',
  stance        public.stance,
  quote         text check (char_length(quote) <= 500),
  source_url    text check (source_url is null or source_url ~ '^https?://'),
  edit_history  jsonb not null default '[]'::jsonb,
  status        public.comment_status not null default 'visible',
  hidden_reason text,
  is_demo       boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check ((identity_mode = 'pseudonym') = (pseudonym_id is not null)),
  check (status = 'deleted' or char_length(body) >= 2)
);
create index comments_post_idx on public.comments (post_id, created_at);
create index comments_parent_idx on public.comments (parent_id);
create index comments_author_idx on public.comments (author_id);
create trigger comments_updated_at before update on public.comments for each row execute function public.set_updated_at();

-- ── Reacciones (sobre publicación O comentario) ─────────────────────
create table public.reactions (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid references public.posts (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  type       public.reaction_type not null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id, comment_id) = 1)
);
create unique index reactions_post_unique on public.reactions (post_id, user_id, type) where post_id is not null;
create unique index reactions_comment_unique on public.reactions (comment_id, user_id, type) where comment_id is not null;
create index reactions_user_idx on public.reactions (user_id);

-- ── Fuentes, afirmaciones y evidencias ──────────────────────────────
create table public.sources (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  added_by   uuid not null references public.profiles (id) on delete cascade,
  url        text check (url is null or url ~ '^https?://'),
  title      text not null check (char_length(title) between 2 and 300),
  author     text,
  date_label text,
  type       public.source_type not null,
  relevance  text not null default '' check (char_length(relevance) <= 1000),
  claim_text text not null default '' check (char_length(claim_text) <= 500),
  stance     public.source_stance not null default 'supports',
  is_demo    boolean not null default false,
  created_at timestamptz not null default now()
);
create index sources_post_idx on public.sources (post_id);
create unique index sources_post_url_idx on public.sources (post_id, url) where url is not null;

create table public.claims (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  raised_by  uuid not null references public.profiles (id) on delete cascade,
  quote      text not null check (char_length(quote) between 8 and 500),
  question   text not null check (char_length(question) between 10 and 1000),
  status     text not null default 'open' check (status in ('open', 'addressed')),
  created_at timestamptz not null default now()
);
create index claims_post_idx on public.claims (post_id);

create table public.evidence (
  id         uuid primary key default gen_random_uuid(),
  claim_id   uuid not null references public.claims (id) on delete cascade,
  source_id  uuid not null references public.sources (id) on delete cascade,
  stance     public.source_stance not null,
  note       text not null default '',
  added_by   uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (claim_id, source_id)
);

-- ── Social ──────────────────────────────────────────────────────────
create table public.bookmarks (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  post_id    uuid references public.posts (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id, comment_id) = 1)
);
create unique index bookmarks_post_unique on public.bookmarks (user_id, post_id) where post_id is not null;
create unique index bookmarks_comment_unique on public.bookmarks (user_id, comment_id) where comment_id is not null;

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  type       text not null check (type in ('reply', 'mention', 'follow', 'counterpoint', 'source', 'claim', 'moderation', 'appeal', 'message')),
  text       text not null check (char_length(text) <= 280),
  href       text not null,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- ── Mensajería privada ──────────────────────────────────────────────
create table public.conversations (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.conversation_participants (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  last_read_at    timestamptz,
  primary key (conversation_id, user_id)
);
create index conversation_participants_user_idx on public.conversation_participants (user_id);

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid not null references public.profiles (id) on delete cascade,
  body            text not null check (char_length(body) between 1 and 4000),
  created_at      timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

-- ── Encuestas ───────────────────────────────────────────────────────
create table public.polls (
  post_id   uuid primary key references public.posts (id) on delete cascade,
  closes_at timestamptz
);

create table public.poll_options (
  id       uuid primary key default gen_random_uuid(),
  post_id  uuid not null references public.polls (post_id) on delete cascade,
  label    text not null check (char_length(label) between 1 and 120),
  position smallint not null default 0,
  unique (post_id, id)
);

create table public.poll_votes (
  post_id    uuid not null references public.polls (post_id) on delete cascade,
  option_id  uuid not null,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id),                       -- un voto por persona
  foreign key (post_id, option_id) references public.poll_options (post_id, id) on delete cascade
);

-- ── Moderación ──────────────────────────────────────────────────────
create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('post', 'comment', 'user')),
  target_id   uuid not null,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason      public.report_reason not null,
  details     text not null default '' check (char_length(details) <= 1000),
  status      public.report_status not null default 'open',
  resolution  text,
  resolved_by uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index reports_open_unique on public.reports (reporter_id, target_id) where status = 'open';
create index reports_status_idx on public.reports (status, created_at desc);
create index reports_target_idx on public.reports (target_id);

create table public.moderation_actions (
  id               uuid primary key default gen_random_uuid(),
  actor_id         uuid not null references public.profiles (id),
  actor_role       public.user_role not null,
  action           text not null check (action in (
                     'dismiss_report', 'add_context', 'mark_sensitive', 'hide_post', 'restore_post', 'hide_comment', 'restore_comment',
                     'lock_post', 'unlock_post', 'suspend_user', 'unsuspend_user', 'approve_community', 'reject_community',
                     'change_role', 'feature_post', 'unfeature_post', 'announcement')),
  target_type      text not null check (target_type in ('post', 'comment', 'user', 'community', 'report', 'site')),
  target_id        uuid not null,
  affected_user_id uuid references public.profiles (id) on delete set null,
  reason           text not null check (char_length(reason) >= 10),
  rule             text,
  report_id        uuid references public.reports (id) on delete set null,
  created_at       timestamptz not null default now(),
  reversed_at      timestamptz,
  check (affected_user_id is null or affected_user_id <> actor_id)  -- nadie modera su propio contenido
);
create index moderation_actions_created_idx on public.moderation_actions (created_at desc);
create index moderation_actions_affected_idx on public.moderation_actions (affected_user_id);

create table public.appeals (
  id          uuid primary key default gen_random_uuid(),
  action_id   uuid not null unique references public.moderation_actions (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  text        text not null check (char_length(text) between 20 and 3000),
  status      public.appeal_status not null default 'open',
  reviewer_id uuid references public.profiles (id) on delete set null,
  response    text,
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);
create index appeals_status_idx on public.appeals (status);

create table public.reputation_events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  delta      integer not null check (delta between -50 and 50),
  reason     text not null check (reason in ('source_added', 'quality_reaction', 'correction_published', 'counterpoint_published', 'investigation_update', 'context_added', 'claim_addressed', 'sanction_upheld', 'sanction_reversed')),
  ref_id     uuid,
  created_at timestamptz not null default now()
);
create index reputation_events_user_idx on public.reputation_events (user_id, created_at desc);

create table public.audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid references public.profiles (id) on delete set null,
  action     text not null,
  details    text not null default '',
  created_at timestamptz not null default now()
);

-- ── Preferencias ────────────────────────────────────────────────────
create table public.user_settings (
  user_id             uuid primary key references public.profiles (id) on delete cascade,
  theme               text not null default 'dark' check (theme in ('dark', 'light')),
  locale              text not null default 'es' check (locale in ('es', 'en')),
  show_sensitive      boolean not null default false,
  keep_search_history boolean not null default true,
  recent_searches     text[] not null default '{}',
  updated_at          timestamptz not null default now()
);
create trigger user_settings_updated_at before update on public.user_settings for each row execute function public.set_updated_at();

create table public.recommendation_preferences (
  user_id         uuid primary key references public.profiles (id) on delete cascade,
  personalization boolean not null default true,
  feed_order      text not null default 'recommended' check (feed_order in ('recommended', 'chronological')),
  interests       text[] not null default '{}',
  hidden_topics   text[] not null default '{}',
  explore_other   boolean not null default true,
  affinity        jsonb not null default '{}'::jsonb,
  updated_at      timestamptz not null default now()
);
create trigger recommendation_preferences_updated_at before update on public.recommendation_preferences for each row execute function public.set_updated_at();

-- ── Sitio ───────────────────────────────────────────────────────────
create table public.announcements (
  id         uuid primary key default gen_random_uuid(),
  text       text not null check (char_length(text) between 5 and 300),
  active     boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.site_config (
  id                boolean primary key default true check (id),   -- fila única
  big_picture_id    uuid references public.posts (id) on delete set null,
  daily_question_es text not null default '',
  daily_question_en text not null default ''
);
insert into public.site_config (id) values (true);
