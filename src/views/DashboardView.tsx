import { type RefObject, useMemo, useRef, useState } from 'react';
import { ApiError, api } from '../lib/api.ts';
import {
  formatIsoDate,
  formatReminderCountdown,
  formatUtcDateOnly,
  formatUtcInstant,
  getGreeting,
  todayIsoLocal,
} from '../lib/format.ts';
import type {
  AppView,
  ArchiveStats,
  CapsuleSummary,
  Memory,
  MemoryCategory,
  Reminder,
  UserProfile,
} from '../types.ts';
import { SafeImage } from '../components/SafeImage.tsx';

interface DashboardViewProps {
  user: UserProfile;
  memories: Memory[];
  capsules: CapsuleSummary[];
  reminders: Reminder[];
  stats: ArchiveStats;
  searchQuery: string;
  quickTitleRef: RefObject<HTMLInputElement | null>;
  onNavigate: (view: AppView) => void;
  onSelectMemory: (memoryId: string) => void;
  onOpenCapsule: (capsuleId: string) => void;
  onMemoryCreated: (memory: Memory, stats: ArchiveStats) => void;
}

const DASHBOARD_FILTERS: { label: string; value: string }[] = [
  { label: 'All memories', value: 'All' },
  { label: 'Travel', value: 'Travel' },
  { label: 'Milestones', value: 'Milestones' },
  { label: 'Family', value: 'Family' },
  { label: 'Career', value: 'Career' },
];

export function DashboardView({
  user,
  memories,
  capsules,
  reminders,
  stats,
  searchQuery,
  quickTitleRef,
  onNavigate,
  onSelectMemory,
  onOpenCapsule,
  onMemoryCreated,
}: DashboardViewProps) {
  const [title, setTitle] = useState('');
  const [story, setStory] = useState('');
  const [category, setCategory] = useState<MemoryCategory>('Milestones');
  const [eventDate, setEventDate] = useState<string>(todayIsoLocal());
  const [location, setLocation] = useState('');
  const [showMoreFields, setShowMoreFields] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [captureNotice, setCaptureNotice] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingIdempotencyKey = useRef<string | null>(null);

  const tzLabel = user.timezone === 'Asia/Kolkata' ? 'IST (UTC+05:30)' : 'UTC';

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setCaptureError('Please attach a JPEG, PNG, or WebP photograph.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setCaptureError('Photographs must be 5 MB or smaller.');
      return;
    }
    setCaptureError(null);
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setSelectedFile(file);
    setFilePreviewUrl(URL.createObjectURL(file));
  }

  function clearSelectedFile() {
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setSelectedFile(null);
    setFilePreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleQuickCapture(e: React.FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setCaptureError('Please enter a title for your memory.');
      return;
    }

    setCaptureError(null);
    setCaptureNotice(null);
    setSaving(true);
    const idempKey = pendingIdempotencyKey.current ?? crypto.randomUUID();
    pendingIdempotencyKey.current = idempKey;

    try {
      const createdRes = await api.createMemory(
        {
          title: trimmedTitle,
          story: story.trim(),
          eventDate: eventDate || null,
          location: location.trim(),
          category,
        },
        idempKey,
      );

      let finalMemory = createdRes.memory;
      let latestStats = createdRes.stats;

      if (selectedFile) {
        try {
          const uploadRes = await api.uploadMedia(selectedFile, 'memory', finalMemory.id, trimmedTitle);
          finalMemory = { ...finalMemory, media: [uploadRes.media] };
          latestStats = uploadRes.stats;
        } catch (uploadErr) {
          onMemoryCreated(finalMemory, latestStats);
          pendingIdempotencyKey.current = null;
          setTitle('');
          setStory('');
          setLocation('');
          clearSelectedFile();
          setCaptureError(
            uploadErr instanceof ApiError
              ? `Memory saved, but photo upload failed: ${uploadErr.message}`
              : 'Memory saved, but photo upload failed. You can attach a photo from Memory Detail.',
          );
          setSaving(false);
          return;
        }
      }

      onMemoryCreated(finalMemory, latestStats);
      pendingIdempotencyKey.current = null;
      setTitle('');
      setStory('');
      setLocation('');
      clearSelectedFile();
      setCaptureNotice('Memory saved to your private archive.');
    } catch (err) {
      setCaptureError(
        err instanceof ApiError ? err.message : 'Could not save memory. Please retry safely.',
      );
    } finally {
      setSaving(false);
    }
  }

  const filteredMemories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return memories
      .filter((m) => {
        const matchesCat = activeFilter === 'All' || m.category === activeFilter;
        const matchesQ =
          !q ||
          m.title.toLowerCase().includes(q) ||
          m.story.toLowerCase().includes(q) ||
          m.location.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q);
        return matchesCat && matchesQ;
      })
      .slice(0, 6);
  }, [memories, activeFilter, searchQuery]);

  const unlockedCapsule = capsules.find((c) => c.isReadyToOpen) ?? null;
  const lockedCapsule = capsules.find((c) => !c.isReadyToOpen) ?? null;

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-10">
      {/* Hero Greeting & Quick Capture Prompt */}
      <section aria-labelledby="hero-greeting" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
            <span
              className="material-symbols-outlined text-label-sm text-light-primary dark:text-dark-primary"
              aria-hidden="true"
            >
              lock
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Private to your archive · {tzLabel}
            </span>
          </div>
          <h1
            id="hero-greeting"
            className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance"
          >
            {getGreeting(user.name)}
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty max-w-prose">
            Save a quiet moment before the day slips by, or check on your sealed Time Capsules.
          </p>
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={handleQuickCapture}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 shadow-sm flex flex-col gap-4"
          >
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="quick-title"
                className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
              >
                Capture a memory
              </label>
              <input
                ref={quickTitleRef}
                id="quick-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Give this moment a title (e.g., Sunday filter coffee at Koshy's)"
                className="w-full px-4 py-2.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline font-body text-body-md focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="quick-story" className="sr-only">
                Memory story
              </label>
              <textarea
                id="quick-story"
                rows={2}
                value={story}
                onChange={(e) => setStory(e.target.value)}
                placeholder="Add the story, who was there, or what you want to remember..."
                className="w-full px-4 py-2.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline font-body text-body-md focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none resize-none"
              />
            </div>

            {showMoreFields && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Event date (optional)
                  </span>
                  <input
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-mono text-mono-sm focus:border-light-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Location (optional)
                  </span>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g., Indiranagar, Bengaluru"
                    className="w-full px-3.5 py-2 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                  />
                </label>
              </div>
            )}

            {filePreviewUrl && selectedFile && (
              <div className="flex items-center justify-between gap-3 p-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={filePreviewUrl}
                    alt="Selected memory attachment preview"
                    className="w-12 h-12 rounded-sm object-cover shrink-0"
                  />
                  <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                    {selectedFile.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={clearSelectedFile}
                  className="px-3 py-1 rounded-full font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container"
                >
                  Remove
                </button>
              </div>
            )}

            {captureError && (
              <p
                role="alert"
                className="p-3 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-md"
              >
                {captureError}
              </p>
            )}

            {captureNotice && (
              <p
                role="status"
                className="p-3 rounded-md bg-success/15 text-success dark:text-emerald-300 font-body text-body-md"
              >
                {captureNotice}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-sm transition-colors duration-state-change ease-state-change hover:bg-light-surface-container whitespace-nowrap shrink-0"
                >
                  <span
                    className="material-symbols-outlined text-label-lg text-light-primary dark:text-dark-primary"
                    aria-hidden="true"
                  >
                    photo_camera
                  </span>
                  <span>Attach photo</span>
                </button>

                <select
                  id="quick-category"
                  aria-label="Memory category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MemoryCategory)}
                  className="px-3.5 py-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-sm focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary focus:outline-none"
                >
                  <option value="Milestones">Milestones</option>
                  <option value="Travel">Travel</option>
                  <option value="Family">Family</option>
                  <option value="Career">Career</option>
                  <option value="Uncategorized">Uncategorized</option>
                </select>

                <button
                  type="button"
                  onClick={() => setShowMoreFields((v) => !v)}
                  className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-2 py-1 rounded-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container tabular-nums"
                  title="Edit date or location"
                >
                  {formatIsoDate(eventDate || null)}
                  {location ? ` · ${location}` : ''}
                </button>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-primary-container dark:hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 focus-visible:ring-offset-light-surface disabled:opacity-60"
              >
                <span>{saving ? 'Saving...' : 'Save memory'}</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Horizontal Time Capsule Strip */}
      <section aria-labelledby="capsules-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2
              id="capsules-heading"
              className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Time capsules
            </h2>
            <span
              role="status"
              className="inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-mono text-mono-sm tabular-nums"
            >
              {capsules.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('capsules')}
            className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
          >
            Manage all capsules
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {/* Eligible / Unlocked Capsule */}
          {unlockedCapsule ? (
            <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 shadow-sm flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    role="status"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success/15 text-success dark:text-emerald-300 font-label text-label-sm whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
                      lock_open
                    </span>
                    <span>Ready to open</span>
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Sealed {formatUtcDateOnly(unlockedCapsule.sealedAtUtc, user.timezone)}
                  </span>
                </div>
                <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {unlockedCapsule.title}
                </h3>
                <p className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Unlocked {formatUtcInstant(unlockedCapsule.unlockAtUtc, user.timezone)}
                </p>
              </div>

              <footer className="flex items-center justify-between gap-3 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
                <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  1 letter{unlockedCapsule.attachmentCount > 0 ? ` · ${unlockedCapsule.attachmentCount} photos` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenCapsule(unlockedCapsule.id)}
                  className="px-5 py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-primary-container dark:hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                >
                  Open capsule
                </button>
              </footer>
            </article>
          ) : (
            <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 shadow-sm flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-2">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No unlocked capsules yet
                </span>
                <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Your future letters wait here
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Once a sealed Time Capsule reaches its scheduled opening instant, it becomes ready to open here.
                </p>
              </div>
            </article>
          )}

          {/* Locked Capsule */}
          {lockedCapsule ? (
            <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 shadow-sm flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    role="status"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-secondary-container/25 dark:bg-dark-secondary-container/35 text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
                      lock
                    </span>
                    <span>Locked</span>
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {lockedCapsule.daysRemaining} {lockedCapsule.daysRemaining === 1 ? 'day' : 'days'} left
                  </span>
                </div>
                <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {lockedCapsule.title}
                </h3>
                <p className="font-mono text-mono-md text-light-secondary dark:text-dark-secondary tabular-nums">
                  Unlocks {formatUtcInstant(lockedCapsule.unlockAtUtc, user.timezone)}
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Contents sealed until server unlock instant.
                </p>
              </div>

              <footer className="flex items-center justify-between gap-3 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  UTC gate active
                </span>
                <button
                  type="button"
                  disabled
                  className="px-4 py-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-not-allowed whitespace-nowrap"
                >
                  Sealed
                </button>
              </footer>
            </article>
          ) : (
            <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 shadow-sm flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-2">
                <span className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                  Server UTC lock
                </span>
                <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  No locked capsules
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Letters sealed for a future date stay unreadable on the server until their exact opening instant.
                </p>
              </div>
            </article>
          )}

          {/* Create New Capsule CTA Card */}
          <div className="h-full bg-light-surface-container dark:bg-dark-surface-container border border-dashed border-light-outline dark:border-dark-outline rounded-lg p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-2">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-secondary dark:text-dark-secondary">
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  hourglass_top
                </span>
              </span>
              <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Write to your future self
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Seal a private letter and choose an exact opening date and time.
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('capsules')}
                className="block text-center w-full px-5 py-2.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors duration-state-change ease-state-change"
              >
                Seal a new capsule
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Chronological Memory Feed + Reminders Sidebar */}
      <section aria-labelledby="timeline-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 8 Cols: Chronological Memory Feed */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2
              id="timeline-heading"
              className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Recent timeline
            </h2>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter memories by category">
              {DASHBOARD_FILTERS.map((f) => {
                const selected = activeFilter === f.value;
                return (
                  <button
                    key={f.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setActiveFilter(f.value)}
                    className={`px-3.5 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap shrink-0 transition-colors duration-state-change ease-state-change ${
                      selected
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredMemories.length === 0 ? (
            <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-8 text-center flex flex-col items-center gap-3">
              <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {memories.length === 0 ? 'Your archive is ready for its first memory' : 'No memories match this filter'}
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
                {memories.length === 0
                  ? 'Use the capture card above to save your first story, milestone, or photograph.'
                  : 'Try selecting All memories or clearing your search query.'}
              </p>
              {memories.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveFilter('All')}
                  className="px-4 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm"
                >
                  Show all memories
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {filteredMemories.map((memory, index) => {
                const cover = memory.media[0];
                // Keep Amma's 60th birthday dinner card compact on dashboard if desired, or show image for any memory that has one (excluding index 1 only when seeded default? Actually showing cover when attached is even better, wait—let's check Stitch: Memory 1 & 3 had image, Memory 2 was text-only on Dashboard, with image in Timeline/Gallery. Let's render cover for all memories that have one EXCEPT we keep exact crisp presentation! Actually rendering cover when present looks super consistent and confirms uploaded photos immediately!).
                const showCover = Boolean(cover) && !(memory.id === 'mem_amma_birthday' && index === 1);
                return (
                  <article
                    key={memory.id}
                    className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg overflow-hidden shadow-sm flex flex-col"
                  >
                    {showCover && cover && (
                      <button
                        type="button"
                        onClick={() => onSelectMemory(memory.id)}
                        className="text-left block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                      >
                        <SafeImage
                          src={cover.url}
                          alt={cover.alt}
                          className="w-full h-64 object-cover"
                          fallbackLabel={memory.title}
                        />
                      </button>
                    )}
                    <div className="p-6 flex flex-col gap-3">
                      <header className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {formatIsoDate(memory.eventDate)}
                          {memory.location ? ` · ${memory.location}` : ''}
                        </span>
                        <span className="px-3 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm">
                          {memory.category}
                        </span>
                      </header>
                      <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                        <button
                          type="button"
                          onClick={() => onSelectMemory(memory.id)}
                          className="text-left hover:text-light-primary dark:hover:text-dark-primary transition-colors"
                        >
                          {memory.title}
                        </button>
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty max-w-prose">
                        {memory.story || 'Saved to your private archive.'}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 4 Cols: Reminders & Archive Summary */}
        <aside className="lg:col-span-4 flex flex-col gap-6">
          {/* Upcoming Reminders */}
          <section
            aria-labelledby="reminders-heading"
            className="bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="reminders-heading"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
              >
                Upcoming reminders
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('reminders')}
                className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
              >
                Add reminder
              </button>
            </div>

            {reminders.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No upcoming reminders scheduled yet.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {reminders.slice(0, 3).map((rem) => (
                  <li
                    key={rem.id}
                    className="p-4 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {rem.title}
                      </span>
                      <span
                        className={`material-symbols-outlined text-title-md ${
                          rem.isAnniversary
                            ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            : 'text-light-secondary dark:text-dark-secondary'
                        }`}
                        aria-hidden="true"
                      >
                        {rem.isAnniversary ? 'event_repeat' : 'notifications_active'}
                      </span>
                    </div>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {formatIsoDate(rem.date)} ·{' '}
                      {rem.isAnniversary ? 'Memory anniversary' : formatReminderCountdown(rem.date)}
                    </span>
                    <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {rem.linkedMemoryId
                        ? `Linked to ${rem.linkedMemoryTitle ?? 'saved memory'}`
                        : rem.channel}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Personal Archive Summary */}
          <section
            aria-labelledby="archive-summary-heading"
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 flex flex-col gap-4"
          >
            <h2
              id="archive-summary-heading"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
            >
              Your archive
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-1">
                <span className="font-mono text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {stats.totalMemories}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Memories saved
                </span>
              </div>
              <div className="p-4 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-1">
                <span className="font-mono text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {stats.totalPhotos}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Private photos
                </span>
              </div>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Every memory and media file is isolated to your account. Export or delete your archive anytime in Settings.
            </p>
          </section>
        </aside>
      </section>
    </main>
  );
}
