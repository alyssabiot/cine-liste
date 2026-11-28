-- Usernames et ajout d'amis immédiat par username.

alter table public.profiles add column username text;

do $$
declare
  profile_record record;
  base_username text;
  candidate text;
  suffix integer;
begin
  for profile_record in
    select id, display_name
    from public.profiles
    order by created_at, id
  loop
    base_username := lower(regexp_replace(
      coalesce(nullif(btrim(profile_record.display_name), ''), 'cineaste'),
      '[^a-z0-9_]+',
      '_',
      'g'
    ));
    base_username := trim(both '_' from base_username);

    if length(base_username) < 3 then
      base_username := 'cineaste_' || substr(replace(profile_record.id::text, '-', ''), 1, 6);
    end if;
    base_username := left(base_username, 20);
    candidate := base_username;
    suffix := 1;

    while exists (
      select 1 from public.profiles where username = candidate
    ) loop
      suffix := suffix + 1;
      candidate := left(base_username, 20 - length(suffix::text) - 1) || '_' || suffix::text;
    end loop;

    update public.profiles set username = candidate where id = profile_record.id;
  end loop;
end;
$$;

alter table public.profiles alter column username set not null;
alter table public.profiles
  add constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,20}$');
create unique index profiles_username_lower_idx on public.profiles (lower(username));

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

  insert into public.profiles (id, display_name, username)
  values (
    new.id,
    split_part(coalesce(new.email, ''), '@', 1),
    candidate
  );
  return new;
end;
$$;

create function public.add_friend_by_username(requested_username text)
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

  return friend.display_name;
end;
$$;

revoke execute on function public.add_friend_by_code(text) from public, anon, authenticated;
revoke execute on function public.profile_name_by_code(text) from public, anon, authenticated;
revoke execute on function public.add_friend_by_username(text) from public, anon;
grant execute on function public.add_friend_by_username(text) to authenticated;
