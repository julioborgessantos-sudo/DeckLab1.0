# Deck Lab

Aplicação web para jogadores de **Pokémon TCG** registrarem partidas, versionarem suas listas de deck, acompanharem taxas de vitória/derrota/empate e identificarem quais matchups precisam de mais treino.

Interface em português do Brasil, priorizada para uso rápido pelo celular e adaptada para análise completa no computador.

---

## Stack utilizada

- **Frontend**: React 19, TypeScript, Vite e Tailwind CSS v4
- **Autenticação e Banco de Dados**: Supabase Auth + PostgreSQL com Row Level Security (RLS)
- **Testes automatizados**: `node:test` via `tsx`

---

## Pré-requisitos

- **Node.js 20+** e `npm` (ou `bun`)
- Uma conta gratuita no [Supabase](https://supabase.com)

---

## 1. Instalação local

```bash
npm install
```

---

## 2. Configuração do Supabase e migrações

1. Crie um projeto no painel do Supabase.
2. Acesse **SQL Editor → New query**, cole e execute em ordem o conteúdo de:
   - `supabase/migrations/202612180001_initial_schema.sql`
   - `supabase/migrations/202612180002_training_journal.sql`
3. Acesse **Authentication → Providers → Email** e garanta que o login por e-mail esteja habilitado.
   - *(Opcional para testes locais)*: se quiser cadastrar contas de teste sem confirmar e-mail, desative temporariamente **Confirm email**.
4. Acesse **Project Settings → Data API** (ou **API**) e copie:
   - **Project URL** (formato `https://SEU-ID.supabase.co`, sem `/dashboard` ou `/auth/v1`)
   - **Publishable / anon key** (nunca use a chave `service_role` no frontend)

---

## 3. Variáveis de ambiente

Crie um arquivo `.env.local` na raiz do projeto (baseado em `.env.example`):

```env
VITE_SUPABASE_URL=https://SEU-ID.supabase.co
VITE_SUPABASE_ANON_KEY=sua_chave_publica_anon
```

> **Importante**: nunca adicione `SUPABASE_SERVICE_ROLE_KEY` com prefixo `VITE_` nem envie chaves privadas ao repositório. O arquivo `.gitignore` já ignora arquivos `.env*`.

---

## 4. Execução local, testes e build

```bash
# Servidor de desenvolvimento (porta 3000)
npm run dev

# Verificação de tipos TypeScript
npm run lint

# Testes unitários dos cálculos de painel, filtros e matchups
npx tsx --test tests/stats.test.ts

# Build de produção (gera a pasta dist/)
npm run build
```

---

## 5. Publicação na Vercel

1. Suba o repositório para o GitHub, GitLab ou Bitbucket (verificando antes que nenhum `.env.local` foi incluído).
2. No painel da [Vercel](https://vercel.com), clique em **Add New → Project** e importe o repositório.
3. Confirme as configurações de build:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Em **Environment Variables**, cadastre exatamente:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Conclua o deploy e copie a URL publicada pela Vercel (ex.: `https://deck-lab.vercel.app`).
6. No painel do **Supabase**, acesse **Authentication → URL Configuration**:
   - Defina **Site URL** como `https://deck-lab.vercel.app`
   - Em **Redirect URLs**, adicione:
     - `https://deck-lab.vercel.app/**`
     - `https://*.vercel.app/**` (opcional, para URLs de preview)
     - `http://localhost:3000/**` (para manter o ambiente local funcionando)
7. Salve no Supabase e teste o fluxo completo na URL publicada (entrar na conta, cadastrar deck, registrar partida e consultar o painel).
