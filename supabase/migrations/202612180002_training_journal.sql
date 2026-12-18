-- Etapa 6: Diário de treino e planos por matchup no PostgreSQL (Supabase)
-- Preserva todas as tabelas e dados existentes das etapas anteriores.

create table if not exists public.matchup_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  deck_id uuid not null,
  opponent_archetype_id uuid not null references public.archetypes(id) on delete restrict,
  target_games integer not null default 10 check (target_games between 1 and 200),
  gameplan_first text,
  gameplan_second text,
  key_cards text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint matchup_plans_deck_owner_fk
    foreign key (deck_id, user_id)
    references public.decks (id, user_id)
    on delete cascade,
  constraint matchup_plans_unique_pair unique (user_id, deck_id, opponent_archetype_id)
);

create index if not exists matchup_plans_user_deck_idx
  on public.matchup_plans (user_id, deck_id, updated_at desc);

drop trigger if exists trg_matchup_plans_updated_at on public.matchup_plans;
create trigger trg_matchup_plans_updated_at
  before update on public.matchup_plans
  for each row
  execute function public.set_updated_at();

drop trigger if exists trg_matchup_plans_validate_archetype on public.matchup_plans;
create trigger trg_matchup_plans_validate_archetype
  before insert or update of opponent_archetype_id, user_id
  on public.matchup_plans
  for each row
  execute function public.validate_match_archetype_access();

alter table public.matchup_plans enable row level security;

drop policy if exists matchup_plans_owner_policy on public.matchup_plans;
create policy matchup_plans_owner_policy
  on public.matchup_plans
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
