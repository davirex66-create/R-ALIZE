-- Pruebas de seguridad de RƎALIZE. sobre las migraciones (psql -v ON_ERROR_STOP=1).
\set QUIET on
-- Usuarios: alice, bob, mod (moderadora), admin
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@x.invalid', '{"handle":"alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@x.invalid', '{"handle":"bob"}'),
  ('00000000-0000-0000-0000-00000000000c', 'c@x.invalid', '{"handle":"mod"}'),
  ('00000000-0000-0000-0000-00000000000d', 'd@x.invalid', '{"handle":"admin"}');
update public.profiles set role = 'moderator' where handle = 'mod';
update public.profiles set role = 'admin' where handle = 'admin';
select count(*) = 4 as profiles_created_by_trigger from public.profiles \gset
\if :profiles_created_by_trigger
  \echo '✓ el alta en auth.users crea perfil, ajustes y preferencias'
\else
  \echo '✗ perfiles no creados' \quit
\endif

-- ── alice publica de forma anónima ────────────────────────────────
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.posts (id, slug, kind, author_id, identity_mode, community_id, title, body, nature, status)
values ('10000000-0000-0000-0000-000000000001', 'post-anonimo', 'quick', auth.uid(), 'anonymous',
        (select id from public.communities where slug = 'random'), 'Post anónimo', '<p>hola</p>', 'opinion', 'published');
do $$ begin
  begin
    insert into public.posts (slug, kind, author_id, community_id, title, nature, status)
    values ('suplanta', 'quick', '00000000-0000-0000-0000-00000000000b', (select id from public.communities where slug = 'random'), 'x', 'opinion', 'published');
    raise exception 'FALLO: alice pudo publicar como bob';
  exception when insufficient_privilege then raise notice '✓ no se puede publicar en nombre de otra persona'; end;
  begin
    insert into public.posts (slug, kind, author_id, community_id, title, nature, status, locked)
    values ('cerrado', 'quick', auth.uid(), (select id from public.communities where slug = 'random'), 'x', 'opinion', 'published', true);
    raise exception 'FALLO: el autor fijó un campo de moderación';
  exception when insufficient_privilege then raise notice '✓ el autor no puede fijar campos de moderación'; end;
end $$;

-- ── lectura anónima: sin autoría ─────────────────────────────────
reset role; set role anon; set request.jwt.claim.sub = '';
do $$
declare r record;
begin
  select * into r from public.public_posts where slug = 'post-anonimo';
  assert r.id is not null, 'FALLO: post no visible';
  assert r.profile_id is null and r.anon_tag ~ '^[0-9A-F]{4}$', 'FALLO: la vista revela autoría';
  raise notice '✓ la vista pública muestra Anonymous #% sin author_id', r.anon_tag;
  begin
    perform author_id from public.posts limit 1;
    raise exception 'FALLO: author_id legible';
  exception when insufficient_privilege then raise notice '✓ author_id no es legible por el público'; end;
  begin
    perform 1 from public.notifications limit 1;
    raise exception 'FALLO: notificaciones legibles por anon';
  exception when insufficient_privilege then raise notice '✓ anon no lee notificaciones'; end;
end $$;

-- ── bob no puede modificar lo de alice ───────────────────────────
reset role; set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$
declare n int;
begin
  update public.posts set title = 'hackeado' where id = '10000000-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  assert n = 0, 'FALLO: bob modificó el post de alice';
  raise notice '✓ nadie edita publicaciones ajenas';
  insert into public.comments (id, post_id, author_id, body, kind) values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', auth.uid(), 'Primer texto', 'argument');
  update public.comments set body = 'Texto editado' where id = '20000000-0000-0000-0000-000000000001';
  assert (select jsonb_array_length(edit_history) from public.public_comments where id = '20000000-0000-0000-0000-000000000001') = 1, 'FALLO: sin historial';
  raise notice '✓ editar un comentario guarda el historial automáticamente';
  insert into public.reactions (post_id, user_id, type) values ('10000000-0000-0000-0000-000000000001', auth.uid(), 'well_argued');
  raise notice '✓ bob valora el post de alice';
end $$;

reset role; set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$
declare n int;
begin
  update public.comments set body = 'reescrito por alice' where id = '20000000-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  assert n = 0, 'FALLO: alice editó un comentario ajeno';
  raise notice '✓ nadie edita comentarios ajenos';
  begin
    insert into public.reactions (post_id, user_id, type) values ('10000000-0000-0000-0000-000000000001', auth.uid(), 'informative');
    raise exception 'FALLO: autovaloración';
  exception when insufficient_privilege then raise notice '✓ no se puede valorar el propio contenido'; end;
  begin
    update public.profiles set role = 'admin' where id = auth.uid();
    raise exception 'FALLO: autopromoción';
  exception when insufficient_privilege then raise notice '✓ nadie puede cambiarse el rol'; end;
  begin
    update public.posts set locked = true where id = '10000000-0000-0000-0000-000000000001';
    raise exception 'FALLO: campo de moderación editable';
  exception when insufficient_privilege then raise notice '✓ el autor no puede tocar campos de moderación'; end;
  update public.posts set title = 'Post anónimo (editado)' where id = '10000000-0000-0000-0000-000000000001';
  begin
    perform public.moderate('hide_post', '10000000-0000-0000-0000-000000000001', 'motivo suficientemente largo');
    raise exception 'FALLO: usuario normal modera';
  exception when insufficient_privilege then raise notice '✓ un usuario normal no puede moderar'; end;
  assert (select count(*) from public.notifications) = 1, 'FALLO: alice no recibió la notificación del comentario';
  raise notice '✓ el autor recibe notificación del comentario (generada en servidor)';
end $$;

reset role;
select count(*) = 1 as version_created from public.article_versions where post_id = '10000000-0000-0000-0000-000000000001' \gset
\if :version_created
  \echo '✓ editar una publicación crea una versión'
\else
  \echo '✗ FALLO: sin versión' \quit
\endif

-- ── moderación y apelación ───────────────────────────────────────
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$
declare v_id uuid;
begin
  begin
    perform public.moderate('hide_post', '10000000-0000-0000-0000-000000000001', 'corto');
    raise exception 'FALLO: moderación sin motivo';
  exception when check_violation then raise notice '✓ la moderación exige motivo público'; end;
  v_id := public.moderate('hide_post', '10000000-0000-0000-0000-000000000001', 'Prueba: ocultación por spam', 'Spam');
  assert (select status from public.public_posts where id = '10000000-0000-0000-0000-000000000001') = 'hidden', 'FALLO: no oculto';
  raise notice '✓ la moderadora oculta y queda registrado (%)', v_id;
  begin
    update public.posts set title = 'editado por moderación' where id = '10000000-0000-0000-0000-000000000001';
    if found then raise exception 'FALLO: la moderadora editó contenido ajeno'; end if;
    raise notice '✓ la moderación no puede editar el texto ajeno';
  end;
end $$;

reset role; set role anon; set request.jwt.claim.sub = '';
do $$ begin
  assert not exists (select 1 from public.public_posts where id = '10000000-0000-0000-0000-000000000001'), 'FALLO: oculto sigue público';
  raise notice '✓ la publicación oculta deja de ser pública';
  assert exists (select 1 from public.public_moderation_log where action = 'hide_post'), 'FALLO: sin registro público';
  raise notice '✓ la decisión aparece en el registro público';
end $$;

reset role; set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.appeals (action_id, user_id, text)
select id, auth.uid(), 'Apelación de prueba con texto suficiente.' from public.moderation_actions where action = 'hide_post';
do $$ begin
  assert (select status from public.public_posts where id = '10000000-0000-0000-0000-000000000001') = 'hidden', 'FALLO: el autor no ve su post oculto';
  raise notice '✓ el autor sigue viendo su publicación oculta y apela';
end $$;

reset role; set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$ begin
  begin
    perform public.resolve_appeal((select id from public.appeals limit 1), true, 'Me reviso a mí misma');
    raise exception 'FALLO: quien decidió resolvió su apelación';
  exception when insufficient_privilege then raise notice '✓ quien decidió no puede resolver la apelación'; end;
end $$;

reset role; set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select public.resolve_appeal((select id from public.appeals limit 1), true, 'Revisado por otra persona: se restaura.');
reset role; set role anon; set request.jwt.claim.sub = '';
do $$ begin
  assert exists (select 1 from public.public_posts where id = '10000000-0000-0000-0000-000000000001'), 'FALLO: no restaurado';
  raise notice '✓ la apelación revisada por otra persona revierte la decisión';
end $$;

-- ── mensajes privados ────────────────────────────────────────────
reset role; set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.conversations (id) values ('30000000-0000-0000-0000-000000000001');
insert into public.conversation_participants (conversation_id, user_id) values ('30000000-0000-0000-0000-000000000001', auth.uid());
insert into public.conversation_participants (conversation_id, user_id) values ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b');
insert into public.messages (conversation_id, sender_id, body) values ('30000000-0000-0000-0000-000000000001', auth.uid(), 'Mensaje privado');
reset role; set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
do $$ begin
  assert (select count(*) from public.messages) = 0, 'FALLO: un tercero lee mensajes';
  raise notice '✓ un tercero (incluso admin) no lee mensajes privados';
  begin
    insert into public.conversation_participants (conversation_id, user_id) values ('30000000-0000-0000-0000-000000000001', auth.uid());
    raise exception 'FALLO: se coló en la conversación';
  exception when insufficient_privilege then raise notice '✓ nadie puede unirse a una conversación ajena'; end;
end $$;
reset role; set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  assert (select count(*) from public.messages) = 1, 'FALLO: el destinatario no lee';
  raise notice '✓ el destinatario lee el mensaje';
end $$;
reset role;
\echo '\nTodas las pruebas de seguridad de la base de datos han pasado.'
set role anon;
do $$ begin
  begin
    perform app_private.anon_tag('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001');
    raise exception 'FALLO: anon_tag invocable públicamente';
  exception when insufficient_privilege then raise notice '✓ la función de derivación anónima no es invocable (evita desanonimizar)'; end;
end $$;
reset role;
