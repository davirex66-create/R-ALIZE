-- ════════════════════════════════════════════════════════════════════
-- RƎALIZE. — seguridad
-- Row Level Security en todas las tablas, permisos de columna, vistas
-- públicas que garantizan el anonimato, disparadores de integridad y
-- funciones RPC de moderación (con registro obligatorio).
--
-- Principios:
--  · author_id de publicaciones y comentarios NUNCA es legible por los
--    roles anon/authenticated. La lectura pública se hace por vistas que
--    proyectan la identidad pública (perfil, seudónimo o Anonymous #XXXX).
--  · Solo el autor edita su contenido. Los moderadores no tienen permiso
--    de UPDATE sobre contenido ajeno: actúan mediante public.moderate(),
--    que exige motivo, prohíbe el conflicto de interés y lo registra todo.
--  · Las ediciones de comentarios guardan su historial automáticamente.
-- ════════════════════════════════════════════════════════════════════

create schema if not exists app_private;
revoke all on schema app_private from public;

-- Secreto para derivar etiquetas anónimas. Cámbialo tras desplegar:
--   update app_private.secrets set value = '<valor aleatorio largo>' where name = 'anon';
create table app_private.secrets (name text primary key, value text not null);
insert into app_private.secrets values ('anon', encode(extensions.gen_random_bytes(32), 'hex'));

-- ── Funciones auxiliares ────────────────────────────────────────────
create or replace function public.my_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and status = 'active'
$$;

create or replace function public.is_active_user() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'active')
$$;

create or replace function public.is_moderator() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('moderator', 'admin'), false)
$$;

create or replace function public.is_editor() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('editor', 'admin'), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'admin', false)
$$;

create or replace function app_private.anon_tag(p_user uuid, p_scope uuid) returns text
language sql stable security definer set search_path = public, app_private as $$
  select upper(left(encode(extensions.hmac(p_user::text || ':' || p_scope::text, (select value from app_private.secrets where name = 'anon'), 'sha256'), 'hex'), 4))
$$;
revoke all on function app_private.anon_tag(uuid, uuid) from public;

-- Envoltorios públicos: solo reciben el id del contenido y devuelven su etiqueta
-- (ya pública). Nunca se expone anon_tag(usuario, ámbito), porque los id de
-- perfil son públicos y permitiría desanonimizar autores por fuerza bruta.
create or replace function public.post_anon_tag(p_post uuid) returns text
language sql stable security definer set search_path = public, app_private as $$
  select app_private.anon_tag(author_id, id) from public.posts where id = p_post and identity_mode = 'anonymous'
$$;
create or replace function public.comment_anon_tag(p_comment uuid) returns text
language sql stable security definer set search_path = public, app_private as $$
  select app_private.anon_tag(author_id, post_id) from public.comments where id = p_comment and identity_mode = 'anonymous'
$$;

create or replace function public.post_is_public(p public.posts) returns boolean
language sql stable as $$
  select p.status = 'published' and p.publish_at <= now()
$$;

-- Visibilidad de una publicación para el usuario actual (sin exponer author_id).
create or replace function public.can_see_post(p_post uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.posts p
    where p.id = p_post
      and ((p.status = 'published' and p.publish_at <= now())
           or p.author_id = auth.uid()
           or (public.is_moderator() and p.status in ('hidden', 'removed')))
  )
$$;

create or replace function public.is_post_author(p_post uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.posts where id = p_post and author_id = auth.uid())
$$;

create or replace function public.is_participant(p_conversation uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_participants where conversation_id = p_conversation and user_id = auth.uid())
$$;

create or replace function public.participant_count(p_conversation uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.conversation_participants where conversation_id = p_conversation
$$;

-- ── Alta de perfil al registrarse (Supabase Auth) ───────────────────
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_handle text := coalesce(new.raw_user_meta_data ->> 'handle', 'user_' || left(replace(new.id::text, '-', ''), 10));
begin
  insert into public.profiles (id, handle, display_name)
  values (new.id, v_handle, coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), v_handle));
  insert into public.user_settings (user_id) values (new.id);
  insert into public.recommendation_preferences (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ── Disparadores de integridad ──────────────────────────────────────
create or replace function public.is_privileged_session() returns boolean
language sql stable as $$
  select current_user not in ('anon', 'authenticated')
$$;

-- Un usuario no puede cambiarse el rol, el estado ni la marca de demo.
create or replace function public.profiles_guard() returns trigger
language plpgsql as $$
begin
  if not public.is_privileged_session() and (new.role is distinct from old.role or new.status is distinct from old.status
      or new.suspended_until is distinct from old.suspended_until or new.is_demo is distinct from old.is_demo or new.id is distinct from old.id) then
    raise exception 'No se pueden modificar rol, estado o identificador del perfil' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles for each row execute function public.profiles_guard();

-- El autor edita el contenido, pero no la autoría, la identidad una vez
-- publicada ni los campos que corresponden a la moderación.
create or replace function public.posts_guard() returns trigger
language plpgsql as $$
begin
  if public.is_privileged_session() then return new; end if;
  if tg_op = 'INSERT' then
    if new.status not in ('draft', 'published') or new.locked or new.featured or new.context_note is not null or new.hidden_reason is not null or new.is_demo then
      raise exception 'Campos reservados a la moderación' using errcode = '42501';
    end if;
    if new.pseudonym_id is not null and not exists (select 1 from public.anonymous_identities where id = new.pseudonym_id and owner_id = auth.uid() and kind = 'pseudonym') then
      raise exception 'Seudónimo no válido' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.author_id is distinct from old.author_id or new.kind is distinct from old.kind
     or new.locked is distinct from old.locked or new.featured is distinct from old.featured
     or new.context_note is distinct from old.context_note or new.context_action_id is distinct from old.context_action_id
     or new.hidden_reason is distinct from old.hidden_reason or new.is_demo is distinct from old.is_demo then
    raise exception 'Campo no modificable por el autor' using errcode = '42501';
  end if;
  if old.status <> 'draft' and (new.identity_mode is distinct from old.identity_mode or new.pseudonym_id is distinct from old.pseudonym_id or new.publish_at is distinct from old.publish_at) then
    raise exception 'La identidad y la fecha no cambian tras publicar' using errcode = '42501';
  end if;
  if new.status is distinct from old.status and not (old.status = 'draft' and new.status = 'published') then
    raise exception 'Transición de estado no permitida' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger posts_guard before insert or update on public.posts for each row execute function public.posts_guard();

-- Cada cambio de texto de una publicación crea una versión (historial auditable).
create or replace function public.posts_versioning() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.body is distinct from old.body or new.title is distinct from old.title then
    insert into public.article_versions (post_id, title, subtitle, body, note)
    values (new.id, new.title, (select subtitle from public.articles where post_id = new.id), new.body,
            coalesce(nullif(current_setting('realize.version_note', true), ''), 'Edición'));
  end if;
  return new;
end $$;
create trigger posts_versioning after update on public.posts for each row execute function public.posts_versioning();

-- Los comentarios guardan su historial de ediciones: nada se reescribe en silencio.
create or replace function public.comments_guard() returns trigger
language plpgsql as $$
begin
  if public.is_privileged_session() then return new; end if;
  if tg_op = 'INSERT' then
    if new.status <> 'visible' or new.edit_history <> '[]'::jsonb then
      raise exception 'Estado inicial no válido' using errcode = '42501';
    end if;
    if new.pseudonym_id is not null and not exists (select 1 from public.anonymous_identities where id = new.pseudonym_id and owner_id = auth.uid() and kind = 'pseudonym') then
      raise exception 'Seudónimo no válido' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.author_id is distinct from old.author_id or new.post_id is distinct from old.post_id or new.parent_id is distinct from old.parent_id
     or new.identity_mode is distinct from old.identity_mode or new.hidden_reason is distinct from old.hidden_reason
     or new.edit_history is distinct from old.edit_history then
    raise exception 'Campo no modificable' using errcode = '42501';
  end if;
  if old.status <> 'visible' then
    raise exception 'Comentario no editable' using errcode = '42501';
  end if;
  if new.status = 'deleted' then
    new.body := '';
    new.quote := null;
    new.source_url := null;
    new.edit_history := '[]'::jsonb;
  elsif new.status <> 'visible' then
    raise exception 'Transición de estado no permitida' using errcode = '42501';
  elsif new.body is distinct from old.body then
    new.edit_history := old.edit_history || jsonb_build_array(jsonb_build_object('body', old.body, 'at', old.updated_at));
  end if;
  return new;
end $$;
create trigger comments_guard before insert or update on public.comments for each row execute function public.comments_guard();

create or replace function public.pseudonyms_limit() returns trigger
language plpgsql as $$
begin
  if new.kind = 'pseudonym' and (select count(*) from public.anonymous_identities where owner_id = new.owner_id and kind = 'pseudonym') >= 3 then
    raise exception 'Máximo 3 seudónimos' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger pseudonyms_limit before insert on public.anonymous_identities for each row execute function public.pseudonyms_limit();

-- ── CREDIBILITY: eventos calculados en servidor con límites diarios ─
create or replace function public.add_reputation(p_user uuid, p_delta int, p_reason text, p_ref uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_cap int := case p_reason when 'quality_reaction' then 10 when 'source_added' then 15 when 'investigation_update' then 6 when 'context_added' then 6 else null end;
begin
  if v_cap is not null and (select coalesce(sum(abs(delta)), 0) from public.reputation_events
                            where user_id = p_user and reason = p_reason and created_at > now() - interval '1 day') >= v_cap then
    return;
  end if;
  insert into public.reputation_events (user_id, delta, reason, ref_id) values (p_user, p_delta, p_reason, p_ref);
end $$;
revoke all on function public.add_reputation(uuid, int, text, uuid) from public, anon, authenticated;

create or replace function public.rep_on_source() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.add_reputation(new.added_by, 3, 'source_added', new.id);
  return new;
end $$;
create trigger rep_on_source after insert on public.sources for each row execute function public.rep_on_source();

create or replace function public.rep_on_correction() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.reputation_events where reason = 'correction_published' and ref_id = new.post_id) then
    perform public.add_reputation(new.author_id, 5, 'correction_published', new.post_id);
  end if;
  return new;
end $$;
create trigger rep_on_correction after insert on public.corrections for each row execute function public.rep_on_correction();

create or replace function public.rep_on_reaction() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
begin
  if tg_op = 'DELETE' then
    delete from public.reputation_events where ref_id = old.id;
    return old;
  end if;
  v_owner := coalesce((select author_id from public.posts where id = new.post_id), (select author_id from public.comments where id = new.comment_id));
  if v_owner = new.user_id then
    raise exception 'No puedes valorar tu propio contenido' using errcode = '42501';
  end if;
  if new.type in ('well_argued', 'informative', 'adds_context')
     and (select created_at from public.profiles where id = new.user_id) < now() - interval '24 hours' then
    perform public.add_reputation(v_owner, 1, 'quality_reaction', new.id);
  end if;
  return new;
end $$;
create trigger rep_on_reaction after insert or delete on public.reactions for each row execute function public.rep_on_reaction();

-- ── Notificaciones generadas en servidor ────────────────────────────
create or replace function public.notify(p_user uuid, p_type text, p_text text, p_href text) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, text, href) values (p_user, p_type, left(p_text, 280), p_href)
$$;
revoke all on function public.notify(uuid, text, text, text) from public, anon, authenticated;

create or replace function public.notify_on_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_post public.posts;
  v_label text;
  v_parent_author uuid;
begin
  select * into v_post from public.posts where id = new.post_id;
  v_label := case new.identity_mode
    when 'anonymous' then 'Anonymous #' || app_private.anon_tag(new.author_id, new.post_id)
    when 'pseudonym' then (select display_name from public.anonymous_identities where id = new.pseudonym_id)
    else (select display_name from public.profiles where id = new.author_id) end;
  if new.parent_id is not null then
    select author_id into v_parent_author from public.comments where id = new.parent_id;
    if v_parent_author <> new.author_id then
      perform public.notify(v_parent_author, 'reply', v_label || ' ha respondido a tu comentario.', '/p/' || v_post.slug || '#c-' || new.id);
    end if;
  end if;
  if v_post.author_id <> new.author_id and v_post.author_id is distinct from v_parent_author then
    perform public.notify(v_post.author_id, 'reply', v_label || ' ha comentado en «' || left(v_post.title, 60) || '».', '/p/' || v_post.slug || '#c-' || new.id);
  end if;
  return new;
end $$;
create trigger notify_on_comment after insert on public.comments for each row execute function public.notify_on_comment();

-- ════════════════════════════════════════════════════════════════════
-- Vistas públicas (proyección de identidad pública)
-- Se ejecutan con los privilegios del propietario y aplican ellas mismas
-- el filtro de visibilidad; por eso son security_barrier.
-- ════════════════════════════════════════════════════════════════════
create or replace view public.public_posts with (security_barrier = true) as
select
  p.id, p.slug, p.kind, p.identity_mode, p.community_id, p.title, p.body, p.excerpt, p.nature, p.lang, p.status,
  p.publish_at, p.locked, p.featured, p.sensitive, p.context_note, p.hidden_reason, p.event_id, p.debate_claim,
  p.is_demo, p.created_at, p.updated_at,
  case when p.identity_mode = 'profile' then p.author_id end as profile_id,
  case when p.identity_mode = 'pseudonym' then p.pseudonym_id end as pseudonym_id,
  case when p.identity_mode = 'anonymous' then public.post_anon_tag(p.id) end as anon_tag,
  (p.author_id = auth.uid()) as is_mine,
  a.subtitle, a.cover_url, a.cover_caption, a.word_count, a.reading_minutes, a.footnotes,
  c.original_post_id as counterpoint_of
from public.posts p
left join public.articles a on a.post_id = p.id
left join public.counterpoints c on c.post_id = p.id
where (p.status = 'published' and p.publish_at <= now())
   or p.author_id = auth.uid()
   or (public.is_moderator() and p.status in ('hidden', 'removed'));

create or replace view public.public_comments with (security_barrier = true) as
select
  c.id, c.post_id, c.parent_id, c.identity_mode, c.kind, c.stance, c.status, c.created_at, c.updated_at, c.is_demo,
  case when c.status = 'visible' then c.body else '' end as body,
  case when c.status = 'visible' then c.quote end as quote,
  case when c.status = 'visible' then c.source_url end as source_url,
  case when c.status = 'visible' then c.edit_history else '[]'::jsonb end as edit_history,
  c.hidden_reason,
  case when c.identity_mode = 'profile' then c.author_id end as profile_id,
  case when c.identity_mode = 'pseudonym' then c.pseudonym_id end as pseudonym_id,
  case when c.identity_mode = 'anonymous' then public.comment_anon_tag(c.id) end as anon_tag,
  -- OP solo si la publicación también es anónima (si no, revelaría al autor).
  (c.identity_mode = 'anonymous' and p.identity_mode = 'anonymous' and p.author_id = c.author_id) as is_op,
  (c.author_id = auth.uid()) as is_mine
from public.comments c
join public.posts p on p.id = c.post_id
where public.can_see_post(c.post_id);

create or replace view public.public_pseudonyms as
select id, handle, display_name, bio, created_at from public.anonymous_identities where kind = 'pseudonym';

create or replace view public.reaction_counts as
select coalesce(post_id, comment_id) as target_id, type, count(*)::int as n
from public.reactions group by 1, 2;

create or replace view public.poll_results as
select o.post_id, o.id as option_id, o.label, o.position, count(v.user_id)::int as votes
from public.poll_options o left join public.poll_votes v on v.option_id = o.id and v.post_id = o.post_id
group by o.post_id, o.id, o.label, o.position;

create or replace view public.credibility as
select user_id, sum(delta)::int as score from public.reputation_events group by user_id;

create or replace view public.public_moderation_log as
select id, actor_role, action, target_type, target_id, reason, rule, created_at, reversed_at from public.moderation_actions;

-- ════════════════════════════════════════════════════════════════════
-- RPC de moderación
-- ════════════════════════════════════════════════════════════════════
create or replace function public.moderate(
  p_action text, p_target_id uuid, p_reason text, p_rule text default null,
  p_report_id uuid default null, p_context_text text default null, p_days int default 7
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_actor public.profiles;
  v_target_type text;
  v_affected uuid;
  v_id uuid := gen_random_uuid();
begin
  select * into v_actor from public.profiles where id = auth.uid() and status = 'active';
  if v_actor.id is null or v_actor.role not in ('moderator', 'admin') then
    raise exception 'Permiso denegado' using errcode = '42501';
  end if;
  if char_length(coalesce(p_reason, '')) < 10 then
    raise exception 'El motivo público es obligatorio (mín. 10 caracteres)' using errcode = '23514';
  end if;

  if p_action in ('add_context', 'mark_sensitive', 'hide_post', 'restore_post', 'lock_post', 'unlock_post') then
    v_target_type := 'post';
    select author_id into v_affected from public.posts where id = p_target_id;
  elsif p_action in ('hide_comment', 'restore_comment') then
    v_target_type := 'comment';
    select author_id into v_affected from public.comments where id = p_target_id;
  elsif p_action in ('suspend_user', 'unsuspend_user') then
    v_target_type := 'user';
    v_affected := p_target_id;
    if (select role from public.profiles where id = p_target_id) = 'admin' and v_actor.role <> 'admin' then
      raise exception 'No puedes sancionar a un administrador' using errcode = '42501';
    end if;
  elsif p_action = 'dismiss_report' then
    v_target_type := 'report';
  else
    raise exception 'Acción no válida' using errcode = '22023';
  end if;
  if v_target_type <> 'report' and v_affected is null then
    raise exception 'Objetivo no encontrado' using errcode = 'P0002';
  end if;
  if v_affected = v_actor.id then
    raise exception 'Conflicto de interés: no puedes moderar tu propio contenido' using errcode = '42501';
  end if;

  case p_action
    when 'add_context' then update public.posts set context_note = coalesce(p_context_text, p_reason), context_action_id = v_id where id = p_target_id;
    when 'mark_sensitive' then update public.posts set sensitive = left(coalesce(p_context_text, p_reason), 200) where id = p_target_id;
    when 'hide_post' then update public.posts set status = 'hidden', hidden_reason = p_reason where id = p_target_id;
    when 'restore_post' then update public.posts set status = 'published', hidden_reason = null where id = p_target_id;
    when 'lock_post' then update public.posts set locked = true where id = p_target_id;
    when 'unlock_post' then update public.posts set locked = false where id = p_target_id;
    when 'hide_comment' then update public.comments set status = 'hidden', hidden_reason = p_reason where id = p_target_id;
    when 'restore_comment' then update public.comments set status = 'visible', hidden_reason = null where id = p_target_id;
    when 'suspend_user' then update public.profiles set status = 'suspended', suspended_until = now() + make_interval(days => least(greatest(p_days, 1), 365)) where id = p_target_id;
    when 'unsuspend_user' then update public.profiles set status = 'active', suspended_until = null where id = p_target_id;
    else null;
  end case;

  insert into public.moderation_actions (id, actor_id, actor_role, action, target_type, target_id, affected_user_id, reason, rule, report_id)
  values (v_id, v_actor.id, v_actor.role, p_action, v_target_type, coalesce(p_target_id, p_report_id), v_affected, p_reason, p_rule, p_report_id);

  if p_action in ('hide_post', 'hide_comment', 'suspend_user') then
    perform public.add_reputation(v_affected, -10, 'sanction_upheld', v_id);
  end if;
  update public.reports set status = case when p_action = 'dismiss_report' then 'dismissed'::public.report_status else 'resolved'::public.report_status end,
         resolution = p_reason, resolved_by = v_actor.id, resolved_at = now()
   where status = 'open' and (id = p_report_id or (p_action <> 'dismiss_report' and target_id = p_target_id));
  if v_affected is not null and p_action not in ('restore_post', 'restore_comment', 'unlock_post', 'unsuspend_user') then
    perform public.notify(v_affected, 'moderation', 'Decisión de moderación sobre tu contenido: ' || left(p_reason, 160) || '. Puedes apelar.', '/settings?tab=sanctions');
  end if;
  insert into public.audit_log (actor_id, action, details) values (v_actor.id, 'moderation:' || p_action, v_target_type || ':' || coalesce(p_target_id, p_report_id) || ' — ' || p_reason);
  return v_id;
end $$;

create or replace function public.resolve_appeal(p_appeal_id uuid, p_reverse boolean, p_response text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_appeal public.appeals;
  v_action public.moderation_actions;
begin
  if not public.is_moderator() then raise exception 'Permiso denegado' using errcode = '42501'; end if;
  select * into v_appeal from public.appeals where id = p_appeal_id and status = 'open' for update;
  if v_appeal.id is null then raise exception 'Apelación no encontrada' using errcode = 'P0002'; end if;
  select * into v_action from public.moderation_actions where id = v_appeal.action_id;
  if v_action.actor_id = auth.uid() then
    raise exception 'La apelación debe revisarla una persona distinta de quien decidió' using errcode = '42501';
  end if;
  if char_length(coalesce(p_response, '')) < 10 then raise exception 'Respuesta obligatoria' using errcode = '23514'; end if;

  update public.appeals set status = case when p_reverse then 'reversed'::public.appeal_status else 'upheld'::public.appeal_status end,
         reviewer_id = auth.uid(), response = p_response, resolved_at = now() where id = p_appeal_id;
  if p_reverse then
    update public.moderation_actions set reversed_at = now() where id = v_action.id;
    case v_action.action
      when 'add_context' then update public.posts set context_note = null, context_action_id = null where id = v_action.target_id and context_action_id = v_action.id;
      when 'mark_sensitive' then update public.posts set sensitive = null where id = v_action.target_id;
      when 'hide_post' then update public.posts set status = 'published', hidden_reason = null where id = v_action.target_id;
      when 'lock_post' then update public.posts set locked = false where id = v_action.target_id;
      when 'hide_comment' then update public.comments set status = 'visible', hidden_reason = null where id = v_action.target_id;
      when 'suspend_user' then update public.profiles set status = 'active', suspended_until = null where id = v_action.target_id;
      else null;
    end case;
    delete from public.reputation_events where reason = 'sanction_upheld' and ref_id = v_action.id;
  end if;
  perform public.notify(v_appeal.user_id, 'appeal', 'Tu apelación ha sido ' || case when p_reverse then 'aceptada' else 'rechazada' end || '. ' || left(p_response, 140), '/settings?tab=sanctions');
  insert into public.audit_log (actor_id, action, details) values (auth.uid(), 'appeal:' || case when p_reverse then 'reversed' else 'upheld' end, p_appeal_id::text);
end $$;

create or replace function public.change_role(p_user uuid, p_role public.user_role, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare v_prev public.user_role;
begin
  if not public.is_admin() then raise exception 'Permiso denegado' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'No puedes cambiar tu propio rol' using errcode = '42501'; end if;
  select role into v_prev from public.profiles where id = p_user;
  update public.profiles set role = p_role where id = p_user;
  insert into public.moderation_actions (actor_id, actor_role, action, target_type, target_id, reason)
  values (auth.uid(), 'admin', 'change_role', 'user', p_user, v_prev || ' → ' || p_role || '. ' || coalesce(p_reason, 'Cambio de rol'));
  insert into public.audit_log (actor_id, action, details) values (auth.uid(), 'role:change', p_user || ': ' || v_prev || ' → ' || p_role);
end $$;

revoke all on function public.moderate(text, uuid, text, text, uuid, text, int) from public, anon;
revoke all on function public.resolve_appeal(uuid, boolean, text) from public, anon;
revoke all on function public.change_role(uuid, public.user_role, text) from public, anon;
grant execute on function public.moderate(text, uuid, text, text, uuid, text, int) to authenticated;
grant execute on function public.resolve_appeal(uuid, boolean, text) to authenticated;
grant execute on function public.change_role(uuid, public.user_role, text) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- Row Level Security
-- ════════════════════════════════════════════════════════════════════
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'anonymous_identities', 'communities', 'community_members', 'world_events', 'world_event_updates',
    'posts', 'articles', 'article_versions', 'corrections', 'counterpoints', 'investigations', 'investigation_updates',
    'tags', 'post_tags', 'comments', 'reactions', 'sources', 'claims', 'evidence', 'bookmarks', 'follows',
    'notifications', 'conversations', 'conversation_participants', 'messages', 'polls', 'poll_options', 'poll_votes',
    'reports', 'moderation_actions', 'appeals', 'reputation_events', 'audit_log', 'user_settings',
    'recommendation_preferences', 'announcements', 'site_config']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Permisos base: lo que no se concede explícitamente queda denegado.
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;

-- Lectura pública por vistas (las tablas con autoría privada no se leen directamente).
grant select on public.public_posts, public.public_comments, public.public_pseudonyms, public.reaction_counts,
  public.poll_results, public.credibility, public.public_moderation_log to anon, authenticated;

-- profiles
grant select (id, handle, display_name, bio, avatar_url, interests, role, status, is_demo, created_at) on public.profiles to anon, authenticated;
grant update (display_name, bio, avatar_url, interests) on public.profiles to authenticated;
create policy profiles_read on public.profiles for select using (status <> 'deleted');
create policy profiles_update_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- anonymous_identities (seudónimos): el propietario gestiona los suyos; el público usa public_pseudonyms
grant select, insert, delete on public.anonymous_identities to authenticated;
create policy pseudonyms_own on public.anonymous_identities for select to authenticated using (owner_id = auth.uid());
create policy pseudonyms_insert on public.anonymous_identities for insert to authenticated
  with check (owner_id = auth.uid() and kind = 'pseudonym' and public.is_active_user());
create policy pseudonyms_delete on public.anonymous_identities for delete to authenticated
  using (owner_id = auth.uid() and not exists (select 1 from public.posts where pseudonym_id = anonymous_identities.id));

-- communities
grant select on public.communities to anon, authenticated;
grant insert (slug, name, description_es, description_en, created_by) on public.communities to authenticated;
grant update (rules, description_es, description_en) on public.communities to authenticated;
create policy communities_read on public.communities for select using (status = 'active' or created_by = auth.uid() or public.is_moderator());
create policy communities_propose on public.communities for insert to authenticated with check (created_by = auth.uid() and status = 'pending' and public.is_active_user());
create policy communities_moderate on public.communities for update to authenticated using (public.is_moderator()) with check (public.is_moderator());

grant select on public.community_members to anon, authenticated;
grant insert, delete on public.community_members to authenticated;
create policy members_read on public.community_members for select using (true);
create policy members_join on public.community_members for insert to authenticated with check (user_id = auth.uid() and role = 'member' and public.is_active_user());
create policy members_leave on public.community_members for delete to authenticated using (user_id = auth.uid() and role = 'member');

-- world now, avisos, configuración: lectura pública, escritura editorial
grant select on public.world_events, public.world_event_updates, public.announcements, public.site_config to anon, authenticated;
grant insert, update, delete on public.world_events, public.world_event_updates to authenticated;
grant update on public.site_config to authenticated;
grant insert, update on public.announcements to authenticated;
create policy events_read on public.world_events for select using (true);
create policy events_write on public.world_events for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy event_updates_read on public.world_event_updates for select using (true);
create policy event_updates_write on public.world_event_updates for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy announcements_read on public.announcements for select using (true);
create policy announcements_write on public.announcements for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy site_read on public.site_config for select using (true);
create policy site_write on public.site_config for update to authenticated using (public.is_editor()) with check (public.is_editor());

-- posts: escritura por el autor; lectura SOLO por public_posts
grant insert (id, slug, kind, author_id, identity_mode, pseudonym_id, community_id, title, body, excerpt, nature, lang, status, publish_at, sensitive, event_id, debate_claim) on public.posts to authenticated;
grant update (title, body, excerpt, nature, lang, status, publish_at, identity_mode, pseudonym_id, community_id, sensitive, event_id, debate_claim) on public.posts to authenticated;
grant delete on public.posts to authenticated;
-- Lectura directa SOLO de las filas propias y sin author_id (necesaria para UPDATE/DELETE … WHERE id = …).
grant select (id, slug, kind, identity_mode, pseudonym_id, community_id, title, body, excerpt, nature, lang, status, publish_at,
  locked, featured, sensitive, context_note, hidden_reason, event_id, debate_claim, is_demo, created_at, updated_at) on public.posts to authenticated;
create policy posts_select_own on public.posts for select to authenticated using (author_id = auth.uid());
create policy posts_insert on public.posts for insert to authenticated
  with check (author_id = auth.uid() and public.is_active_user()
              and exists (select 1 from public.communities c where c.id = community_id and c.status = 'active'));
create policy posts_update_own on public.posts for update to authenticated
  using (author_id = auth.uid() and public.is_active_user()) with check (author_id = auth.uid());
create policy posts_delete_own on public.posts for delete to authenticated using (author_id = auth.uid());

-- Tablas satélite de publicaciones: lectura si la publicación es visible; escritura del autor.
do $$
declare t text;
begin
  foreach t in array array['articles', 'counterpoints', 'investigations', 'polls', 'post_tags', 'article_versions', 'corrections', 'investigation_updates']
  loop
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('create policy %I on public.%I for select using (public.can_see_post(post_id))', t || '_read', t);
  end loop;
  foreach t in array array['articles', 'counterpoints', 'investigations', 'polls', 'post_tags']
  loop
    execute format('grant insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_post_author(post_id)) with check (public.is_post_author(post_id) and public.is_active_user())', t || '_write', t);
  end loop;
end $$;
grant insert on public.corrections, public.investigation_updates to authenticated;
create policy corrections_insert on public.corrections for insert to authenticated with check (author_id = auth.uid() and public.is_post_author(post_id));
create policy investigation_updates_insert on public.investigation_updates for insert to authenticated with check (author_id = auth.uid() and public.is_post_author(post_id));
-- article_versions solo se escriben por disparador (sin permiso de inserción directa).

grant select on public.poll_options to anon, authenticated;
grant insert, update, delete on public.poll_options to authenticated;
create policy poll_options_read on public.poll_options for select using (public.can_see_post(post_id));
create policy poll_options_write on public.poll_options for all to authenticated using (public.is_post_author(post_id)) with check (public.is_post_author(post_id));

grant select (post_id, option_id, created_at), insert on public.poll_votes to authenticated;
grant select (user_id) on public.poll_votes to authenticated;
create policy poll_votes_own on public.poll_votes for select to authenticated using (user_id = auth.uid());
create policy poll_votes_insert on public.poll_votes for insert to authenticated
  with check (user_id = auth.uid() and public.is_active_user() and public.can_see_post(post_id)
              and exists (select 1 from public.polls p where p.post_id = poll_votes.post_id and (p.closes_at is null or p.closes_at > now())));

grant select on public.tags to anon, authenticated;
grant insert (name) on public.tags to authenticated;
create policy tags_read on public.tags for select using (true);
create policy tags_insert on public.tags for insert to authenticated with check (public.is_active_user());

-- comments: escritura por el autor; lectura SOLO por public_comments
grant insert (id, post_id, parent_id, author_id, identity_mode, pseudonym_id, body, kind, stance, quote, source_url) on public.comments to authenticated;
grant update (body, status, kind, stance) on public.comments to authenticated;
grant select (id, post_id, parent_id, identity_mode, pseudonym_id, body, kind, stance, quote, source_url, edit_history, status,
  hidden_reason, is_demo, created_at, updated_at) on public.comments to authenticated;
create policy comments_select_own on public.comments for select to authenticated using (author_id = auth.uid());
create policy comments_insert on public.comments for insert to authenticated
  with check (author_id = auth.uid() and public.is_active_user() and public.can_see_post(post_id)
              and not exists (select 1 from public.posts p where p.id = post_id and p.locked));
create policy comments_update_own on public.comments for update to authenticated
  using (author_id = auth.uid() and public.is_active_user()) with check (author_id = auth.uid());

-- reactions: cada uno ve y gestiona las suyas; los recuentos son públicos (reaction_counts)
grant select, insert, delete on public.reactions to authenticated;
create policy reactions_own on public.reactions for select to authenticated using (user_id = auth.uid());
create policy reactions_insert on public.reactions for insert to authenticated
  with check (user_id = auth.uid() and public.is_active_user()
              and (post_id is null or public.can_see_post(post_id))
              and (comment_id is null or exists (select 1 from public.comments c where c.id = comment_id and c.status = 'visible')));
create policy reactions_delete on public.reactions for delete to authenticated using (user_id = auth.uid());

-- sources / claims / evidence
grant select on public.sources, public.claims, public.evidence to anon, authenticated;
grant insert (post_id, added_by, url, title, author, date_label, type, relevance, claim_text, stance) on public.sources to authenticated;
grant delete on public.sources to authenticated;
grant insert (post_id, raised_by, quote, question) on public.claims to authenticated;
grant update (status) on public.claims to authenticated;
grant insert (claim_id, source_id, stance, note, added_by) on public.evidence to authenticated;
create policy sources_read on public.sources for select using (public.can_see_post(post_id));
create policy sources_insert on public.sources for insert to authenticated with check (added_by = auth.uid() and public.is_active_user() and public.can_see_post(post_id));
create policy sources_delete_own on public.sources for delete to authenticated using (added_by = auth.uid());
create policy claims_read on public.claims for select using (public.can_see_post(post_id));
create policy claims_insert on public.claims for insert to authenticated with check (raised_by = auth.uid() and public.is_active_user() and public.can_see_post(post_id));
create policy claims_resolve on public.claims for update to authenticated using (public.is_post_author(post_id)) with check (public.is_post_author(post_id));
create policy evidence_read on public.evidence for select using (true);
create policy evidence_insert on public.evidence for insert to authenticated with check (added_by = auth.uid() and public.is_active_user());

-- bookmarks / follows
grant select, insert, delete on public.bookmarks to authenticated;
create policy bookmarks_own on public.bookmarks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select on public.follows to anon, authenticated;
grant insert, delete on public.follows to authenticated;
create policy follows_read on public.follows for select using (true);
create policy follows_insert on public.follows for insert to authenticated with check (follower_id = auth.uid() and public.is_active_user());
create policy follows_delete on public.follows for delete to authenticated using (follower_id = auth.uid());

-- notifications: solo el destinatario; se crean por disparadores/RPC
grant select, update (read), delete on public.notifications to authenticated;
create policy notifications_own on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_mark on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated using (user_id = auth.uid());

-- mensajería: solo participantes
grant select, insert on public.conversations to authenticated;
grant select, insert, update (last_read_at) on public.conversation_participants to authenticated;
grant select, insert on public.messages to authenticated;
create policy conversations_read on public.conversations for select to authenticated using (public.is_participant(id));
create policy conversations_create on public.conversations for insert to authenticated with check (public.is_active_user());
create policy participants_read on public.conversation_participants for select to authenticated using (public.is_participant(conversation_id));
-- El recuento se hace con una función de servidor: una subconsulta normal se
-- evaluaría con la RLS de quien inserta (que no ve a los participantes) y daría 0.
-- Solo el creador se añade a sí mismo (conversación vacía); después, solo un
-- participante puede añadir a la otra persona. Máximo 2 participantes.
create policy participants_add on public.conversation_participants for insert to authenticated
  with check (public.is_active_user() and public.participant_count(conversation_id) < 2
              and ((user_id = auth.uid() and public.participant_count(conversation_id) = 0)
                   or (user_id <> auth.uid() and public.is_participant(conversation_id))));
create policy participants_read_mark on public.conversation_participants for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy messages_read on public.messages for select to authenticated using (public.is_participant(conversation_id));
create policy messages_send on public.messages for insert to authenticated with check (sender_id = auth.uid() and public.is_active_user() and public.is_participant(conversation_id));

-- reports / appeals / moderación
grant select, insert (target_type, target_id, reporter_id, reason, details) on public.reports to authenticated;
create policy reports_insert on public.reports for insert to authenticated with check (reporter_id = auth.uid() and public.is_active_user());
create policy reports_read on public.reports for select to authenticated using (reporter_id = auth.uid() or public.is_moderator());

grant select on public.moderation_actions to authenticated;
create policy moderation_read on public.moderation_actions for select to authenticated using (affected_user_id = auth.uid() or public.is_moderator());

grant select, insert (action_id, user_id, text) on public.appeals to authenticated;
create policy appeals_insert on public.appeals for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.moderation_actions m where m.id = action_id and m.affected_user_id = auth.uid() and m.reversed_at is null));
create policy appeals_read on public.appeals for select to authenticated using (user_id = auth.uid() or public.is_moderator());

grant select on public.reputation_events to anon, authenticated;
create policy reputation_read on public.reputation_events for select using (true);

grant select on public.audit_log to authenticated;
create policy audit_read on public.audit_log for select to authenticated using (public.is_moderator());

-- preferencias: solo el propio usuario
grant select, update on public.user_settings, public.recommendation_preferences to authenticated;
create policy settings_own on public.user_settings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy recpref_own on public.recommendation_preferences for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Funciones públicas mínimas
grant execute on function public.is_moderator(), public.is_editor(), public.is_admin(), public.is_active_user(), public.can_see_post(uuid),
  public.post_anon_tag(uuid), public.comment_anon_tag(uuid) to anon, authenticated;
