# LifeVault — Input Validation Rules

All untrusted request bodies, params, and query strings are validated in `server/validators/` before reaching controllers/services.

## Auth & Profile
- `name`: string, trimmed, 2–80 chars.
- `email`: string, trimmed, lowercase, valid email regex, max 254 chars.
- `password`: string, 8–128 chars.
- `timezone`: `'Asia/Kolkata' | 'UTC'`.
- `language`: `'en-IN' | 'en-US'`.
- `theme`: `'light' | 'dark'`.
- Booleans (`notifyEmailReminders`, `notifyCapsuleUnlock`, `autoAnniversaryReminders`): strict `boolean`.

## Memories & Search
- `title`: required string, trimmed, 1–180 chars.
- `story`: optional string, max 10,000 chars.
- `eventDate`: `null` | `''` | valid calendar `YYYY-MM-DD` (rejects invalid dates like `2026-02-30`).
- `location`: optional string, max 120 chars.
- `category`: `'Milestones' | 'Travel' | 'Family' | 'Career' | 'Uncategorized'`.
- `version`: optional positive integer (for optimistic concurrency).
- Search filters: `from`/`to` valid `YYYY-MM-DD` with `from <= to`; `page` integer >= 1; `limit` integer 1–100.

## Media Upload
- `file`: required multipart file, max 5 MB (`5 * 1024 * 1024` bytes).
- MIME + magic-byte signature: `image/jpeg`, `image/png`, `image/webp`.
- `parentType`: `'memory' | 'capsule'`.
- `parentId`: required non-empty string ID.
- `alt`: optional string, max 200 chars.

## Time Capsules
- `title`: required string, trimmed, 1–160 chars.
- `letter`: required string, trimmed, 1–20,000 chars.
- `unlockDate`: required valid `YYYY-MM-DD`.
- `unlockTime`: optional `HH:MM` (00:00–23:59, default `09:00`).
- `timezone`: `'IST' | 'UTC'` (default `'IST'`).
- Business rule: converted `unlockAtUtc` must be strictly in the future (`> Date.now()`).

## Reminders
- `title`: required string, trimmed, 1–160 chars.
- `date`: required valid `YYYY-MM-DD`.
- `time`: optional `HH:MM` (default `'09:00'`).
- `timezone`: `'IST' | 'UTC'`.
- `channel`: `'Email & in-app notification' | 'Email only' | 'In-app only'`.
- `linkedMemoryId`: optional string (must belong to authenticated owner if provided).

## Admin / Support
- `reason`: required string, trimmed, 3–300 chars for account suspension/reinstatement.
