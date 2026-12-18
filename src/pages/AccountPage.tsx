import { Check, Copy, LogOut, ShieldCheck, Upload, UserCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '../components/ui/Button';
import { FormField, Input } from '../components/ui/FormField';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

interface AccountPageProps {
  onOpenImportModal?: () => void;
}

interface RlsCheckResult {
  status: 'success' | 'error';
  message: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function AccountPage({ onOpenImportModal }: AccountPageProps) {
  const { isConfigured, configError, loading, user, signIn, signUp, signOut } =
    useAuth();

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

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Conta e acesso
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Autenticação via Supabase Auth e validação de isolamento dos registros
          por usuário.
        </p>
      </div>

      {!isConfigured ? (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldCheck
              className="h-5 w-5 text-blue-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {configError
                  ? 'Erro na configuração do Supabase'
                  : 'Configuração do Supabase pendente neste ambiente'}
              </h2>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                {configError
                  ? configError
                  : 'As variáveis públicas de conexão ainda não foram definidas. O modo de demonstração continua funcionando normalmente enquanto você configura o projeto no Supabase.'}
              </p>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-2 text-xs text-slate-700">
            <p className="font-medium text-slate-900">
              Variáveis necessárias no arquivo <code className="font-mono">.env.local</code> (ou Secrets):
            </p>
            <pre className="rounded-lg bg-slate-900 text-slate-100 p-3 font-mono overflow-x-auto">
              {`VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co\nVITE_SUPABASE_ANON_KEY=sua_chave_publica_anon`}
            </pre>
            <p className="text-slate-500 leading-relaxed">
              Depois, execute a migração SQL{' '}
              <code className="font-mono">
                supabase/migrations/202612180001_initial_schema.sql
              </code>{' '}
              no SQL Editor do Supabase e reinicie o servidor de desenvolvimento.
            </p>
          </div>
        </section>
      ) : loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Verificando sessão atual...
        </div>
      ) : !user ? (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {authMode === 'login' ? 'Entrar na conta' : 'Criar nova conta'}
              </h2>
              <p className="text-xs text-slate-500">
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
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 leading-relaxed"
              >
                {authError}
              </div>
            )}

            {authNotice && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 leading-relaxed"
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
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <UserCheck
                className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs text-slate-500">Sessão autenticada</p>
                <p className="text-base font-semibold text-slate-900 truncate">
                  {user.email}
                </p>
                <p className="mt-0.5 text-xs font-mono text-slate-500 truncate">
                  ID: {user.id}
                </p>
              </div>
            </div>

            <Button variant="secondary" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sair da conta</span>
            </Button>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Validação de acesso e RLS (Etapa 2)
              </h2>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Confirme que esta conta grava e lê os próprios registros e que
                operações apontando para dados de outro usuário são bloqueadas.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-3">
              <h3 className="text-sm font-medium text-slate-900">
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
                      ? 'text-emerald-800'
                      : 'text-red-700'
                  }`}
                >
                  {ownCheckResult.message}
                </p>
              )}

              {testDeckId && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs text-slate-500">
                    ID do deck criado:
                  </span>
                  <code className="text-xs font-mono text-slate-900 bg-slate-100 px-2 py-1 rounded">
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

            <div className="border-t border-slate-200 pt-4 space-y-3">
              <h3 className="text-sm font-medium text-slate-900">
                2. Testar bloqueio entre contas diferentes
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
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
                      ? 'text-emerald-800'
                      : 'text-red-700'
                  }`}
                >
                  {crossCheckResult.message}
                </p>
              )}
            </div>
          </section>

          {onOpenImportModal && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Importar dados de protótipo anterior
                </h2>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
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
