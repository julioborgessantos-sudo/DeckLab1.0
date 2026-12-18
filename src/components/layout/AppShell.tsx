import { BarChart3, History, Layers, Plus, User } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import type { AppPage } from '../../types/tcg';
import { Button } from '../ui/Button';

interface AppShellProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  onOpenNewMatch: () => void;
  showDemoData: boolean;
  onToggleDemoData: () => void;
  children: ReactNode;
}

const NAV_ITEMS: { id: AppPage; label: string; icon: typeof BarChart3 }[] = [
  { id: 'dashboard', label: 'Painel', icon: BarChart3 },
  { id: 'decks', label: 'Meus decks', icon: Layers },
  { id: 'history', label: 'Histórico', icon: History },
  { id: 'account', label: 'Conta', icon: User },
];

export function AppShell({
  currentPage,
  onNavigate,
  onOpenNewMatch,
  showDemoData,
  onToggleDemoData,
  children,
}: AppShellProps) {
  const { user, isConfigured } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-blue-700 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Pular para o conteúdo principal
      </a>

      {/* Cabeçalho principal (Desktop: 3 zonas | Mobile: barra compacta de 52px) */}
      <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="mx-auto max-w-6xl h-full px-4 sm:px-6 flex items-center justify-between gap-4 md:gap-8">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
          >
            Deck Lab
          </button>

          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-7"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`py-1.5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 ${
                    isActive
                      ? 'border-blue-700 text-slate-900'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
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

      {/* Faixa contextual na área de trabalho */}
      <div className="border-b border-slate-200 bg-slate-100/80">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-600">
          <p className="leading-relaxed">
            <strong className="font-semibold text-slate-800">
              {user
                ? `Conta conectada (${user.email}):`
                : 'Base de demonstração local:'}
            </strong>{' '}
            {user
              ? 'seus decks, versões e partidas são salvos diretamente no Supabase.'
              : isConfigured
                ? 'os gráficos usam dados fictícios separados. Entre na aba Conta para salvar registros reais.'
                : 'os gráficos usam dados fictícios. Configure o Supabase na aba Conta para ativar persistência.'}
          </p>
          {!user && (
            <button
              type="button"
              onClick={onToggleDemoData}
              className="self-start sm:self-auto text-xs font-medium text-blue-700 hover:text-blue-900 underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              {showDemoData
                ? 'Visualizar estados vazios'
                : 'Restaurar base fictícia'}
            </button>
          )}
        </div>
      </div>

      {/* Conteúdo principal com espaço inferior para a barra de abas no celular */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 pt-6 pb-24 md:pb-12 focus:outline-none"
      >
        {children}
      </main>

      {/* Barra fixa inferior no celular (60px para uso com o polegar) */}
      <nav
        aria-label="Navegação inferior"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-[60px] bg-white/95 backdrop-blur-md border-t border-slate-200"
      >
        <div className="grid grid-cols-4 h-full">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-700 ${
                  isActive
                    ? 'text-blue-700 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="text-[11px] leading-none whitespace-nowrap">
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
