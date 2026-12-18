-- Etapa 8: Armazenamento do log completo das partidas do Pokémon TCG Live
-- Preserva todas as tabelas e partidas existentes.

alter table public.matches
  add column if not exists battle_log text;
