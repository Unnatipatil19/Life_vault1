import { useRef, useState } from 'react';
import { ApiError, api } from '../lib/api.ts';
import { formatIsoDate } from '../lib/format.ts';
import type { ArchiveStats, Memory, Reminder, ReminderChannel, UserProfile } from '../types.ts';

interface RemindersViewProps {
  user: UserProfile;
  reminders: Reminder[];
  memories: Memory[];
  onReminderCreated: (reminder: Reminder, stats: ArchiveStats) => void;
  onReminderDismissed: (reminderId: string, stats: ArchiveStats) => void;
  onSelectMemory: (memoryId: string) => void;
}

export function RemindersView({
  user,
  reminders,
  memories,
  onReminderCreated,
  onReminderDismissed,
  onSelectMemory,
}: RemindersViewProps) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('2027-01-15');
  const [channel, setChannel] = useState<ReminderChannel>('Email & in-app notification');
  const [linkedMemoryId, setLinkedMemoryId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingKeyRef = useRef<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !date) {
      setError('Please enter an event title and date.');
      return;
    }

    setSaving(true);
    const idempKey = pendingKeyRef.current ?? crypto.randomUUID();
    pendingKeyRef.current = idempKey;

    try {
      const res = await api.createReminder(
        {
          title: title.trim(),
          date,
          time: '09:00',
          timezone: user.timezone === 'UTC' ? 'UTC' : 'IST',
          channel,
          linkedMemoryId: linkedMemoryId || undefined,
          isAnniversary: Boolean(linkedMemoryId),
        },
        idempKey,
      );
      onReminderCreated(res.reminder, res.stats);
      pendingKeyRef.current = null;
      setTitle('');
      setLinkedMemoryId('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save reminder. Please retry.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDismiss(id: string) {
    try {
      const res = await api.dismissReminder(id);
      onReminderDismissed(id, res.stats);
    } catch {
      setError('Could not dismiss reminder right now.');
    }
  }

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left 7 Cols: Scheduled Reminders */}
      <section className="lg:col-span-7 flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface">
            Reminders
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose">
            Important dates and memory anniversaries scheduled in your local timezone with reliable delivery.
          </p>
        </div>

        {reminders.length === 0 ? (
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-8 text-center flex flex-col gap-2">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              No active reminders
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Add an important date, family milestone, or memory anniversary using the form.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-4">
            {reminders.map((rem) => (
              <li
                key={rem.id}
                className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 shadow-sm flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex flex-col gap-1">
                  <span className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                    {rem.title}
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {formatIsoDate(rem.date)} · {rem.time} {rem.timezone}
                  </span>
                  {rem.linkedMemoryId ? (
                    <button
                      type="button"
                      onClick={() => onSelectMemory(rem.linkedMemoryId!)}
                      className="text-left font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                    >
                      Linked to {rem.linkedMemoryTitle ?? 'saved memory'}
                    </button>
                  ) : (
                    <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {rem.channel}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDismiss(rem.id)}
                  className="px-4 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                >
                  Dismiss
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Right 5 Cols: Add Reminder Form */}
      <aside className="lg:col-span-5">
        <form
          onSubmit={handleSubmit}
          className="bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 flex flex-col gap-4"
        >
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Add a reminder
          </h2>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
              Event or milestone
            </span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Amma's birthday"
              className="w-full px-4 py-2.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">Date</span>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-4 py-2.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
              Delivery channel
            </span>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as ReminderChannel)}
              className="w-full px-4 py-2.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary focus:outline-none"
            >
              <option value="Email & in-app notification">Email &amp; in-app notification</option>
              <option value="Email only">Email only</option>
              <option value="In-app only">In-app only</option>
            </select>
          </label>

          {memories.length > 0 && (
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Link to memory (optional)
              </span>
              <select
                value={linkedMemoryId}
                onChange={(e) => setLinkedMemoryId(e.target.value)}
                className="w-full px-4 py-2.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary focus:outline-none"
              >
                <option value="">Standalone reminder</option>
                {memories.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({formatIsoDate(m.eventDate)})
                  </option>
                ))}
              </select>
            </label>
          )}

          {error && (
            <div role="alert" className="p-3 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-md">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full px-6 py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save reminder'}
          </button>
        </form>
      </aside>
    </main>
  );
}
