-- Amis avec qui un film a été vu.

alter table public.user_movies add column watched_with uuid[] not null default '{}';
