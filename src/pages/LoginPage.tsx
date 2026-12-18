import { Eye, EyeOff, Moon, ShieldAlert, Sun } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';
import { Button } from '../components/ui/Button';
import { FormField, Input } from '../components/ui/FormField';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';

export function LoginPage() {
  const { isConfigured, configError, signIn, signUp } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [imageError, setImageError] = useState(false);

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
            'Conta criada! Confira sua caixa de entrada (e spam) para confirmar o e-mail antes de entrar.',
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

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 items-stretch bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Painel visual temático de Pokémon TCG */}
      <section
        aria-label="Apresentação do Deck Lab"
        className="lg:col-span-7 relative min-h-[260px] sm:min-h-[320px] lg:min-h-screen overflow-hidden bg-slate-950 flex flex-col justify-between"
      >
        {!imageError ? (
          <img
            src="/src/assets/images/tcg_tabletop_hero_1797611929219.jpg"
            alt="Mesa de torneio de cartas colecionáveis com deckbox azul, playmat, cartas e marcadores"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900"
          />
        )}

        {/* Scrim de contraste medido para leitura nítida */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/55 to-slate-950/45"
        />

        <div className="relative z-10 p-6 sm:p-10 lg:p-12 flex items-center gap-3">
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="2"
              y="2"
              width="24"
              height="24"
              rx="6"
              fill="#1D4ED8"
              stroke="#93C5FD"
              strokeWidth="1.5"
            />
            <path d="M5 14H23" stroke="#EFF6FF" strokeWidth="1.75" />
            <circle
              cx="14"
              cy="14"
              r="3.5"
              fill="#0F172A"
              stroke="#EFF6FF"
              strokeWidth="1.75"
            />
          </svg>
          <span className="text-xl font-bold tracking-tight text-white">
            Deck Lab
          </span>
        </div>

        <div className="relative z-10 p-6 sm:p-10 lg:p-12 max-w-xl space-y-5">
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
            Cada rodada registrada aproxima seu deck da lista ideal.
          </h1>
          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
            Organize as versões das suas listas, anote partidas entre rodadas no
            celular e descubra em segundos quais matchups precisam de mais
            treino.
          </p>

          <div className="pt-2 border-t border-white/15 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-300">
            <span>Histórico por versão</span>
            <span aria-hidden="true">·</span>
            <span>Ranking real de matchups</span>
            <span aria-hidden="true">·</span>
            <span>TCG Live e Presencial</span>
          </div>
        </div>
      </section>

      {/* Painel de login / cadastro */}
      <main className="lg:col-span-5 flex items-center justify-center px-5 py-10 sm:px-10 lg:px-12 bg-white dark:bg-slate-950 lg:border-l border-slate-200 dark:border-slate-800">
        <div className="w-full max-w-md space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tema claro</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tema escuro</span>
                </>
              )}
            </button>
          </div>

          {!isConfigured ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-start gap-3">
                <ShieldAlert
                  className="h-5 w-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {configError
                      ? 'Erro na configuração do Supabase'
                      : 'Conexão com Supabase não configurada'}
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {configError ??
                      'Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env.local (ou nas variáveis do ambiente) e reinicie o servidor para entrar na sua conta.'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {authMode === 'login'
                      ? 'Entrar na sua conta'
                      : 'Criar conta de jogador'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {authMode === 'login'
                      ? 'Acesse seus decks, versões e estatísticas pessoais.'
                      : 'Comece a registrar suas partidas com segurança e sincronização na nuvem.'}
                  </p>
                </div>

                <SegmentedControl
                  ariaLabel="Alternar entre entrar e criar conta"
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
                <FormField id="login-email" label="E-mail" required>
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="treinador@exemplo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </FormField>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="login-password"
                    className="text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    Senha
                    <span className="text-red-700 dark:text-red-400 ml-0.5" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <div className="relative">
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={
                        authMode === 'login'
                          ? 'current-password'
                          : 'new-password'
                      }
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Ocultar senha' : 'Mostrar senha'
                      }
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700 dark:focus-visible:outline-blue-400"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Mínimo de 6 caracteres.
                  </p>
                </div>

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
                  <Button
                    type="submit"
                    size="lg"
                    fullWidth
                    disabled={submitting}
                  >
                    {submitting
                      ? 'Processando...'
                      : authMode === 'login'
                        ? 'Entrar no Deck Lab'
                        : 'Criar minha conta'}
                  </Button>
                </div>
              </form>

              <div className="flex justify-center pt-1">
                <PWAInstallButton />
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
