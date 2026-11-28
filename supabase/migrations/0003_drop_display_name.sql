-- Le username remplace le prénom affiché.

-- Fonctions qui lisaient ou écrivaient display_name : réécrites sans.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_username text;
  candidate text;
  suffix integer := 1;
begin
  base_username := lower(regexp_replace(
    split_part(coalesce(new.email, ''), '@', 1),
    '[^a-z0-9_]+',
    '_',
    'g'
  ));
  base_username := trim(both '_' from base_username);
  if length(base_username) < 3 then
    base_username := 'cineaste';
  end if;
  base_username := left(base_username, 20);

  perform pg_advisory_xact_lock(hashtext(base_username));
  candidate := base_username;
  while exists (
    select 1 from public.profiles where username = candidate
  ) loop
    suffix := suffix + 1;
    candidate := left(base_username, 20 - length(suffix::text) - 1) || '_' || suffix::text;
  end loop;

  insert into public.profiles (id, username)
  values (new.id, candidate);
  return new;
end;
$$;

create or replace function public.add_friend_by_username(requested_username text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  normalized_username text := lower(trim(requested_username));
  friend public.profiles%rowtype;
begin
  if me is null then
    raise exception 'not_authenticated';
  end if;

  if left(normalized_username, 1) = '@' then
    normalized_username := substr(normalized_username, 2);
  end if;
  if normalized_username is null or normalized_username !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'invalid_username';
  end if;

  select * into friend
  from public.profiles
  where username = normalized_username;

  if not found then
    raise exception 'unknown_username';
  end if;
  if friend.id = me then
    raise exception 'own_username';
  end if;
  if public.are_friends(me, friend.id) then
    raise exception 'already_friends';
  end if;

  insert into public.friendships (user_a, user_b)
  values (least(me, friend.id), greatest(me, friend.id))
  on conflict do nothing;

  return friend.username;
end;
$$;

-- Ancien ajout par code (déjà désactivé en 0002), qui dépendait aussi de display_name.
drop function public.add_friend_by_code(text);
drop function public.profile_name_by_code(text);

alter table public.profiles drop column display_name;
