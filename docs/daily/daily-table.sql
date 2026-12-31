-- Daily Run entries (plan 2026-12-31). Run once in Supabase.
-- One row per game, London date and device. The server deals one card at a time and saves each pick
-- before the next card goes out. Picks are answers, so the table is closed to the anon key: RLS is on
-- with no policies, and only the server (secret key) reads or writes it.
create table if not exists daily_game_entries (
  game text not null,
  date date not null,
  device_id text not null,
  player_name text,
  picks jsonb not null default '[]',
  score int,
  finished boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (game, date, device_id)
);
create index if not exists daily_game_entries_board_idx on daily_game_entries (game, date, finished, score);
alter table daily_game_entries enable row level security;
revoke all on daily_game_entries from anon, authenticated;
