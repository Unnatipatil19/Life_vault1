import { type ReactNode, useState } from 'react';
import type { AppView, UserProfile } from '../types.ts';
import { SafeImage } from './SafeImage.tsx';

interface AppShellProps {
  user: UserProfile;
  activeView: AppView;
  hasReadyCapsule: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNavigate: (view: AppView) => void;
  onNewMemory: () => void;
  children: ReactNode;
}

const NAV_ITEMS: { view: AppView; label: string }[] = [
  { view: 'dashboard', label: 'Dashboard' },
  { view: 'timeline', label: 'Timeline' },
  { view: 'gallery', label: 'Gallery' },
  { view: 'capsules', label: 'Time capsules' },
  { view: 'reminders', label: 'Reminders' },
];

export function AppShell({
  user,
  activeView,
  hasReadyCapsule,
  searchQuery,
  onSearchChange,
  onNavigate,
  onNewMemory,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const showSearchInput =
    activeView === 'dashboard' || activeView === 'timeline' || activeView === 'gallery';

  const initials = user.name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Top App Shell */}
      <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 lg:gap-8">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('dashboard');
              }}
              className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm whitespace-nowrap shrink-0"
            >
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary">
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  book_2
                </span>
              </span>
              <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                LifeVault
              </span>
            </button>

            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive =
                  activeView === item.view ||
                  (item.view === 'timeline' && activeView === 'memory-detail');
                return (
                  <button
                    key={item.view}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => onNavigate(item.view)}
                    className={`px-3.5 py-2 rounded-full font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ease-state-change flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.view === 'capsules' && hasReadyCapsule && (
                      <span
                        className="inline-block w-2 h-2 rounded-full bg-light-secondary dark:bg-dark-secondary"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {showSearchInput && (
              <div className="hidden lg:block w-64">
                <label className="relative flex items-center">
                  <span
                    className="material-symbols-outlined absolute left-3.5 text-light-on-surface-variant dark:text-dark-on-surface-variant text-title-md pointer-events-none"
                    aria-hidden="true"
                  >
                    search
                  </span>
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder={activeView === 'gallery' ? 'Search media...' : 'Search memories...'}
                    aria-label={activeView === 'gallery' ? 'Search media' : 'Search memories'}
                    className="w-full pl-10 pr-4 py-2 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant font-body text-body-md focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                </label>
              </div>
            )}

            <button
              type="button"
              onClick={onNewMemory}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 shrink-0 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-primary-container dark:hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 focus-visible:ring-offset-light-surface"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                add
              </span>
              <span>New</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('settings');
              }}
              aria-current={activeView === 'settings' ? 'page' : undefined}
              aria-label={`${user.name} profile and settings`}
              className={`inline-flex items-center justify-center p-1 rounded-full transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                activeView === 'settings'
                  ? 'ring-2 ring-light-primary dark:ring-dark-primary'
                  : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
              }`}
            >
              {user.avatarUrl ? (
                <SafeImage
                  src={user.avatarUrl}
                  alt={user.name}
                  className="w-9 h-9 rounded-full object-cover border border-light-outline-variant dark:border-dark-outline-variant"
                  icon="person"
                />
              ) : (
                <span className="w-9 h-9 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                  {initials}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {mobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low px-4 py-3 flex flex-col gap-2">
            {showSearchInput && (
              <label className="relative flex items-center mb-1">
                <span
                  className="material-symbols-outlined absolute left-3.5 text-light-on-surface-variant dark:text-dark-on-surface-variant text-title-md pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={activeView === 'gallery' ? 'Search media...' : 'Search memories...'}
                  aria-label="Search archive"
                  className="w-full pl-10 pr-4 py-2 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:outline-none focus:border-light-primary"
                />
              </label>
            )}
            <div className="flex flex-wrap gap-1.5">
              {NAV_ITEMS.map((item) => {
                const isActive = activeView === item.view;
                return (
                  <button
                    key={item.view}
                    type="button"
                    onClick={() => {
                      onNavigate(item.view);
                      setMobileMenuOpen(false);
                    }}
                    className={`px-3.5 py-2 rounded-full font-label text-label-sm whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      {children}

      {/* Footer */}
      <footer className="border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4">
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            LifeVault · Private personal archive
          </p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Data export &amp; privacy
            </button>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Help &amp; support
            </button>
          </div>
        </div>
      </footer>

      {/* Help & Privacy Support Modal */}
      {helpOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="help-modal-title"
          className="fixed inset-0 z-50 bg-light-scrim/50 dark:bg-dark-scrim/70 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHelpOpen(false);
          }}
        >
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl max-w-lg w-full p-6 shadow-lg flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4">
              <h2 id="help-modal-title" className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Archive support &amp; privacy
              </h2>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Close help dialog"
                className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <div className="flex flex-col gap-3 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <p>
                Every memory, uploaded photograph, reminder, and Time Capsule in LifeVault is scoped strictly to your individual account.
              </p>
              <p>
                Time Capsules are evaluated against authoritative server UTC time on every read—letters and attachments remain withheld until the exact opening instant.
              </p>
              <p>
                You can export your complete archive as JSON or permanently delete your account anytime from Profile &amp; settings.
              </p>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setHelpOpen(false);
                  onNavigate('settings');
                }}
                className="px-4 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
              >
                Open settings
              </button>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="px-5 py-2 rounded-full bg-light-primary dark:bg-dark-primary font-label text-label-sm text-light-on-primary dark:text-dark-on-primary"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
