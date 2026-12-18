-- Etapa 2: Estrutura inicial do Deck Lab no PostgreSQL (Supabase)
-- Inclui tabelas, chaves estrangeiras compostas, restrições, índices e políticas RLS.

create extension if not exists pgcrypto;

-- 1. Catálogo de arquétipos (globais quando user_id IS NULL, ou personalizados por usuário)
create table if not exists public.archetypes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  is_unknown boolean not null default false,
  created_at timestamptz not null default now()
);

-- Evita duplicidade de nomes (insensível a maiúsculas/minúsculas e espaços)
create unique index if not exists archetypes_global_name_uidx
  on public.archetypes (lower(trim(name)))
  where user_id is null;

create unique index if not exists archetypes_user_name_uidx
  on public.archetypes (user_id, lower(trim(name)))
  where user_id is not null;

-- 2. Decks do jogador
create table if not exists public.decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  archetype text not null check (char_length(trim(archetype)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint decks_id_user_id_key unique (id, user_id)
);

create index if not exists decks_user_created_at_idx
  on public.decks (user_id, created_at desc);

-- 3. Versões de cada deck (preserva histórico quando novas versões são criadas)
create table if not exists public.deck_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  deck_id uuid not null,
  name text not null check (char_length(trim(name)) between 1 and 120),
  card_list text,
  change_reason text,
  created_at timestamptz not null default now(),
  constraint deck_versions_deck_owner_fk
    foreign key (deck_id, user_id)
    references public.decks (id, user_id)
    on delete cascade,
  constraint deck_versions_id_deck_user_key unique (id, deck_id, user_id)
);

create index if not exists deck_versions_user_deck_created_idx
  on public.deck_versions (user_id, deck_id, created_at desc);

-- 4. Partidas registradas
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  deck_id uuid not null,
  deck_version_id uuid not null,
  opponent_archetype_id uuid not null references public.archetypes(id) on delete restrict,
  played_at date not null,
  result text not null check (result in ('win', 'loss', 'draw')),
  environment text not null check (environment in ('live', 'in_person')),
  turn_order text check (turn_order in ('first', 'second') or turn_order is null),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Garante no banco que a partida só aponte para deck e versão do mesmo usuário
  constraint matches_deck_version_owner_fk
    foreign key (deck_version_id, deck_id, user_id)
    references public.deck_versions (id, deck_id, user_id)
    on delete restrict
);

-- Índices alinhados aos filtros de deck, versão, período, ambiente, posição inicial e matchup
create index if not exists matches_user_played_at_idx
  on public.matches (user_id, played_at desc, created_at desc);

create index if not exists matches_user_deck_version_idx
  on public.matches (user_id, deck_id, deck_version_id);

create index if not exists matches_user_archetype_idx
  on public.matches (user_id, opponent_archetype_id);

create index if not exists matches_user_env_turn_idx
  on public.matches (user_id, environment, turn_order);

-- Atualização automática de updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_decks_updated_at on public.decks;
create trigger trg_decks_updated_at
  before update on public.decks
  for each row
  execute function public.set_updated_at();

drop trigger if exists trg_matches_updated_at on public.matches;
create trigger trg_matches_updated_at
  before update on public.matches
  for each row
  execute function public.set_updated_at();

-- Impede vincular partida a arquétipo privado criado por outro usuário
create or replace function public.validate_match_archetype_access()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1
    from public.archetypes a
    where a.id = new.opponent_archetype_id
      and (a.user_id is null or a.user_id = new.user_id)
  ) then
    raise exception 'Arquétipo adversário não acessível para este usuário.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_matches_validate_archetype on public.matches;
create trigger trg_matches_validate_archetype
  before insert or update of opponent_archetype_id, user_id
  on public.matches
  for each row
  execute function public.validate_match_archetype_access();

-- 5. Row Level Security (RLS)
alter table public.archetypes enable row level security;
alter table public.decks enable row level security;
alter table public.deck_versions enable row level security;
alter table public.matches enable row level security;

-- Políticas de archetypes: leitura para catálogo global ou próprio; escrita apenas para os próprios
drop policy if exists archetypes_select_policy on public.archetypes;
create policy archetypes_select_policy
  on public.archetypes
  for select
  to authenticated
  using (user_id is null or auth.uid() = user_id);

drop policy if exists archetypes_insert_policy on public.archetypes;
create policy archetypes_insert_policy
  on public.archetypes
  for insert
  to authenticated
  with check (auth.uid() = user_id and is_unknown = false);

drop policy if exists archetypes_update_policy on public.archetypes;
create policy archetypes_update_policy
  on public.archetypes
  for update
  to authenticated
  using (auth.uid() = user_id and is_unknown = false)
  with check (auth.uid() = user_id and is_unknown = false);

drop policy if exists archetypes_delete_policy on public.archetypes;
create policy archetypes_delete_policy
  on public.archetypes
  for delete
  to authenticated
  using (auth.uid() = user_id and is_unknown = false);

-- Políticas de decks: acesso restrito ao dono
drop policy if exists decks_owner_policy on public.decks;
create policy decks_owner_policy
  on public.decks
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Políticas de deck_versions: acesso restrito ao dono
drop policy if exists deck_versions_owner_policy on public.deck_versions;
create policy deck_versions_owner_policy
  on public.deck_versions
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Políticas de matches: acesso restrito ao dono
drop policy if exists matches_owner_policy on public.matches;
create policy matches_owner_policy
  on public.matches
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 6. Carga inicial de arquétipos globais (inclui Desconhecido)
insert into public.archetypes (user_id, name, is_unknown)
select null, item.name, item.is_unknown
from (
  values
    ('Desconhecido', true),
    ('Charizard ex', false),
    ('Gardevoir ex', false),
    ('Regidrago VSTAR', false),
    ('Raging Bolt ex', false),
    ('Lugia VSTAR', false),
    ('Dragapult ex', false)
) as item(name, is_unknown)
where not exists (
  select 1
  from public.archetypes a
  where a.user_id is null
    and lower(trim(a.name)) = lower(trim(item.name))
);
