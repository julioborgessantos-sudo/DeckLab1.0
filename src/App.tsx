import { useCallback, useEffect, useRef, useState } from 'react';
import { PrototypeImportModal } from './components/import/PrototypeImportModal';
import { AppShell } from './components/layout/AppShell';
import { QuickMatchModal } from './components/matches/QuickMatchModal';
import { Button } from './components/ui/Button';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AccountPage } from './pages/AccountPage';
import { DashboardPage } from './pages/DashboardPage';
import { DecksPage } from './pages/DecksPage';
import { HistoryPage } from './pages/HistoryPage';
import { LoginPage } from './pages/LoginPage';
import { TrainingPage } from './pages/TrainingPage';
import {
  createArchetype,
  createDeckVersion,
  createDeckWithVersion,
  createMatch,
  deleteArchetype,
  deleteDeck,
  deleteDeckVersion,
  deleteMatch,
  deleteMatchupPlan,
  fetchUserWorkspaceData,
  importPrototypeToAccount,
  updateArchetype,
  updateDeck,
  updateDeckVersion,
  updateMatch,
  upsertMatchupPlan,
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
  MatchupPlan,
  PrototypeImportData,
  UpdateDeckInput,
  UpdateVersionInput,
  UpsertMatchupPlanInput,
} from './types/tcg';
import { createDefaultFilters } from './utils/stats';

function DeckLabWorkspace() {
  const { user, isConfigured, loading: authLoading } = useAuth();
  const isAuthenticated = Boolean(user && isConfigured);

  const [currentPage, setCurrentPage] = useState<AppPage>('dashboard');
  const [isNewMatchOpen, setIsNewMatchOpen] = useState(false);
  const [quickMatchInitialLogMode, setQuickMatchInitialLogMode] = useState(false);
  const [editingMatch, setEditingMatch] = useState<MatchRecord | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [filters, setFilters] = useState<MatchFilters>(() =>
    createDefaultFilters(),
  );

  // Dados reais do jogador autenticado no Supabase
  const [archetypes, setArchetypes] = useState<Archetype[]>([]);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [versions, setVersions] = useState<DeckVersion[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [matchupPlans, setMatchupPlans] = useState<MatchupPlan[]>([]);
  const [trainingSchemaReady, setTrainingSchemaReady] = useState(true);
  const [battleLogSchemaReady, setBattleLogSchemaReady] = useState(true);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');
  const loadedUserIdRef = useRef<string | null>(null);

  const userId = user?.id ?? null;

  const loadAccountData = useCallback(
    async (targetUserId?: string, silent = false) => {
      const uid = targetUserId ?? userId;
      if (!uid || !isConfigured) return;
      if (!silent) {
        setLoadingWorkspace(true);
      }
      setWorkspaceError('');
      try {
        const data = await fetchUserWorkspaceData(uid);
        setArchetypes(data.archetypes);
        setDecks(data.decks);
        setVersions(data.versions);
        setMatches(data.matches);
        setMatchupPlans(data.matchupPlans);
        setTrainingSchemaReady(data.trainingSchemaReady);
        setBattleLogSchemaReady(data.battleLogSchemaReady);
        loadedUserIdRef.current = uid;
      } catch (err) {
        setWorkspaceError(
          err instanceof Error
            ? err.message
            : 'Erro ao carregar seus dados do Supabase.',
        );
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [userId, isConfigured],
  );

  useEffect(() => {
    if (isAuthenticated && userId) {
      if (loadedUserIdRef.current !== userId) {
        void loadAccountData(userId);
      }
    } else {
      loadedUserIdRef.current = null;
      setArchetypes([]);
      setDecks([]);
      setVersions([]);
      setMatches([]);
      setMatchupPlans([]);
      setTrainingSchemaReady(true);
      setBattleLogSchemaReady(true);
      setWorkspaceError('');
      setLoadingWorkspace(false);
      setCurrentPage('dashboard');
      setFilters(createDefaultFilters());
    }
  }, [isAuthenticated, userId, loadAccountData]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4">
        <div className="text-center space-y-2">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Deck Lab
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Verificando sua sessão...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <LoginPage />;
  }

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
    setQuickMatchInitialLogMode(false);
    setIsNewMatchOpen(true);
  };

  const handleOpenNewMatchWithLog = () => {
    setEditingMatch(null);
    setQuickMatchInitialLogMode(true);
    setIsNewMatchOpen(true);
  };

  const handleEditMatch = (match: MatchRecord) => {
    setEditingMatch(match);
    setQuickMatchInitialLogMode(false);
    setIsNewMatchOpen(true);
  };

  const handleCreateDeck = async (payload: CreateDeckInput) => {
    const created = await createDeckWithVersion(user.id, payload);
    setDecks((prev) => [created.deck, ...prev]);
    setVersions((prev) => [created.version, ...prev]);
  };

  const handleCreateVersion = async (payload: CreateVersionInput) => {
    const created = await createDeckVersion(user.id, payload);
    setVersions((prev) => [created, ...prev]);
  };

  const handleUpdateDeck = async (deckId: string, payload: UpdateDeckInput) => {
    const updated = await updateDeck(user.id, deckId, payload);
    setDecks((prev) => prev.map((d) => (d.id === deckId ? updated : d)));
  };

  const handleDeleteDeck = async (
    deckId: string,
    deleteLinkedMatches: boolean,
  ) => {
    await deleteDeck(user.id, deckId, deleteLinkedMatches);
    setDecks((prev) => prev.filter((d) => d.id !== deckId));
    setVersions((prev) => prev.filter((v) => v.deckId !== deckId));
    setMatchupPlans((prev) => prev.filter((p) => p.deckId !== deckId));
    if (deleteLinkedMatches) {
      setMatches((prev) => prev.filter((m) => m.deckId !== deckId));
    }
  };

  const handleUpdateVersion = async (
    versionId: string,
    payload: UpdateVersionInput,
  ) => {
    const updated = await updateDeckVersion(user.id, versionId, payload);
    setVersions((prev) =>
      prev.map((v) => (v.id === versionId ? updated : v)),
    );
  };

  const handleDeleteVersion = async (versionId: string) => {
    await deleteDeckVersion(user.id, versionId);
    setVersions((prev) => prev.filter((v) => v.id !== versionId));
  };

  const handleCreateArchetype = async (name: string): Promise<Archetype> => {
    const created = await createArchetype(user.id, name);
    setArchetypes((prev) => [...prev, created]);
    return created;
  };

  const handleUpdateArchetype = async (
    archetypeId: string,
    name: string,
  ): Promise<Archetype> => {
    const updated = await updateArchetype(user.id, archetypeId, name);
    setArchetypes((prev) =>
      prev.map((a) => (a.id === archetypeId ? updated : a)),
    );
    return updated;
  };

  const handleDeleteArchetype = async (archetypeId: string): Promise<void> => {
    await deleteArchetype(user.id, archetypeId);
    setArchetypes((prev) => prev.filter((a) => a.id !== archetypeId));
  };

  const handleSubmitMatch = async (
    input: MatchInput,
    editingId?: string,
  ): Promise<void> => {
    if (editingId) {
      const updated = await updateMatch(user.id, editingId, input);
      setMatches((prev) =>
        prev.map((m) => (m.id === editingId ? updated : m)),
      );
    } else {
      const created = await createMatch(user.id, input);
      setMatches((prev) => [created, ...prev]);
    }
  };

  const handleDeleteMatch = async (matchId: string): Promise<void> => {
    await deleteMatch(user.id, matchId);
    setMatches((prev) => prev.filter((m) => m.id !== matchId));
  };

  const handleSaveMatchupPlan = async (input: UpsertMatchupPlanInput) => {
    const saved = await upsertMatchupPlan(user.id, input);
    setMatchupPlans((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      if (exists) {
        return prev.map((p) => (p.id === saved.id ? saved : p));
      }
      return [saved, ...prev];
    });
  };

  const handleDeleteMatchupPlan = async (planId: string) => {
    await deleteMatchupPlan(user.id, planId);
    setMatchupPlans((prev) => prev.filter((p) => p.id !== planId));
  };

  const handleOpenHistoryForMatchup = (
    deckId: string,
    opponentArchetypeId: string,
  ) => {
    setFilters((prev) => ({
      ...prev,
      deckId,
      deckVersionId: 'all',
      opponentArchetypeId,
    }));
    setCurrentPage('history');
  };

  const handleConfirmPrototypeImport = async (data: PrototypeImportData) => {
    const result = await importPrototypeToAccount(user.id, data, archetypes);
    await loadAccountData(user.id, true);
    return result;
  };

  const showLoadingState =
    loadingWorkspace &&
    loadedUserIdRef.current !== user.id &&
    currentPage !== 'account';

  return (
    <AppShell
      currentPage={currentPage}
      onNavigate={handleNavigate}
      onOpenNewMatch={handleOpenNewMatch}
    >
      {workspaceError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <p className="text-sm text-red-800 dark:text-red-300">
            {workspaceError}
          </p>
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
          <div className="h-8 w-56 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            <div className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            <div className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            <div className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          </div>
          <div className="h-56 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
        </div>
      ) : (
        <>
          {currentPage === 'dashboard' && (
            <DashboardPage
              decks={decks}
              versions={versions}
              archetypes={archetypes}
              matches={matches}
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
              decks={decks}
              versions={versions}
              matches={matches}
              onCreateDeck={handleCreateDeck}
              onUpdateDeck={handleUpdateDeck}
              onDeleteDeck={handleDeleteDeck}
              onCreateVersion={handleCreateVersion}
              onUpdateVersion={handleUpdateVersion}
              onDeleteVersion={handleDeleteVersion}
            />
          )}

          {currentPage === 'training' && (
            <TrainingPage
              decks={decks}
              archetypes={archetypes}
              matches={matches}
              matchupPlans={matchupPlans}
              trainingSchemaReady={trainingSchemaReady}
              onSavePlan={handleSaveMatchupPlan}
              onDeletePlan={handleDeleteMatchupPlan}
              onOpenHistoryForMatchup={handleOpenHistoryForMatchup}
              onOpenNewMatch={handleOpenNewMatch}
            />
          )}

          {currentPage === 'history' && (
            <HistoryPage
              decks={decks}
              versions={versions}
              archetypes={archetypes}
              matches={matches}
              filters={filters}
              battleLogSchemaReady={battleLogSchemaReady}
              onChangeFilters={setFilters}
              onResetFilters={handleResetFilters}
              onOpenNewMatch={handleOpenNewMatch}
              onOpenImportLogMatch={handleOpenNewMatchWithLog}
              onEditMatch={handleEditMatch}
              onDeleteMatch={handleDeleteMatch}
            />
          )}

          {currentPage === 'account' && (
            <AccountPage
              archetypes={archetypes}
              matches={matches}
              matchupPlans={matchupPlans}
              onCreateArchetype={handleCreateArchetype}
              onUpdateArchetype={handleUpdateArchetype}
              onDeleteArchetype={handleDeleteArchetype}
              onOpenImportModal={() => setIsImportOpen(true)}
            />
          )}
        </>
      )}

      <QuickMatchModal
        open={isNewMatchOpen}
        onClose={() => {
          setIsNewMatchOpen(false);
          setQuickMatchInitialLogMode(false);
          setEditingMatch(null);
        }}
        decks={decks}
        versions={versions}
        archetypes={archetypes}
        recentMatches={matches}
        editingMatch={editingMatch}
        initialShowLogImport={quickMatchInitialLogMode}
        battleLogSchemaReady={battleLogSchemaReady}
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
    <ThemeProvider>
      <AuthProvider>
        <DeckLabWorkspace />
      </AuthProvider>
    </ThemeProvider>
  );
}
