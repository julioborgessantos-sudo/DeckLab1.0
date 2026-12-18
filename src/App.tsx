import { useCallback, useEffect, useState } from 'react';
import { PrototypeImportModal } from './components/import/PrototypeImportModal';
import { AppShell } from './components/layout/AppShell';
import { QuickMatchModal } from './components/matches/QuickMatchModal';
import { Button } from './components/ui/Button';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import {
  DEMO_ARCHETYPES,
  DEMO_DECKS,
  DEMO_MATCHES,
  DEMO_VERSIONS,
} from './data/demoData';
import { AccountPage } from './pages/AccountPage';
import { DashboardPage } from './pages/DashboardPage';
import { DecksPage } from './pages/DecksPage';
import { HistoryPage } from './pages/HistoryPage';
import {
  createArchetype,
  createDeckVersion,
  createDeckWithVersion,
  createMatch,
  deleteDeck,
  deleteDeckVersion,
  deleteMatch,
  fetchUserWorkspaceData,
  importPrototypeToAccount,
  updateDeck,
  updateDeckVersion,
  updateMatch,
} from './services/tcgRepository';
import type {
  AppPage,
  Archetype,
  CreateDeckInput,
  CreateVersionInput,
  Deck,
  DeckVersion,
  MatchFilters,
  MatchInput,
  MatchRecord,
  PrototypeImportData,
  UpdateDeckInput,
  UpdateVersionInput,
} from './types/tcg';
import { createDefaultFilters } from './utils/stats';

function DeckLabWorkspace() {
  const { user, isConfigured } = useAuth();
  const isAuthenticated = Boolean(user && isConfigured);

  const [currentPage, setCurrentPage] = useState<AppPage>('dashboard');
  const [showDemoData, setShowDemoData] = useState(true);
  const [isNewMatchOpen, setIsNewMatchOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState<MatchRecord | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [filters, setFilters] = useState<MatchFilters>(() =>
    createDefaultFilters(),
  );

  // Estado isolado de demonstração (quando deslogado)
  const [demoArchetypes, setDemoArchetypes] =
    useState<Archetype[]>(DEMO_ARCHETYPES);
  const [demoDecks, setDemoDecks] = useState<Deck[]>(DEMO_DECKS);
  const [demoVersions, setDemoVersions] =
    useState<DeckVersion[]>(DEMO_VERSIONS);
  const [demoMatches, setDemoMatches] = useState<MatchRecord[]>(DEMO_MATCHES);

  // Estado real persistido no Supabase (quando autenticado)
  const [realArchetypes, setRealArchetypes] = useState<Archetype[]>([]);
  const [realDecks, setRealDecks] = useState<Deck[]>([]);
  const [realVersions, setRealVersions] = useState<DeckVersion[]>([]);
  const [realMatches, setRealMatches] = useState<MatchRecord[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');

  const loadAccountData = useCallback(async () => {
    if (!user || !isConfigured) return;
    setLoadingWorkspace(true);
    setWorkspaceError('');
    try {
      const data = await fetchUserWorkspaceData(user.id);
      setRealArchetypes(data.archetypes);
      setRealDecks(data.decks);
      setRealVersions(data.versions);
      setRealMatches(data.matches);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error
          ? err.message
          : 'Erro ao carregar seus dados do Supabase.',
      );
    } finally {
      setLoadingWorkspace(false);
    }
  }, [user, isConfigured]);

  useEffect(() => {
    if (isAuthenticated) {
      void loadAccountData();
    } else {
      setRealArchetypes([]);
      setRealDecks([]);
      setRealVersions([]);
      setRealMatches([]);
      setWorkspaceError('');
      setLoadingWorkspace(false);
    }
  }, [isAuthenticated, loadAccountData]);

  const activeArchetypes = isAuthenticated ? realArchetypes : demoArchetypes;
  const activeDecks = isAuthenticated
    ? realDecks
    : showDemoData
      ? demoDecks
      : [];
  const activeVersions = isAuthenticated
    ? realVersions
    : showDemoData
      ? demoVersions
      : [];
  const activeMatches = isAuthenticated
    ? realMatches
    : showDemoData
      ? demoMatches
      : [];

  const handleToggleDemoData = () => {
    setShowDemoData((prev) => !prev);
  };

  const handleNavigate = (page: AppPage) => {
    if (page !== 'history') {
      setFilters((prev) => ({ ...prev, opponentArchetypeId: 'all' }));
    }
    setCurrentPage(page);
  };

  const handleSelectMatchupFromDashboard = (archetypeId: string) => {
    setFilters((prev) => ({ ...prev, opponentArchetypeId: archetypeId }));
    setCurrentPage('history');
  };

  const handleSelectVersionFromDashboard = (
    deckId: string,
    versionId: string,
  ) => {
    setFilters((prev) => ({
      ...prev,
      deckId,
      deckVersionId: versionId,
      opponentArchetypeId: 'all',
    }));
    setCurrentPage('history');
  };

  const handleResetFilters = () => {
    setFilters(createDefaultFilters());
  };

  const handleOpenNewMatch = () => {
    setEditingMatch(null);
    setIsNewMatchOpen(true);
  };

  const handleEditMatch = (match: MatchRecord) => {
    setEditingMatch(match);
    setIsNewMatchOpen(true);
  };

  const handleCreateDeck = async (payload: CreateDeckInput) => {
    if (isAuthenticated && user) {
      const created = await createDeckWithVersion(user.id, payload);
      setRealDecks((prev) => [created.deck, ...prev]);
      setRealVersions((prev) => [created.version, ...prev]);
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const deckId = `deck-local-${Date.now()}`;
    const versionId = `ver-local-${Date.now()}`;

    const newDeck: Deck = {
      id: deckId,
      name: payload.name,
      archetype: payload.archetype,
      createdAt: today,
    };

    const newVersion: DeckVersion = {
      id: versionId,
      deckId,
      name: payload.initialVersionName,
      cardList: payload.cardList,
      changeReason: payload.changeReason,
      createdAt: today,
    };

    setShowDemoData(true);
    setDemoDecks((prev) => [newDeck, ...prev]);
    setDemoVersions((prev) => [newVersion, ...prev]);
  };

  const handleCreateVersion = async (payload: CreateVersionInput) => {
    if (isAuthenticated && user) {
      const created = await createDeckVersion(user.id, payload);
      setRealVersions((prev) => [created, ...prev]);
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const created: DeckVersion = {
      id: `ver-local-${Date.now()}`,
      deckId: payload.deckId,
      name: payload.name,
      cardList: payload.cardList,
      changeReason: payload.changeReason,
      createdAt: today,
    };
    setDemoVersions((prev) => [created, ...prev]);
  };

  const handleUpdateDeck = async (deckId: string, payload: UpdateDeckInput) => {
    if (isAuthenticated && user) {
      const updated = await updateDeck(user.id, deckId, payload);
      setRealDecks((prev) => prev.map((d) => (d.id === deckId ? updated : d)));
      return;
    }
    setDemoDecks((prev) =>
      prev.map((d) => (d.id === deckId ? { ...d, ...payload } : d)),
    );
  };

  const handleDeleteDeck = async (
    deckId: string,
    deleteLinkedMatches: boolean,
  ) => {
    if (isAuthenticated && user) {
      await deleteDeck(user.id, deckId, deleteLinkedMatches);
      setRealDecks((prev) => prev.filter((d) => d.id !== deckId));
      setRealVersions((prev) => prev.filter((v) => v.deckId !== deckId));
      if (deleteLinkedMatches) {
        setRealMatches((prev) => prev.filter((m) => m.deckId !== deckId));
      }
      return;
    }
    setDemoDecks((prev) => prev.filter((d) => d.id !== deckId));
    setDemoVersions((prev) => prev.filter((v) => v.deckId !== deckId));
    if (deleteLinkedMatches) {
      setDemoMatches((prev) => prev.filter((m) => m.deckId !== deckId));
    }
  };

  const handleUpdateVersion = async (
    versionId: string,
    payload: UpdateVersionInput,
  ) => {
    if (isAuthenticated && user) {
      const updated = await updateDeckVersion(user.id, versionId, payload);
      setRealVersions((prev) =>
        prev.map((v) => (v.id === versionId ? updated : v)),
      );
      return;
    }
    setDemoVersions((prev) =>
      prev.map((v) => (v.id === versionId ? { ...v, ...payload } : v)),
    );
  };

  const handleDeleteVersion = async (versionId: string) => {
    if (isAuthenticated && user) {
      await deleteDeckVersion(user.id, versionId);
      setRealVersions((prev) => prev.filter((v) => v.id !== versionId));
      return;
    }
    setDemoVersions((prev) => prev.filter((v) => v.id !== versionId));
  };

  const handleCreateArchetype = async (name: string): Promise<Archetype> => {
    if (isAuthenticated && user) {
      const created = await createArchetype(user.id, name);
      setRealArchetypes((prev) => [...prev, created]);
      return created;
    }

    const created: Archetype = {
      id: `arch-local-${Date.now()}`,
      name,
      isUnknown: false,
    };
    setDemoArchetypes((prev) => [...prev, created]);
    return created;
  };

  const handleSubmitMatch = async (
    input: MatchInput,
    editingId?: string,
  ): Promise<void> => {
    if (isAuthenticated && user) {
      if (editingId) {
        const updated = await updateMatch(user.id, editingId, input);
        setRealMatches((prev) =>
          prev.map((m) => (m.id === editingId ? updated : m)),
        );
      } else {
        const created = await createMatch(user.id, input);
        setRealMatches((prev) => [created, ...prev]);
      }
      return;
    }

    if (editingId) {
      setDemoMatches((prev) =>
        prev.map((m) =>
          m.id === editingId
            ? {
                ...m,
                ...input,
              }
            : m,
        ),
      );
      return;
    }

    const created: MatchRecord = {
      ...input,
      id: `m-local-${Date.now()}`,
      isDemo: true,
    };
    setShowDemoData(true);
    setDemoMatches((prev) => [created, ...prev]);
  };

  const handleDeleteMatch = async (matchId: string): Promise<void> => {
    if (isAuthenticated && user) {
      await deleteMatch(user.id, matchId);
      setRealMatches((prev) => prev.filter((m) => m.id !== matchId));
      return;
    }
    setDemoMatches((prev) => prev.filter((m) => m.id !== matchId));
  };

  const handleConfirmPrototypeImport = async (data: PrototypeImportData) => {
    if (!user) {
      throw new Error('Entre na sua conta antes de importar registros.');
    }
    const result = await importPrototypeToAccount(
      user.id,
      data,
      realArchetypes,
    );
    await loadAccountData();
    return result;
  };

  const showLoadingState =
    isAuthenticated && loadingWorkspace && currentPage !== 'account';

  return (
    <AppShell
      currentPage={currentPage}
      onNavigate={handleNavigate}
      onOpenNewMatch={handleOpenNewMatch}
      showDemoData={showDemoData}
      onToggleDemoData={handleToggleDemoData}
    >
      {workspaceError && isAuthenticated && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <p className="text-sm text-red-800">{workspaceError}</p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadAccountData()}
          >
            Tentar novamente
          </Button>
        </div>
      )}

      {showLoadingState ? (
        <div className="space-y-4" aria-busy="true" aria-live="polite">
          <div className="h-8 w-56 rounded-lg bg-slate-200 animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="h-28 rounded-xl bg-white border border-slate-200 animate-pulse" />
            <div className="h-28 rounded-xl bg-white border border-slate-200 animate-pulse" />
            <div className="h-28 rounded-xl bg-white border border-slate-200 animate-pulse" />
            <div className="h-28 rounded-xl bg-white border border-slate-200 animate-pulse" />
          </div>
          <div className="h-56 rounded-xl bg-white border border-slate-200 animate-pulse" />
        </div>
      ) : (
        <>
          {currentPage === 'dashboard' && (
            <DashboardPage
              decks={activeDecks}
              versions={activeVersions}
              archetypes={activeArchetypes}
              matches={activeMatches}
              filters={filters}
              onChangeFilters={setFilters}
              onResetFilters={handleResetFilters}
              onOpenNewMatch={handleOpenNewMatch}
              onSelectMatchup={handleSelectMatchupFromDashboard}
              onSelectVersion={handleSelectVersionFromDashboard}
            />
          )}

          {currentPage === 'decks' && (
            <DecksPage
              decks={activeDecks}
              versions={activeVersions}
              matches={activeMatches}
              onCreateDeck={handleCreateDeck}
              onUpdateDeck={handleUpdateDeck}
              onDeleteDeck={handleDeleteDeck}
              onCreateVersion={handleCreateVersion}
              onUpdateVersion={handleUpdateVersion}
              onDeleteVersion={handleDeleteVersion}
            />
          )}

          {currentPage === 'history' && (
            <HistoryPage
              decks={activeDecks}
              versions={activeVersions}
              archetypes={activeArchetypes}
              matches={activeMatches}
              filters={filters}
              onChangeFilters={setFilters}
              onResetFilters={handleResetFilters}
              onOpenNewMatch={handleOpenNewMatch}
              onEditMatch={handleEditMatch}
              onDeleteMatch={handleDeleteMatch}
            />
          )}

          {currentPage === 'account' && (
            <AccountPage onOpenImportModal={() => setIsImportOpen(true)} />
          )}
        </>
      )}

      <QuickMatchModal
        open={isNewMatchOpen}
        onClose={() => {
          setIsNewMatchOpen(false);
          setEditingMatch(null);
        }}
        decks={activeDecks}
        versions={activeVersions}
        archetypes={activeArchetypes}
        recentMatches={activeMatches}
        editingMatch={editingMatch}
        onCreateArchetype={handleCreateArchetype}
        onSubmitMatch={handleSubmitMatch}
      />

      <PrototypeImportModal
        open={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onConfirmImport={handleConfirmPrototypeImport}
      />
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <DeckLabWorkspace />
    </AuthProvider>
  );
}
