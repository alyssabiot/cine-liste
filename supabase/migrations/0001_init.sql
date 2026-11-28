-- Ciné-liste — schéma initial
-- À exécuter dans Supabase > SQL Editor (ou via `supabase db push`).

-- ---------------------------------------------------------------------------
-- Profils : une ligne par utilisateur, créée automatiquement à l'inscription
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  color text not null default '#7FB2E5',
  friend_code text not null unique
    default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, split_part(new.email, '@', 1));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Amitiés : une ligne par paire, toujours stockée avec user_a < user_b
-- Partager son code vaut accord : pas d'état "en attente".
-- ---------------------------------------------------------------------------
create table public.friendships (
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a, user_b),
  check (user_a < user_b)
);

create function public.are_friends(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships
    where user_a = least(a, b) and user_b = greatest(a, b)
  );
$$;

-- Ajoute un ami à partir de son code. Renvoie le prénom de l'ami.
create function public.add_friend_by_code(code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  friend public.profiles%rowtype;
begin
  if me is null then
    raise exception 'not_authenticated';
  end if;

  select * into friend from public.profiles
  where friend_code = upper(trim(code));

  if not found then
    raise exception 'unknown_code';
  end if;
  if friend.id = me then
    raise exception 'own_code';
  end if;

  insert into public.friendships (user_a, user_b)
  values (least(me, friend.id), greatest(me, friend.id))
  on conflict do nothing;

  return friend.display_name;
end;
$$;

-- Prénom associé à un code (page d'invitation), sans exposer les profils.
create function public.profile_name_by_code(code text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select display_name from public.profiles where friend_code = upper(trim(code));
$$;

-- ---------------------------------------------------------------------------
-- Films : cache des données TMDB, partagé entre tous les utilisateurs
-- ---------------------------------------------------------------------------
create table public.movies (
  tmdb_id integer primary key,
  title text not null,
  original_title text,
  release_year integer,
  runtime integer,
  genres text[] not null default '{}',
  director text,
  overview text,
  poster_path text,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Liste de chaque utilisateur : à voir / vu, note et commentaire perso
-- ---------------------------------------------------------------------------
create table public.user_movies (
  user_id uuid not null references public.profiles (id) on delete cascade,
  tmdb_id integer not null references public.movies (tmdb_id) on delete cascade,
  status text not null default 'to_watch' check (status in ('to_watch', 'watched')),
  rating smallint check (rating between 1 and 5),
  note text,
  watched_at date,
  added_at timestamptz not null default now(),
  primary key (user_id, tmdb_id)
);

create index user_movies_tmdb_idx on public.user_movies (tmdb_id);

-- ---------------------------------------------------------------------------
-- Sécurité (RLS)
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.movies enable row level security;
alter table public.user_movies enable row level security;

-- Profils : soi-même et ses amis
create policy "profiles_select" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.are_friends((select auth.uid()), id));
create policy "profiles_update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Amitiés : lecture et suppression par les deux personnes concernées.
-- La création passe uniquement par add_friend_by_code().
create policy "friendships_select" on public.friendships for select to authenticated
  using ((select auth.uid()) in (user_a, user_b));
create policy "friendships_delete" on public.friendships for delete to authenticated
  using ((select auth.uid()) in (user_a, user_b));

-- Films : cache lisible et alimentable par tout utilisateur connecté
create policy "movies_select" on public.movies for select to authenticated using (true);
create policy "movies_insert" on public.movies for insert to authenticated with check (true);
create policy "movies_update" on public.movies for update to authenticated using (true);

-- Listes : je modifie la mienne, je lis la mienne et celles de mes amis
create policy "user_movies_select" on public.user_movies for select to authenticated
  using (user_id = (select auth.uid()) or public.are_friends((select auth.uid()), user_id));
create policy "user_movies_insert" on public.user_movies for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "user_movies_update" on public.user_movies for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "user_movies_delete" on public.user_movies for delete to authenticated
  using (user_id = (select auth.uid()));

revoke execute on function public.add_friend_by_code(text) from public, anon;
revoke execute on function public.profile_name_by_code(text) from public, anon;
grant execute on function public.add_friend_by_code(text) to authenticated;
grant execute on function public.profile_name_by_code(text) to authenticated;

-- Droits explicites pour l'API (au cas où les droits par défaut du projet sont restreints)
grant select, update on public.profiles to authenticated;
grant select, delete on public.friendships to authenticated;
grant select, insert, update on public.movies to authenticated;
grant select, insert, update, delete on public.user_movies to authenticated;
grant execute on function public.are_friends(uuid, uuid) to authenticated;
