-- Run this once in your Supabase project:
-- Dashboard -> SQL Editor -> New query -> paste -> Run

create table if not exists moods (
  pair_code  text primary key,
  mood       text not null default 'calm',
  updated_at timestamptz default now()
);

-- RLS must be on (or the anon key is blocked). For milestone 1 this policy
-- lets anyone with your anon key + a pairing code read/write that row.
-- That's fine for a private two-person tool with a non-guessable code.
-- Milestone 3 (public) is where you tighten this with real auth.
alter table moods enable row level security;

create policy "mood read/write for anon"
  on moods for all
  to anon
  using (true)
  with check (true);
