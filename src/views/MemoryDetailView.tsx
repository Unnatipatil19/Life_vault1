import { useRef, useState } from 'react';
import { SafeImage } from '../components/SafeImage.tsx';
import { ApiError, api } from '../lib/api.ts';
import { formatIsoDate, formatUtcDateOnly } from '../lib/format.ts';
import type { AppView, ArchiveStats, Memory, MemoryCategory, Reminder, UserProfile } from '../types.ts';

interface MemoryDetailViewProps {
  user: UserProfile;
  memory: Memory;
  onBack: () => void;
  onMemoryUpdated: (memory: Memory, stats?: ArchiveStats) => void;
  onMemoryDeleted: (memoryId: string, stats: ArchiveStats) => void;
  onAnniversaryCreated: (reminder: Reminder, stats: ArchiveStats) => void;
  onNavigate: (view: AppView) => void;
}

export function MemoryDetailView({
  user,
  memory,
  onBack,
  onMemoryUpdated,
  onMemoryDeleted,
  onAnniversaryCreated,
  onNavigate,
}: MemoryDetailViewProps) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(memory.title);
  const [story, setStory] = useState(memory.story);
  const [eventDate, setEventDate] = useState(memory.eventDate ?? '');
  const [location, setLocation] = useState(memory.location);
  const [category, setCategory] = useState<MemoryCategory>(memory.category);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function startEdit() {
    setTitle(memory.title);
    setStory(memory.story);
    setEventDate(memory.eventDate ?? '');
    setLocation(memory.location);
    setCategory(memory.category);
    setError(null);
    setNotice(null);
    setEditing(true);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Memory title cannot be empty.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await api.updateMemory(memory.id, {
        title: title.trim(),
        story: story.trim(),
        eventDate: eventDate || null,
        location: location.trim(),
        category,
        version: memory.version,
      });
      onMemoryUpdated(res.memory, res.stats);
      setEditing(false);
      setNotice('Changes saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save changes.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingPhoto(true);
    try {
      const res = await api.uploadMedia(file, 'memory', memory.id, memory.title);
      onMemoryUpdated({ ...memory, media: [...memory.media, res.media] }, res.stats);
      setNotice('Photo added to memory.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleRemovePhoto(mediaId: string) {
    setError(null);
    try {
      const res = await api.deleteMedia(mediaId);
      onMemoryUpdated(
        { ...memory, media: memory.media.filter((m) => m.id !== mediaId) },
        res.stats,
      );
      setNotice('Photo removed.');
    } catch {
      setError('Could not remove photo.');
    }
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    try {
      const res = await api.deleteMemory(memory.id);
      onMemoryDeleted(memory.id, res.stats);
    } catch {
      setError('Unable to delete memory right now.');
      setDeleting(false);
    }
  }

  async function handleSetAnniversary() {
    setError(null);
    setNotice(null);
    const baseDate = memory.eventDate || new Date().toISOString().slice(0, 10);
    const [y, m, d] = baseDate.split('-').map(Number);
    const nextYear = Math.max(2027, y + 1);
    const targetDate = `${nextYear}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

    try {
      const res = await api.createReminder(
        {
          title: `${memory.title} anniversary`,
          date: targetDate,
          time: '08:00',
          timezone: user.timezone === 'UTC' ? 'UTC' : 'IST',
          channel: 'Email & in-app notification',
          linkedMemoryId: memory.id,
          isAnniversary: true,
        },
        crypto.randomUUID(),
      );
      onAnniversaryCreated(res.reminder, res.stats);
      setNotice(`Anniversary reminder scheduled for ${formatIsoDate(targetDate)}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not schedule anniversary reminder.');
    }
  }

  const paragraphs = memory.story
    ? memory.story.split(/\n{2,}/).filter((p) => p.trim().length > 0)
    : ['Saved to your private archive.'];

  return (
    <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      {/* Contextual Back Link & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to timeline</span>
        </button>

        <div className="flex items-center gap-3">
          {!editing && (
            <button
              type="button"
              onClick={startEdit}
              className="px-4 py-2 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
            >
              Edit memory
            </button>
          )}
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="px-4 py-2 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-lg hover:opacity-90"
          >
            Delete
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-md">
          {error}
        </div>
      )}

      {notice && (
        <div role="status" className="p-4 rounded-md bg-success/15 text-success dark:text-emerald-300 font-body text-body-md flex flex-wrap items-center justify-between gap-3">
          <span>{notice}</span>
          {notice.includes('Anniversary') && (
            <button
              type="button"
              onClick={() => onNavigate('reminders')}
              className="font-label text-label-sm underline"
            >
              View reminders
            </button>
          )}
        </div>
      )}

      {editing ? (
        <form
          onSubmit={handleSaveEdit}
          className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-5"
        >
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Edit memory
          </h1>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg">Title</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md focus:border-light-primary focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm">Event date</span>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm focus:border-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm">Location</span>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City or place"
                className="w-full px-3.5 py-2 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md focus:border-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MemoryCategory)}
                className="w-full px-3.5 py-2 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm focus:border-light-primary focus:outline-none"
              >
                <option value="Milestones">Milestones</option>
                <option value="Travel">Travel</option>
                <option value="Family">Family</option>
                <option value="Career">Career</option>
                <option value="Uncategorized">Uncategorized</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg">Story</span>
            <textarea
              rows={5}
              value={story}
              onChange={(e) => setStory(e.target.value)}
              className="w-full px-4 py-2.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-lg focus:border-light-primary focus:outline-none"
            />
          </label>

          {/* Attached media management */}
          <div className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex items-center justify-between gap-3">
              <span className="font-label text-label-lg">Attached photos ({memory.media.length})</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAddPhoto}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm"
              >
                <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                  photo_camera
                </span>
                <span>{uploadingPhoto ? 'Uploading...' : 'Attach photo'}</span>
              </button>
            </div>

            {memory.media.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {memory.media.map((m) => (
                  <div
                    key={m.id}
                    className="relative rounded-md overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant"
                  >
                    <SafeImage src={m.url} alt={m.alt} className="w-full h-40 object-cover" />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(m.id)}
                      className="mt-2 ml-2 mb-2 px-3 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm"
                    >
                      Remove photo
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-5 py-2.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      ) : (
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden shadow-sm flex flex-col">
          {memory.media.length > 0 && (
            <SafeImage
              src={memory.media[0].url}
              alt={memory.media[0].alt}
              className="w-full h-80 object-cover"
              fallbackLabel={memory.title}
            />
          )}

          <div className="p-6 sm:p-8 flex flex-col gap-6">
            <header className="flex flex-col gap-3 border-b border-light-outline-variant dark:border-dark-outline-variant pb-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {formatIsoDate(memory.eventDate)}
                  {memory.location ? ` · ${memory.location}` : ''}
                </span>
                <span className="px-3 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm">
                  {memory.category}
                </span>
              </div>
              <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface">
                {memory.title}
              </h1>
            </header>

            <div className="flex flex-col gap-4 max-w-prose">
              {paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className={`font-body text-body-lg text-pretty ${
                    idx === 0
                      ? 'text-light-on-surface dark:text-dark-on-surface'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {p}
                </p>
              ))}
            </div>

            {memory.media.length > 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                {memory.media.slice(1).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant"
                  >
                    <SafeImage src={m.url} alt={m.alt} className="w-full h-56 object-cover" />
                  </div>
                ))}
              </div>
            )}

            <footer className="pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-4">
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                Created {formatUtcDateOnly(memory.createdAt, user.timezone)} · Last updated{' '}
                {formatUtcDateOnly(memory.updatedAt, user.timezone)}
              </span>
              <button
                type="button"
                onClick={handleSetAnniversary}
                className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
              >
                Set anniversary reminder
              </button>
            </footer>
          </div>
        </article>
      )}

      {/* Delete Confirmation Modal */}
      {deleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          className="fixed inset-0 z-50 bg-light-scrim/50 dark:bg-dark-scrim/70 flex items-center justify-center p-4"
        >
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl max-w-md w-full p-6 shadow-lg flex flex-col gap-4">
            <h2
              id="delete-modal-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
            >
              Delete this memory?
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              This removes the memory and its attached media from your archive permanently.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="px-5 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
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
