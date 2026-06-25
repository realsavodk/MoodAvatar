-- Run this once in your Supabase project:
-- Dashboard -> SQL Editor -> New query -> paste -> Run
--
-- If you ran the old schema already, this drops and recreates the table.
-- That's fine — the old single-row data isn't compatible with the new layout.

drop table if exists moods;

create table moods (
  pair_code  text        not null,
  user_id    text        not null,
  mood       text        not null default 'calm',
  updated_at timestamptz not null default now(),
  primary key (pair_code, user_id)
);

alter table moods enable row level security;

create policy "mood read/write for anon"
  on moods for all
  to anon
  using (true)
  with check (true);
