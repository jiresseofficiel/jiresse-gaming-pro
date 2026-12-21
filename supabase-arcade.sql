-- JIRESSE GAMING PRO — Étape 8 : Arcade
-- À coller dans Supabase > SQL Editor > New query, puis appuyer sur "Run".
-- Les points sont calculés et plafonnés côté serveur : le navigateur ne peut pas s'en attribuer lui-même.

-- 1) Table des parties (créée seulement si elle n'existe pas)
create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  game text not null,
  score int not null,
  max_score int not null,
  points_awarded int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.game_sessions add column if not exists game text;
alter table public.game_sessions add column if not exists score int;
alter table public.game_sessions add column if not exists max_score int;
alter table public.game_sessions add column if not exists points_awarded int not null default 0;
alter table public.game_sessions add column if not exists created_at timestamptz not null default now();

create index if not exists game_sessions_user_idx on public.game_sessions (user_id, created_at desc);

-- 2) RLS : un joueur lit ses parties, personne n'écrit directement
alter table public.game_sessions enable row level security;

drop policy if exists "game_sessions_select_own" on public.game_sessions;
create policy "game_sessions_select_own" on public.game_sessions
  for select to authenticated using (user_id = auth.uid());

-- 3) Fonction serveur : valide la partie, plafonne les points, met à jour le solde
create or replace function public.award_game_points(p_game text, p_score int, p_max int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_last timestamptz;
  v_today int;
  v_points int;
  v_awarded int;
  v_total int;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_game is null or p_game not in
     ('quiz_football','quiz_sport','memory','speed','puzzle','logic','teams','logos','players') then
    raise exception 'bad_game';
  end if;
  if p_max is null or p_max < 1 or p_max > 100 or p_score is null or p_score < 0 or p_score > p_max then
    raise exception 'bad_score';
  end if;

  -- Anti-spam : 20 secondes minimum entre deux parties du même jeu
  select max(created_at) into v_last from public.game_sessions where user_id = uid and game = p_game;
  if v_last is not null and v_last > now() - interval '20 seconds' then
    raise exception 'too_fast';
  end if;

  -- 20 points maximum par partie, 200 points par jour pour l'Arcade
  v_points := round(20.0 * p_score / p_max);
  select coalesce(sum(points_awarded), 0) into v_today
    from public.game_sessions
    where user_id = uid and created_at >= date_trunc('day', now());
  v_awarded := least(v_points, greatest(0, 200 - v_today));

  insert into public.game_sessions (user_id, game, score, max_score, points_awarded)
  values (uid, p_game, p_score, p_max, v_awarded);

  update public.profiles set points = coalesce(points, 0) + v_awarded
    where id = uid
    returning points into v_total;

  return jsonb_build_object('awarded', v_awarded, 'capped', v_awarded < v_points, 'points', v_total);
end;
$$;

revoke all on function public.award_game_points(text, int, int) from public, anon;
grant execute on function public.award_game_points(text, int, int) to authenticated;

-- 4) RECOMMANDÉ : empêcher un joueur de modifier son solde depuis le navigateur.
-- L'application ne modifie aujourd'hui que le pseudo (username) dans profiles.
-- Si tu ajoutes plus tard d'autres champs modifiables (avatar...), ajoute-les dans la liste du grant.
revoke update on public.profiles from authenticated;
grant update (username) on public.profiles to authenticated;
