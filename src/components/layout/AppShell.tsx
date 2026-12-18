import { BarChart3, History, Layers, Plus, Target, User, WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import type { AppPage } from '../../types/tcg';
import { Button } from '../ui/Button';

interface AppShellProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  onOpenNewMatch: () => void;
  children: ReactNode;
}

const NAV_ITEMS: { id: AppPage; label: string; icon: typeof BarChart3 }[] = [
  { id: 'dashboard', label: 'Painel', icon: BarChart3 },
  { id: 'decks', label: 'Meus decks', icon: Layers },
  { id: 'training', label: 'Treino', icon: Target },
  { id: 'history', label: 'Histórico', icon: History },
  { id: 'account', label: 'Conta', icon: User },
];

export function AppShell({
  currentPage,
  onNavigate,
  onOpenNewMatch,
  children,
}: AppShellProps) {
  const isOnline = useOnlineStatus();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-blue-700 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Pular para o conteúdo principal
      </a>

      {/* Cabeçalho principal (Desktop: 3 zonas | Mobile: barra compacta de 52px) */}
      <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="mx-auto max-w-6xl h-full px-4 sm:px-6 flex items-center justify-between gap-4 md:gap-8">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 dark:focus-visible:outline-blue-400"
          >
            <svg
              width="22"
              height="22"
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
            <span>Deck Lab</span>
          </button>

          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-7"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 dark:focus-visible:outline-blue-400 ${
                    isActive
                      ? 'border-blue-700 dark:border-blue-400 text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <Button
              variant="primary"
              size="sm"
              onClick={onOpenNewMatch}
              className="md:min-h-[40px] md:px-4 md:text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Registrar partida</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Conteúdo principal com espaço inferior para a barra de abas no celular */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 pt-6 pb-24 md:pb-12 focus:outline-none"
      >
        {!isOnline && (
          <div
            role="status"
            className="mb-5 rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/50 px-4 py-3 flex items-center gap-3 text-xs text-amber-950 dark:text-amber-200"
          >
            <WifiOff
              className="h-4 w-4 text-amber-800 dark:text-amber-400 shrink-0"
              aria-hidden="true"
            />
            <span>
              Sem conexão com a internet. Os dados carregados continuam visíveis,
              mas salvar novas partidas ou edições exige reconexão com o Supabase.
            </span>
          </div>
        )}
        {children}
      </main>

      {/* Barra fixa inferior no celular (60px para uso com o polegar) */}
      <nav
        aria-label="Navegação inferior"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-[60px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800"
      >
        <div className="grid grid-cols-5 h-full">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] px-1 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-700 dark:focus-visible:outline-blue-400 ${
                  isActive
                    ? 'text-blue-700 dark:text-blue-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="text-[10px] sm:text-[11px] leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
