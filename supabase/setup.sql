-- NTAV · comentarios públicos con moderación
-- Pegar completo en Supabase → SQL Editor → Run.

create table if not exists public.comments (
  id          uuid primary key default gen_random_uuid(),
  game        text        not null check (game in ('one-more-star', 'volly')),
  author      text        not null check (char_length(btrim(author)) between 1 and 40),
  body        text        not null check (char_length(btrim(body)) between 3 and 500),
  rating      smallint    check (rating between 1 and 5),
  approved    boolean     not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists comments_game_approved_idx
  on public.comments (game, approved, created_at desc);

alter table public.comments enable row level security;

-- Cualquiera puede leer SOLO los comentarios aprobados.
drop policy if exists "leer aprobados" on public.comments;
create policy "leer aprobados" on public.comments
  for select to anon, authenticated
  using (approved = true);

-- Cualquiera puede enviar un comentario, siempre como pendiente.
drop policy if exists "enviar pendientes" on public.comments;
create policy "enviar pendientes" on public.comments
  for insert to anon, authenticated
  with check (approved = false);

-- Permisos por columna: el público no puede tocar "approved" ni editar/borrar.
revoke all on public.comments from anon, authenticated;
grant select (id, game, author, body, rating, created_at) on public.comments to anon, authenticated;
grant insert (game, author, body, rating) on public.comments to anon, authenticated;

-- Freno anti-spam: máximo 10 comentarios nuevos por minuto en total.
create or replace function public.limit_comment_flood()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.comments
      where created_at > now() - interval '1 minute') >= 10 then
    raise exception 'Demasiados comentarios, intenta de nuevo en un minuto';
  end if;
  return new;
end;
$$;

drop trigger if exists comments_flood_guard on public.comments;
create trigger comments_flood_guard
  before insert on public.comments
  for each row execute function public.limit_comment_flood();

-- Para aprobar: Table Editor → comments → marcar "approved" en la fila.
