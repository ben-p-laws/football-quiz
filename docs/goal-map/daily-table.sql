-- Goal Map daily board (spec docs/superpowers/specs/2026-12-31-goal-map-design.md). Run once in Supabase.
-- One row per device per London date; guesses are saved before each answer is shown.
-- Guesses are answers, so the anon key gets no direct access: RLS is on with no policies, and the
-- site goes through the security-definer functions below. A row can only be read with its device id.
create table if not exists goal_map_daily_entries (
  date date not null,
  device_id text not null,
  player_name text,
  guesses jsonb not null default '[[],[],[],[],[]]',
  points int not null default 0,
  finished boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (date, device_id)
);
alter table goal_map_daily_entries enable row level security;
revoke all on goal_map_daily_entries from anon, authenticated;

create or replace function goal_map_get(p_date date, p_device text)
returns table (date date, device_id text, player_name text, guesses jsonb, points int, finished boolean)
language sql security definer set search_path = public as $$
  select e.date, e.device_id, e.player_name, e.guesses, e.points, e.finished
  from goal_map_daily_entries e where e.date = p_date and e.device_id = p_device;
$$;

create or replace function goal_map_put(p_date date, p_device text, p_guesses jsonb, p_points int, p_finished boolean)
returns void language sql security definer set search_path = public as $$
  insert into goal_map_daily_entries (date, device_id, guesses, points, finished)
  values (p_date, p_device, p_guesses, p_points, p_finished)
  on conflict (date, device_id) do update
    set guesses = excluded.guesses, points = excluded.points, finished = excluded.finished
    where not goal_map_daily_entries.finished;
$$;

create or replace function goal_map_name(p_date date, p_device text, p_name text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update goal_map_daily_entries set player_name = p_name
  where date = p_date and device_id = p_device and finished;
  return found;
end $$;

create or replace function goal_map_board(p_date date)
returns table (player_name text, points int)
language sql security definer set search_path = public as $$
  select e.player_name, e.points from goal_map_daily_entries e
  where e.date = p_date and e.finished and e.player_name is not null
  order by e.points desc, e.created_at asc limit 100;
$$;

grant execute on function goal_map_get(date, text), goal_map_put(date, text, jsonb, int, boolean),
  goal_map_name(date, text, text), goal_map_board(date) to anon;
