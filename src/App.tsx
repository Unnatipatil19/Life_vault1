import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from './components/AppShell.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { CapsuleModal } from './components/CapsuleModal.tsx';
import { ApiError, api, setAuthToken } from './lib/api.ts';
import type {
  AppView,
  ArchiveStats,
  CapsuleSummary,
  GalleryItem,
  Memory,
  Reminder,
  UnlockedCapsuleDetail,
  UserProfile,
} from './types.ts';
import { CapsulesView } from './views/CapsulesView.tsx';
import { DashboardView } from './views/DashboardView.tsx';
import { GalleryView } from './views/GalleryView.tsx';
import { MemoryDetailView } from './views/MemoryDetailView.tsx';
import { RemindersView } from './views/RemindersView.tsx';
import { SettingsView } from './views/SettingsView.tsx';
import { TimelineView } from './views/TimelineView.tsx';

const EMPTY_STATS: ArchiveStats = {
  totalMemories: 0,
  totalPhotos: 0,
  unlockedCapsulesCount: 0,
  lockedCapsulesCount: 0,
  activeRemindersCount: 0,
};

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<ArchiveStats>(EMPTY_STATS);
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [selectedMemoryId, setSelectedMemoryId] = useState<string | null>(null);
  const [previousView, setPreviousView] = useState<AppView>('timeline');
  const [searchQuery, setSearchQuery] = useState('');

  const [memories, setMemories] = useState<Memory[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [capsules, setCapsules] = useState<CapsuleSummary[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loadingArchive, setLoadingArchive] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [openedCapsule, setOpenedCapsule] = useState<UnlockedCapsuleDetail | null>(null);
  const [capsuleError, setCapsuleError] = useState<string | null>(null);

  const quickTitleRef = useRef<HTMLInputElement | null>(null);

  // Sync dark/light mode class on <html>
  useEffect(() => {
    const isDark = user?.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
  }, [user?.theme]);

  const loadArchiveData = useCallback(async () => {
    setLoadingArchive(true);
    setArchiveError(null);
    try {
      const [memRes, galRes, capRes, remRes] = await Promise.all([
        api.listMemories(),
        api.listGallery(),
        api.listCapsules(),
        api.listReminders(),
      ]);
      setMemories(memRes.memories);
      setStats(memRes.stats);
      setGalleryItems(galRes.items);
      setCapsules(capRes.capsules);
      setReminders(remRes.reminders);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthToken(null);
        setUser(null);
      } else {
        setArchiveError('Unable to load your archive right now. Please retry.');
      }
    } finally {
      setLoadingArchive(false);
    }
  }, []);

  // Bootstrap Rohan's demo session on initial mount so the Stitch screens appear immediately
  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const res = await api.demoLogin();
        if (cancelled) return;
        setAuthToken(res.token);
        setUser(res.user);
        setStats(res.stats);
      } catch {
        // Demo unavailable (e.g., deleted), show AuthScreen
      } finally {
        if (!cancelled) setBooting(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (user) {
      void loadArchiveData();
    }
  }, [user?.id, loadArchiveData]);

  // Periodically refresh capsule unlock eligibility against server time while on Dashboard or Capsules
  useEffect(() => {
    if (!user || (activeView !== 'dashboard' && activeView !== 'capsules')) return;
    const timer = window.setInterval(() => {
      void api.listCapsules().then((res) => setCapsules(res.capsules)).catch(() => {});
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [user, activeView]);

  function handleNavigate(view: AppView) {
    setCapsuleError(null);
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleNewMemory() {
    setActiveView('dashboard');
    window.setTimeout(() => {
      quickTitleRef.current?.focus();
      quickTitleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  }

  function handleSelectMemory(memoryId: string) {
    if (activeView !== 'memory-detail') {
      setPreviousView(activeView);
    }
    setSelectedMemoryId(memoryId);
    setActiveView('memory-detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleOpenCapsule(capsuleId: string) {
    setCapsuleError(null);
    try {
      const res = await api.openCapsule(capsuleId);
      setOpenedCapsule(res.capsule);
    } catch (err) {
      setCapsuleError(
        err instanceof ApiError
          ? err.message
          : 'Unable to verify capsule unlock eligibility right now.',
      );
    }
  }

  async function refreshGallery() {
    try {
      const galRes = await api.listGallery();
      setGalleryItems(galRes.items);
    } catch {
      // Non-blocking
    }
  }

  function handleAuthenticated(authedUser: UserProfile, authedStats: ArchiveStats) {
    setUser(authedUser);
    setStats(authedStats);
    setActiveView('dashboard');
    setSearchQuery('');
  }

  function handleSignedOut() {
    setAuthToken(null);
    setUser(null);
    setMemories([]);
    setGalleryItems([]);
    setCapsules([]);
    setReminders([]);
    setStats(EMPTY_STATS);
    setSelectedMemoryId(null);
    setOpenedCapsule(null);
    setActiveView('dashboard');
  }

  if (booting) {
    return (
      <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex items-center justify-center p-8">
        <div className="flex flex-col items-center gap-3">
          <span className="inline-flex items-center justify-center w-12 h-12 rounded-md bg-light-primary text-light-on-primary">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              book_2
            </span>
          </span>
          <p className="font-headline text-headline-md">Opening LifeVault...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const selectedMemory =
    memories.find((m) => m.id === selectedMemoryId) ?? memories[0] ?? null;

  const hasReadyCapsule = capsules.some((c) => c.isReadyToOpen);

  return (
    <AppShell
      user={user}
      activeView={activeView}
      hasReadyCapsule={hasReadyCapsule}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onNavigate={handleNavigate}
      onNewMemory={handleNewMemory}
    >
      {capsuleError && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div
            role="alert"
            className="p-4 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-md flex items-center justify-between gap-4"
          >
            <span>{capsuleError}</span>
            <button
              type="button"
              onClick={() => setCapsuleError(null)}
              className="font-label text-label-sm underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {archiveError && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div
            role="alert"
            className="p-4 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-md flex items-center justify-between gap-4"
          >
            <span>{archiveError}</span>
            <button
              type="button"
              onClick={() => void loadArchiveData()}
              className="px-4 py-1.5 rounded-full bg-light-error text-light-on-error font-label text-label-sm"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {loadingArchive && memories.length === 0 ? (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
          <div className="h-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="h-44 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low animate-pulse" />
            <div className="h-44 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low animate-pulse" />
            <div className="h-44 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low animate-pulse" />
          </div>
        </main>
      ) : (
        <>
          {activeView === 'dashboard' && (
            <DashboardView
              user={user}
              memories={memories}
              capsules={capsules}
              reminders={reminders}
              stats={stats}
              searchQuery={searchQuery}
              quickTitleRef={quickTitleRef}
              onNavigate={handleNavigate}
              onSelectMemory={handleSelectMemory}
              onOpenCapsule={handleOpenCapsule}
              onMemoryCreated={(memory, nextStats) => {
                setMemories((prev) => [memory, ...prev]);
                setStats(nextStats);
                if (memory.media.length > 0) void refreshGallery();
              }}
            />
          )}

          {activeView === 'timeline' && (
            <TimelineView
              memories={memories}
              searchQuery={searchQuery}
              onSelectMemory={handleSelectMemory}
              onNewMemory={handleNewMemory}
            />
          )}

          {activeView === 'gallery' && (
            <GalleryView
              items={galleryItems}
              searchQuery={searchQuery}
              onSelectMemory={handleSelectMemory}
              onNewMemory={handleNewMemory}
            />
          )}

          {activeView === 'capsules' && (
            <CapsulesView
              user={user}
              capsules={capsules}
              onOpenCapsule={handleOpenCapsule}
              onCapsuleCreated={(cap, nextStats) => {
                setCapsules((prev) =>
                  [...prev, cap].sort(
                    (a, b) => Date.parse(a.unlockAtUtc) - Date.parse(b.unlockAtUtc),
                  ),
                );
                setStats(nextStats);
              }}
              onCapsuleDeleted={(capId, nextStats) => {
                setCapsules((prev) => prev.filter((c) => c.id !== capId));
                setStats(nextStats);
              }}
            />
          )}

          {activeView === 'reminders' && (
            <RemindersView
              user={user}
              reminders={reminders}
              memories={memories}
              onReminderCreated={(rem, nextStats) => {
                setReminders((prev) =>
                  [...prev, rem].sort((a, b) => a.date.localeCompare(b.date)),
                );
                setStats(nextStats);
              }}
              onReminderDismissed={(remId, nextStats) => {
                setReminders((prev) => prev.filter((r) => r.id !== remId));
                setStats(nextStats);
              }}
              onSelectMemory={handleSelectMemory}
            />
          )}

          {activeView === 'memory-detail' && selectedMemory && (
            <MemoryDetailView
              user={user}
              memory={selectedMemory}
              onBack={() =>
                handleNavigate(
                  previousView === 'memory-detail' ? 'timeline' : previousView,
                )
              }
              onMemoryUpdated={(updated, nextStats) => {
                setMemories((prev) =>
                  prev.map((m) => (m.id === updated.id ? updated : m)),
                );
                if (nextStats) setStats(nextStats);
                void refreshGallery();
              }}
              onMemoryDeleted={(deletedId, nextStats) => {
                setMemories((prev) => prev.filter((m) => m.id !== deletedId));
                setStats(nextStats);
                setSelectedMemoryId(null);
                void refreshGallery();
                handleNavigate('timeline');
              }}
              onAnniversaryCreated={(rem, nextStats) => {
                setReminders((prev) =>
                  [...prev, rem].sort((a, b) => a.date.localeCompare(b.date)),
                );
                setStats(nextStats);
              }}
              onNavigate={handleNavigate}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              user={user}
              onProfileUpdated={(updated) => setUser(updated)}
              onSignedOut={handleSignedOut}
              onNavigate={handleNavigate}
            />
          )}
        </>
      )}

      <CapsuleModal
        capsule={openedCapsule}
        displayTimezone={user.timezone}
        onClose={() => setOpenedCapsule(null)}
      />
    </AppShell>
  );
}
