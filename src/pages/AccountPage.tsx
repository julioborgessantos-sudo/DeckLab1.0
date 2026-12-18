import {
  Check,
  Copy,
  LogOut,
  Moon,
  Pencil,
  Plus,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';
import { Button } from '../components/ui/Button';
import { DeckSprites } from '../components/ui/DeckSprites';
import { FormField, Input } from '../components/ui/FormField';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { supabase } from '../lib/supabase';
import type { Archetype, MatchRecord, MatchupPlan } from '../types/tcg';

interface AccountPageProps {
  archetypes?: Archetype[];
  matches?: MatchRecord[];
  matchupPlans?: MatchupPlan[];
  onCreateArchetype?: (name: string) => Promise<Archetype>;
  onUpdateArchetype?: (archetypeId: string, name: string) => Promise<Archetype>;
  onDeleteArchetype?: (archetypeId: string) => Promise<void>;
  onOpenImportModal?: () => void;
}

interface RlsCheckResult {
  status: 'success' | 'error';
  message: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function AccountPage({
  archetypes = [],
  matches = [],
  matchupPlans = [],
  onCreateArchetype,
  onUpdateArchetype,
  onDeleteArchetype,
  onOpenImportModal,
}: AccountPageProps) {
  const { isConfigured, configError, loading, user, signIn, signUp, signOut } =
    useAuth();
  const { theme, setTheme } = useTheme();

  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');

  const [testDeckId, setTestDeckId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [foreignDeckId, setForeignDeckId] = useState('');
  const [ownCheckResult, setOwnCheckResult] = useState<RlsCheckResult | null>(
    null,
  );
  const [crossCheckResult, setCrossCheckResult] =
    useState<RlsCheckResult | null>(null);
  const [runningOwnTest, setRunningOwnTest] = useState(false);
  const [runningCrossTest, setRunningCrossTest] = useState(false);

  const [newArchetypeName, setNewArchetypeName] = useState('');
  const [savingNewArchetype, setSavingNewArchetype] = useState(false);
  const [editingArchetypeId, setEditingArchetypeId] = useState<string | null>(
    null,
  );
  const [editingArchetypeName, setEditingArchetypeName] = useState('');
  const [archetypeBusyId, setArchetypeBusyId] = useState<string | null>(null);
  const [archetypeError, setArchetypeError] = useState('');

  const customArchetypes = useMemo(
    () =>
      archetypes
        .filter((a) => a.isCustom && !a.isUnknown)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [archetypes],
  );

  const globalArchetypes = useMemo(
    () =>
      archetypes
        .filter((a) => !a.isCustom)
        .sort((a, b) => {
          if (a.isUnknown && !b.isUnknown) return -1;
          if (!a.isUnknown && b.isUnknown) return 1;
          return a.name.localeCompare(b.name, 'pt-BR');
        }),
    [archetypes],
  );

  const handleAuthSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    setAuthError('');
    setAuthNotice('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setAuthError('Informe um endereço de e-mail válido.');
      return;
    }

    if (password.length < 6) {
      setAuthError('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      if (authMode === 'login') {
        const res = await signIn(trimmedEmail, password);
        if (res.error) {
          setAuthError(res.error);
        }
      } else {
        const res = await signUp(trimmedEmail, password);
        if (res.error) {
          setAuthError(res.error);
        } else if (res.needsEmailConfirmation) {
          setAuthNotice(
            'Conta criada! Confira sua caixa de entrada (e spam) para confirmar o e-mail antes de entrar, ou desative "Confirm email" no painel do Supabase para testar imediatamente.',
          );
        } else {
          setAuthNotice('Conta criada e sessão iniciada.');
        }
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? `Falha inesperada: ${err.message}`
          : 'Não foi possível concluir a solicitação. Tente novamente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setOwnCheckResult(null);
    setCrossCheckResult(null);
    setTestDeckId(null);
    await signOut();
  };

  const handleOwnAccountRlsTest = async () => {
    if (!supabase || !user) return;
    setRunningOwnTest(true);
    setOwnCheckResult(null);

    try {
      const { data: unknownArch, error: archError } = await supabase
        .from('archetypes')
        .select('id, name')
        .eq('is_unknown', true)
        .limit(1)
        .single();

      if (archError || !unknownArch) {
        setOwnCheckResult({
          status: 'error',
          message:
            'Falha ao consultar arquétipos. Confirme se a migração SQL inicial foi executada no Supabase.',
        });
        return;
      }

      const { data: deck, error: deckError } = await supabase
        .from('decks')
        .insert({
          user_id: user.id,
          name: `Deck Teste RLS (${new Date().toLocaleTimeString('pt-BR')})`,
          archetype: 'Charizard ex',
        })
        .select('id')
        .single();

      if (deckError || !deck) {
        setOwnCheckResult({
          status: 'error',
          message: `Não foi possível gravar deck na conta atual: ${deckError?.message ?? 'erro desconhecido'}`,
        });
        return;
      }

      const { data: version, error: versionError } = await supabase
        .from('deck_versions')
        .insert({
          user_id: user.id,
          deck_id: deck.id,
          name: 'v1.0 Teste RLS',
        })
        .select('id')
        .single();

      if (versionError || !version) {
        setOwnCheckResult({
          status: 'error',
          message: `Deck criado, mas falhou ao gravar versão: ${versionError?.message ?? 'erro'}`,
        });
        return;
      }

      const { error: matchError } = await supabase.from('matches').insert({
        user_id: user.id,
        deck_id: deck.id,
        deck_version_id: version.id,
        opponent_archetype_id: unknownArch.id,
        played_at: new Date().toISOString().slice(0, 10),
        result: 'win',
        environment: 'live',
      });

      if (matchError) {
        setOwnCheckResult({
          status: 'error',
          message: `Falha ao gravar partida vinculada: ${matchError.message}`,
        });
        return;
      }

      setTestDeckId(deck.id);
      setOwnCheckResult({
        status: 'success',
        message:
          'Leitura de arquétipos e gravação de deck, versão e partida aprovadas para a sua conta. Guarde o ID abaixo para testar o bloqueio com uma segunda conta.',
      });
    } finally {
      setRunningOwnTest(false);
    }
  };

  const handleCrossAccountRlsTest = async () => {
    if (!supabase || !user) return;
    const targetId = foreignDeckId.trim();

    if (!UUID_REGEX.test(targetId)) {
      setCrossCheckResult({
        status: 'error',
        message: 'Informe um UUID válido de deck pertencente a outra conta.',
      });
      return;
    }

    setRunningCrossTest(true);
    setCrossCheckResult(null);

    try {
      const { data: readRows, error: readError } = await supabase
        .from('decks')
        .select('id, name')
        .eq('id', targetId);

      if (readError) {
        setCrossCheckResult({
          status: 'error',
          message: `Erro inesperado na consulta de leitura: ${readError.message}`,
        });
        return;
      }

      if (readRows && readRows.length > 0) {
        setCrossCheckResult({
          status: 'error',
          message:
            'Atenção: este deck pertence à conta atual ou a política RLS não bloqueou a leitura.',
        });
        return;
      }

      const { error: writeError } = await supabase
        .from('deck_versions')
        .insert({
          user_id: user.id,
          deck_id: targetId,
          name: 'Tentativa cruzada entre contas',
        });

      if (!writeError) {
        setCrossCheckResult({
          status: 'error',
          message:
            'Atenção: a tentativa de vínculo cruzado foi aceita. Revise as chaves estrangeiras compostas no banco.',
        });
        return;
      }

      setCrossCheckResult({
        status: 'success',
        message:
          'Isolamento confirmado: a leitura retornou 0 registros e a tentativa de gravar uma versão vinculada ao deck de outra conta foi bloqueada pelo banco.',
      });
    } finally {
      setRunningCrossTest(false);
    }
  };

  const handleCopyTestDeckId = async () => {
    if (!testDeckId) return;
    await navigator.clipboard.writeText(testDeckId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleAddArchetypeSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!onCreateArchetype || savingNewArchetype) return;
    const trimmed = newArchetypeName.trim();
    if (!trimmed) {
      setArchetypeError('Informe o nome do arquétipo para adicionar.');
      return;
    }

    const duplicate = archetypes.some(
      (a) => a.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicate) {
      setArchetypeError('Já existe um arquétipo com esse nome no catálogo.');
      return;
    }

    setSavingNewArchetype(true);
    setArchetypeError('');
    try {
      await onCreateArchetype(trimmed);
      setNewArchetypeName('');
    } catch (err) {
      setArchetypeError(
        err instanceof Error ? err.message : 'Erro ao criar arquétipo.',
      );
    } finally {
      setSavingNewArchetype(false);
    }
  };

  const handleSaveRenameArchetype = async (archetypeId: string) => {
    if (!onUpdateArchetype || archetypeBusyId) return;
    const trimmed = editingArchetypeName.trim();
    if (!trimmed) {
      setArchetypeError('O nome do arquétipo não pode ficar vazio.');
      return;
    }

    const duplicate = archetypes.some(
      (a) =>
        a.id !== archetypeId &&
        a.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicate) {
      setArchetypeError('Já existe outro arquétipo com esse nome.');
      return;
    }

    setArchetypeBusyId(archetypeId);
    setArchetypeError('');
    try {
      await onUpdateArchetype(archetypeId, trimmed);
      setEditingArchetypeId(null);
      setEditingArchetypeName('');
    } catch (err) {
      setArchetypeError(
        err instanceof Error ? err.message : 'Erro ao renomear arquétipo.',
      );
    } finally {
      setArchetypeBusyId(null);
    }
  };

  const handleRemoveArchetype = async (archetypeId: string) => {
    if (!onDeleteArchetype || archetypeBusyId) return;
    setArchetypeBusyId(archetypeId);
    setArchetypeError('');
    try {
      await onDeleteArchetype(archetypeId);
    } catch (err) {
      setArchetypeError(
        err instanceof Error ? err.message : 'Erro ao remover arquétipo.',
      );
    } finally {
      setArchetypeBusyId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Conta e acesso
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Preferências visuais, autenticação via Supabase Auth e catálogo de
          arquétipos.
        </p>
      </div>

      {/* Aparência do aplicativo */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          {theme === 'dark' ? (
            <Moon
              className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ) : (
            <Sun
              className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
          )}
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Aparência do tema
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Alterne entre o modo escuro (padrão para torneios e baixa luz) e
              o modo claro.
            </p>
          </div>
        </div>

        <SegmentedControl
          ariaLabel="Tema de cores"
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'dark', label: 'Escuro' },
            { value: 'light', label: 'Claro' },
          ]}
        />
      </section>

      {!isConfigured ? (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldCheck
              className="h-5 w-5 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {configError
                  ? 'Erro na configuração do Supabase'
                  : 'Configuração do Supabase pendente neste ambiente'}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {configError
                  ? configError
                  : 'As variáveis públicas de conexão ainda não foram definidas. Configure o projeto no Supabase para liberar o acesso e carregar os dados da sua conta.'}
              </p>
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2 text-xs text-slate-700 dark:text-slate-300">
            <p className="font-medium text-slate-900 dark:text-slate-100">
              Variáveis necessárias no arquivo <code className="font-mono">.env.local</code> (ou Secrets):
            </p>
            <pre className="rounded-lg bg-slate-900 dark:bg-slate-950 border border-slate-800 text-slate-100 p-3 font-mono overflow-x-auto">
              {`VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co\nVITE_SUPABASE_ANON_KEY=sua_chave_publica_anon`}
            </pre>
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
              Depois, execute a migração SQL{' '}
              <code className="font-mono">
                supabase/migrations/202612180001_initial_schema.sql
              </code>{' '}
              no SQL Editor do Supabase e reinicie o servidor de desenvolvimento.
            </p>
          </div>
        </section>
      ) : loading ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-600 dark:text-slate-400">
          Verificando sessão atual...
        </div>
      ) : !user ? (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {authMode === 'login' ? 'Entrar na conta' : 'Criar nova conta'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Use duas contas de teste para validar que cada jogador enxerga
                apenas seus próprios registros.
              </p>
            </div>

            <SegmentedControl
              ariaLabel="Modo de autenticação"
              value={authMode}
              onChange={(mode) => {
                setAuthMode(mode);
                setAuthError('');
                setAuthNotice('');
              }}
              options={[
                { value: 'login', label: 'Entrar' },
                { value: 'signup', label: 'Criar conta' },
              ]}
            />
          </div>

          <form onSubmit={handleAuthSubmit} noValidate className="space-y-4">
            <FormField id="auth-email" label="E-mail" required>
              <Input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="jogador@exemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FormField>

            <FormField
              id="auth-password"
              label="Senha"
              hint="Mínimo de 6 caracteres."
              required
            >
              <Input
                id="auth-password"
                type="password"
                autoComplete={
                  authMode === 'login' ? 'current-password' : 'new-password'
                }
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </FormField>

            {authError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-300 leading-relaxed"
              >
                {authError}
              </div>
            )}

            {authNotice && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/50 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-300 leading-relaxed"
              >
                {authNotice}
              </div>
            )}

            <div className="pt-1">
              <Button type="submit" fullWidth disabled={submitting}>
                {submitting
                  ? 'Processando...'
                  : authMode === 'login'
                    ? 'Entrar'
                    : 'Criar conta'}
              </Button>
            </div>
          </form>
        </section>
      ) : (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <UserCheck
                className="h-5 w-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sessão autenticada
                </p>
                <p className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {user.email}
                </p>
                <p className="mt-0.5 text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                  ID: {user.id}
                </p>
              </div>
            </div>

            <Button variant="secondary" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sair da conta</span>
            </Button>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Validação de acesso e RLS (Etapa 2)
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Confirme que esta conta grava e lê os próprios registros e que
                operações apontando para dados de outro usuário são bloqueadas.
              </p>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
              <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                1. Testar gravação e leitura na conta atual
              </h3>
              <Button
                variant="primary"
                onClick={handleOwnAccountRlsTest}
                disabled={runningOwnTest}
              >
                {runningOwnTest
                  ? 'Testando no Supabase...'
                  : 'Criar e ler registro de teste'}
              </Button>

              {ownCheckResult && (
                <p
                  role="status"
                  className={`text-xs leading-relaxed ${
                    ownCheckResult.status === 'success'
                      ? 'text-emerald-800 dark:text-emerald-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {ownCheckResult.message}
                </p>
              )}

              {testDeckId && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    ID do deck criado:
                  </span>
                  <code className="text-xs font-mono text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                    {testDeckId}
                  </code>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleCopyTestDeckId}
                  >
                    {copiedId ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copiar ID</span>
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
              <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                2. Testar bloqueio entre contas diferentes
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Entre com uma segunda conta e cole aqui o ID do deck criado na
                primeira conta para confirmar que leitura e vínculo são
                recusados.
              </p>

              <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                <div className="flex-1">
                  <FormField
                    id="foreign-deck-id"
                    label="ID do deck de outra conta"
                    required
                  >
                    <Input
                      id="foreign-deck-id"
                      placeholder="Ex.: 8f14e45f-ceea-467a-..."
                      value={foreignDeckId}
                      onChange={(e) => setForeignDeckId(e.target.value)}
                    />
                  </FormField>
                </div>
                <Button
                  variant="secondary"
                  onClick={handleCrossAccountRlsTest}
                  disabled={runningCrossTest || !foreignDeckId.trim()}
                >
                  {runningCrossTest ? 'Verificando...' : 'Testar bloqueio'}
                </Button>
              </div>

              {crossCheckResult && (
                <p
                  role="status"
                  className={`text-xs leading-relaxed ${
                    crossCheckResult.status === 'success'
                      ? 'text-emerald-800 dark:text-emerald-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {crossCheckResult.message}
                </p>
              )}
            </div>
          </section>

          {/* Instalação como aplicativo no celular (PWA) */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-3">
                <Smartphone
                  className="h-5 w-5 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Instalar no celular ou computador
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Adicione o Deck Lab à tela inicial para abrir em tela cheia
                    entre as rodadas do torneio.
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                <PWAInstallButton showFallbackInfo />
              </div>
            </div>
          </section>

          {/* Catálogo de arquétipos personalizados */}
          {onCreateArchetype && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Catálogo de arquétipos
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Adicione novos arquétipos do formato ou corrija nomes dos seus
                  arquétipos personalizados. Ao renomear, todas as partidas
                  anteriores são atualizadas automaticamente.
                </p>
              </div>

              <form
                onSubmit={handleAddArchetypeSubmit}
                noValidate
                className="flex flex-col sm:flex-row sm:items-end gap-2.5"
              >
                <div className="flex-1">
                  <FormField
                    id="account-new-archetype"
                    label="Novo arquétipo personalizado"
                  >
                    <Input
                      id="account-new-archetype"
                      placeholder="Ex.: Terapagos ex / Noctowl"
                      value={newArchetypeName}
                      onChange={(e) => {
                        setNewArchetypeName(e.target.value);
                        setArchetypeError('');
                      }}
                    />
                  </FormField>
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={savingNewArchetype}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {savingNewArchetype ? 'Adicionando...' : 'Adicionar'}
                  </span>
                </Button>
              </form>

              {archetypeError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-800 dark:text-red-300"
                >
                  {archetypeError}
                </div>
              )}

              {customArchetypes.length > 0 && (
                <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Seus arquétipos personalizados ({customArchetypes.length})
                  </h3>
                  <ul className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
                    {customArchetypes.map((arch) => {
                      const linkedMatches = matches.filter(
                        (m) => m.opponentArchetypeId === arch.id,
                      ).length;
                      const linkedPlans = matchupPlans.filter(
                        (p) => p.opponentArchetypeId === arch.id,
                      ).length;
                      const isLinked = linkedMatches > 0 || linkedPlans > 0;
                      const isEditingRow = editingArchetypeId === arch.id;
                      const isBusy = archetypeBusyId === arch.id;

                      return (
                        <li
                          key={arch.id}
                          className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                        >
                          {isEditingRow ? (
                            <div className="flex-1 flex items-center gap-2">
                              <Input
                                aria-label={`Novo nome para ${arch.name}`}
                                value={editingArchetypeName}
                                onChange={(e) =>
                                  setEditingArchetypeName(e.target.value)
                                }
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  void handleSaveRenameArchetype(arch.id)
                                }
                                disabled={isBusy}
                                aria-label="Salvar novo nome"
                                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg bg-blue-700 dark:bg-blue-600 text-white hover:bg-blue-800 dark:hover:bg-blue-500 cursor-pointer disabled:opacity-50"
                              >
                                <Check className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingArchetypeId(null);
                                  setEditingArchetypeName('');
                                  setArchetypeError('');
                                }}
                                aria-label="Cancelar edição"
                                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <X className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-2.5 min-w-0">
                                <DeckSprites
                                  name={arch.name}
                                  isUnknown={arch.isUnknown}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                    {arch.name}
                                  </p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                    {linkedMatches}{' '}
                                    {linkedMatches === 1 ? 'partida' : 'partidas'}
                                    {linkedPlans > 0
                                      ? ` · ${linkedPlans} ${linkedPlans === 1 ? 'plano' : 'planos'}`
                                      : ''}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingArchetypeId(arch.id);
                                    setEditingArchetypeName(arch.name);
                                    setArchetypeError('');
                                  }}
                                  aria-label={`Renomear ${arch.name}`}
                                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                                >
                                  <Pencil
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleRemoveArchetype(arch.id)
                                  }
                                  disabled={isLinked || isBusy}
                                  title={
                                    isLinked
                                      ? 'Edite ou exclua as partidas e planos vinculados antes de remover'
                                      : 'Excluir arquétipo'
                                  }
                                  aria-label={`Excluir ${arch.name}`}
                                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-400 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <Trash2
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>
                            </>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {globalArchetypes.length > 0 && (
                <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2.5">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Catálogo padrão do sistema ({globalArchetypes.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {globalArchetypes.map((arch) => (
                      <div
                        key={arch.id}
                        className="inline-flex items-center gap-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-300"
                      >
                        <DeckSprites
                          name={arch.name}
                          isUnknown={arch.isUnknown}
                          size="sm"
                        />
                        <span>{arch.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {onOpenImportModal && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Importar dados de protótipo anterior
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Se você registrou partidas no navegador em uma versão anterior,
                  revise e importe para sua conta autenticada.
                </p>
              </div>
              <Button variant="secondary" onClick={onOpenImportModal}>
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Revisar e importar</span>
              </Button>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
