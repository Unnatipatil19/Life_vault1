import { useState } from 'react';
import { SafeImage } from '../components/SafeImage.tsx';
import { ApiError, api } from '../lib/api.ts';
import type { AppView, TimezoneOption, UserProfile } from '../types.ts';

interface SettingsViewProps {
  user: UserProfile;
  onProfileUpdated: (user: UserProfile) => void;
  onSignedOut: () => void;
  onNavigate: (view: AppView) => void;
}

export function SettingsView({ user, onProfileUpdated, onSignedOut, onNavigate }: SettingsViewProps) {
  const [nameInput, setNameInput] = useState(user.name);
  const [editingName, setEditingName] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function updatePref(patch: Partial<UserProfile>, message: string) {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.updateProfile(patch);
      onProfileUpdated(res.user);
      setNotice(message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save preference.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (!nameInput.trim()) return;
    await updatePref({ name: nameInput.trim() }, 'Display name updated.');
    setEditingName(false);
  }

  async function handleExportArchive() {
    setExporting(true);
    setError(null);
    setNotice(null);
    try {
      const blob = await api.exportArchive();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lifevault-archive-${user.id}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice('Your private archive export has been downloaded.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Archive export failed.');
    } finally {
      setExporting(false);
    }
  }

  async function handleSignOut() {
    await api.logout();
    onSignedOut();
  }

  async function handleDeleteAccount() {
    setDeletingAccount(true);
    setError(null);
    try {
      await api.deleteAccount();
      onSignedOut();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete account.');
      setDeletingAccount(false);
    }
  }

  const initials = user.name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-5 border-b border-light-outline-variant dark:border-dark-outline-variant pb-6">
        <div className="flex items-center gap-5">
          {user.avatarUrl ? (
            <SafeImage
              src={user.avatarUrl}
              alt={user.name}
              className="w-16 h-16 rounded-full object-cover border border-light-outline-variant dark:border-dark-outline-variant"
              icon="person"
            />
          ) : (
            <span className="w-16 h-16 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center font-headline text-headline-md">
              {initials}
            </span>
          )}

          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface">
              Profile &amp; settings
            </h1>
            {editingName ? (
              <form onSubmit={handleSaveName} className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  aria-label="Full name"
                  className="px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(user.name);
                    setEditingName(false);
                  }}
                  className="px-3 py-1.5 rounded-full font-label text-label-sm text-light-on-surface-variant"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {user.name} · {user.email} · Individual archive owner
                </p>
                <button
                  type="button"
                  onClick={() => setEditingName(true)}
                  className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                >
                  Edit name
                </button>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
        >
          Return to dashboard
        </button>
      </header>

      {error && (
        <div role="alert" className="p-4 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-md">
          {error}
        </div>
      )}

      {notice && (
        <div role="status" className="p-4 rounded-md bg-success/15 text-success dark:text-emerald-300 font-body text-body-md">
          {notice}
        </div>
      )}

      {/* Preferences */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 shadow-sm flex flex-col gap-5">
        <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
          Timezone &amp; notifications
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
              Display timezone
            </span>
            <select
              value={user.timezone}
              disabled={saving}
              onChange={(e) =>
                updatePref({ timezone: e.target.value as TimezoneOption }, 'Display timezone updated.')
              }
              className="w-full px-4 py-2.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-mono text-mono-md focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary focus:outline-none"
            >
              <option value="Asia/Kolkata">Asia/Kolkata (IST, UTC+05:30)</option>
              <option value="UTC">UTC</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
              Language
            </span>
            <select
              value={user.language}
              disabled={saving}
              onChange={(e) =>
                updatePref({ language: e.target.value as 'en-IN' | 'en-US' }, 'Language preference updated.')
              }
              className="w-full px-4 py-2.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary focus:outline-none"
            >
              <option value="en-IN">English (India)</option>
              <option value="en-US">English (International)</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
              Appearance
            </span>
            <select
              value={user.theme}
              disabled={saving}
              onChange={(e) =>
                updatePref({ theme: e.target.value as 'light' | 'dark' }, 'Theme preference updated.')
              }
              className="w-full px-4 py-2.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary focus:outline-none"
            >
              <option value="light">Warm paper (Light)</option>
              <option value="dark">Evening archive (Dark)</option>
            </select>
          </label>
        </div>

        <div className="flex flex-col gap-3 pt-2">
          <label className="flex items-center justify-between gap-4 p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container cursor-pointer">
            <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              Email reminders for important dates &amp; anniversaries
            </span>
            <input
              type="checkbox"
              checked={user.notifyEmailReminders}
              disabled={saving}
              onChange={(e) =>
                updatePref(
                  { notifyEmailReminders: e.target.checked },
                  'Email reminder preference updated.',
                )
              }
              className="w-5 h-5 rounded text-light-primary focus:ring-light-primary"
            />
          </label>

          <label className="flex items-center justify-between gap-4 p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container cursor-pointer">
            <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              Notify when a Time Capsule unlocks
            </span>
            <input
              type="checkbox"
              checked={user.notifyCapsuleUnlock}
              disabled={saving}
              onChange={(e) =>
                updatePref(
                  { notifyCapsuleUnlock: e.target.checked },
                  'Capsule unlock notification preference updated.',
                )
              }
              className="w-5 h-5 rounded text-light-primary focus:ring-light-primary"
            />
          </label>

          <label className="flex items-center justify-between gap-4 p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container cursor-pointer">
            <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              Suggest yearly memory-anniversary reminders
            </span>
            <input
              type="checkbox"
              checked={user.autoAnniversaryReminders}
              disabled={saving}
              onChange={(e) =>
                updatePref(
                  { autoAnniversaryReminders: e.target.checked },
                  'Anniversary reminder preference updated.',
                )
              }
              className="w-5 h-5 rounded text-light-primary focus:ring-light-primary"
            />
          </label>
        </div>
      </section>

      {/* Account Session */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Session &amp; account access
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Signed in as {user.email}. Sign out to switch accounts or create a separate private archive.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="px-5 py-2.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container"
        >
          Sign out
        </button>
      </section>

      {/* Data Export & Account Deletion (isolated at bottom) */}
      <section className="bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 flex flex-col gap-5">
        <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
          Data control &amp; privacy
        </h2>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose">
          Your memories, media, and capsules belong solely to your account. Request an archive export or permanently delete your account below.
        </p>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportArchive}
            className="px-5 py-2.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container disabled:opacity-60"
          >
            {exporting ? 'Preparing export...' : 'Request archive export'}
          </button>
          <button
            type="button"
            onClick={() => setDeleteConfirmOpen(true)}
            className="px-5 py-2.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-lg hover:opacity-90"
          >
            Delete account
          </button>
        </div>
      </section>

      {/* Delete Account Confirmation Modal */}
      {deleteConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="del-acc-title"
          className="fixed inset-0 z-50 bg-light-scrim/50 dark:bg-dark-scrim/70 flex items-center justify-center p-4"
        >
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl max-w-md w-full p-6 shadow-lg flex flex-col gap-4">
            <h2 id="del-acc-title" className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Permanently delete your account?
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              This will immediately revoke your session and permanently delete all memories, attached photographs, Time Capsules, and reminders owned by {user.email}.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(false)}
                className="px-5 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={handleDeleteAccount}
                className="px-5 py-2 rounded-full bg-light-error text-light-on-error font-label text-label-lg disabled:opacity-60"
              >
                {deletingAccount ? 'Deleting...' : 'Delete permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
