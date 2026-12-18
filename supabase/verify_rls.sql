-- Roteiro opcional para validar isolamento RLS entre duas contas no SQL Editor do Supabase.
-- Execute após rodar a migração 202612180001_initial_schema.sql e criar duas contas no Auth.

-- Substitua os UUIDs abaixo pelos IDs de dois usuários reais de auth.users:
-- select id, email from auth.users;

begin;

-- 1) Simula sessão autenticada como Conta A
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

-- Conta A vê seus decks (deve funcionar)
select id, name, user_id from public.decks;

-- 2) Simula sessão autenticada como Conta B
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);

-- Conta B tenta ler decks da Conta A (deve retornar 0 linhas da Conta A)
select id, name, user_id from public.decks;

rollback;
