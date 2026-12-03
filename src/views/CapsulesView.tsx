import { useRef, useState } from 'react';
import { ApiError, api } from '../lib/api.ts';
import { formatUtcDateOnly, formatUtcInstant } from '../lib/format.ts';
import type { ArchiveStats, CapsuleSummary, CapsuleTimezone, UserProfile } from '../types.ts';

interface CapsulesViewProps {
  user: UserProfile;
  capsules: CapsuleSummary[];
  onOpenCapsule: (capsuleId: string) => void;
  onCapsuleCreated: (capsule: CapsuleSummary, stats: ArchiveStats) => void;
  onCapsuleDeleted: (capsuleId: string, stats: ArchiveStats) => void;
}

export function CapsulesView({
  user,
  capsules,
  onOpenCapsule,
  onCapsuleCreated,
  onCapsuleDeleted,
}: CapsulesViewProps) {
  const [title, setTitle] = useState('');
  const [letter, setLetter] = useState('');
  const [unlockDate, setUnlockDate] = useState('2027-12-03');
  const [unlockTime, setUnlockTime] = useState('09:00');
  const [timezone, setTimezone] = useState<CapsuleTimezone>(user.timezone === 'UTC' ? 'UTC' : 'IST');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingKeyRef = useRef<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!title.trim() || !letter.trim() || !unlockDate) {
      setError('Please enter a title, future-self letter, and opening date.');
      return;
    }

    setSubmitting(true);
    const idempKey = pendingKeyRef.current ?? crypto.randomUUID();
    pendingKeyRef.current = idempKey;

    try {
      const res = await api.createCapsule(
        {
          title: title.trim(),
          letter: letter.trim(),
          unlockDate,
          unlockTime,
          timezone,
        },
        idempKey,
      );

      let finalCapsule = res.capsule;
      let latestStats = res.stats;

      if (selectedFile) {
        try {
          const uploadRes = await api.uploadMedia(selectedFile, 'capsule', finalCapsule.id, title.trim());
          finalCapsule = { ...finalCapsule, attachmentCount: finalCapsule.attachmentCount + 1 };
          latestStats = uploadRes.stats;
        } catch (uploadErr) {
          onCapsuleCreated(finalCapsule, latestStats);
          pendingKeyRef.current = null;
          setTitle('');
          setLetter('');
          setSelectedFile(null);
          if (fileInputRef.current) fileInputRef.current.value = '';
          setError(
            uploadErr instanceof ApiError
              ? `Capsule sealed, but photo upload failed: ${uploadErr.message}`
              : 'Capsule sealed, but photo upload failed.',
          );
          setSubmitting(false);
          return;
        }
      }

      onCapsuleCreated(finalCapsule, latestStats);
      pendingKeyRef.current = null;
      setTitle('');
      setLetter('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setNotice('Time Capsule sealed until its scheduled UTC opening instant.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to seal Time Capsule. Please retry.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteConfirmed() {
    if (!confirmDeleteId) return;
    setDeleting(true);
    try {
      const res = await api.deleteCapsule(confirmDeleteId);
      onCapsuleDeleted(confirmDeleteId, res.stats);
      setConfirmDeleteId(null);
    } catch {
      setError('Could not delete Time Capsule. Please try again.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-10">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 Cols: Capsule List */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface">
              Time capsules
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty max-w-prose">
              Letters to your future self are sealed at the server boundary and remain unreadable until their exact UTC unlock instant.
            </p>
          </div>

          {capsules.length === 0 ? (
            <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-8 text-center flex flex-col gap-2">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                No Time Capsules sealed yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Write a letter to your future self on the right and choose the exact date and time it may be opened.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {capsules.map((cap) => (
                <article
                  key={cap.id}
                  className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 shadow-sm flex flex-col gap-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    {cap.isReadyToOpen ? (
                      <span
                        role="status"
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success/15 text-success dark:text-emerald-300 font-label text-label-sm"
                      >
                        <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
                          lock_open
                        </span>
                        <span>Ready to open</span>
                      </span>
                    ) : (
                      <span
                        role="status"
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-secondary-container/25 dark:bg-dark-secondary-container/35 text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm"
                      >
                        <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
                          lock
                        </span>
                        <span>Locked</span>
                      </span>
                    )}

                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {cap.isReadyToOpen
                        ? `Sealed ${formatUtcDateOnly(cap.sealedAtUtc, user.timezone)}`
                        : `${cap.daysRemaining} ${cap.daysRemaining === 1 ? 'day' : 'days'} left`}
                    </span>
                  </div>

                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    {cap.title}
                  </h2>

                  {cap.isReadyToOpen ? (
                    <p className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      Unlocked {formatUtcInstant(cap.unlockAtUtc, user.timezone)}
                    </p>
                  ) : (
                    <>
                      <p className="font-mono text-mono-md text-light-secondary dark:text-dark-secondary tabular-nums">
                        Unlocks {formatUtcInstant(cap.unlockAtUtc, user.timezone)}
                      </p>
                      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Protected by server-side UTC unlock gate. Content and attachments are withheld until unlock.
                      </p>
                    </>
                  )}

                  <footer className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
                    {cap.isReadyToOpen ? (
                      <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        1 letter{cap.attachmentCount > 0 ? ` · ${cap.attachmentCount} photos` : ''}
                      </span>
                    ) : (
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        UTC gate active
                      </span>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(cap.id)}
                        className="px-3.5 py-2 rounded-full font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                      >
                        Delete
                      </button>

                      {cap.isReadyToOpen ? (
                        <button
                          type="button"
                          onClick={() => onOpenCapsule(cap.id)}
                          className="px-5 py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                        >
                          Open capsule
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="px-4 py-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-not-allowed"
                        >
                          Sealed
                        </button>
                      )}
                    </div>
                  </footer>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Right 5 Cols: Create Time Capsule Form */}
        <aside className="lg:col-span-5">
          <form
            onSubmit={handleCreate}
            className="bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 flex flex-col gap-4"
          >
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Seal a new Time Capsule
            </h2>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Capsule title
              </span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Five years from today"
                className="w-full px-4 py-2.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Future-self letter
              </span>
              <textarea
                rows={4}
                required
                value={letter}
                onChange={(e) => setLetter(e.target.value)}
                placeholder="Write what you want your future self to remember..."
                className="w-full px-4 py-2.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none resize-none"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1.5 sm:col-span-1">
                <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                  Unlock date
                </span>
                <input
                  type="date"
                  required
                  value={unlockDate}
                  onChange={(e) => setUnlockDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-mono text-mono-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                  Time
                </span>
                <input
                  type="time"
                  required
                  value={unlockTime}
                  onChange={(e) => setUnlockTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-mono text-mono-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                  Timezone
                </span>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value as CapsuleTimezone)}
                  className="w-full px-3 py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-mono text-mono-sm focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary focus:outline-none"
                >
                  <option value="IST">IST (+05:30)</option>
                  <option value="UTC">UTC</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container"
              >
                <span className="material-symbols-outlined text-label-lg text-light-primary dark:text-dark-primary" aria-hidden="true">
                  photo_camera
                </span>
                <span>{selectedFile ? selectedFile.name : 'Attach photo (optional)'}</span>
              </button>
              {selectedFile && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="font-label text-label-sm text-light-on-surface-variant hover:underline"
                >
                  Clear
                </button>
              )}
            </div>

            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Once sealed, this capsule cannot be opened early—even by changing your device clock.
            </p>

            {error && (
              <div role="alert" className="p-3 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-md">
                {error}
              </div>
            )}

            {notice && (
              <div role="status" className="p-3 rounded-md bg-success/15 text-success dark:text-emerald-300 font-body text-body-md">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full px-6 py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary disabled:opacity-60"
            >
              {submitting ? 'Sealing...' : 'Seal capsule'}
            </button>
          </form>
        </aside>
      </section>

      {/* Delete Capsule Confirmation Modal */}
      {confirmDeleteId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="del-cap-title"
          className="fixed inset-0 z-50 bg-light-scrim/50 dark:bg-dark-scrim/70 flex items-center justify-center p-4"
        >
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl max-w-md w-full p-6 shadow-lg flex flex-col gap-4">
            <h2 id="del-cap-title" className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Delete this Time Capsule?
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              This permanently removes the Time Capsule and any attached media from your archive.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-5 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteConfirmed}
                className="px-5 py-2 rounded-full bg-light-error text-light-on-error font-label text-label-lg disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Confirm delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
