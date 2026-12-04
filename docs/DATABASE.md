# LifeVault — Database Design (MongoDB / Mongoose)

All tenant-owned collections include `ownerId` (string ID matching `User._id`, e.g. `usr_...`) and enforce owner filtering in the repository layer.

## Collections

### 1. `users`
- `_id`: String (`usr_<uuid>`)
- `name`: String (2–80, trimmed)
- `email`: String (unique, lowercase, trimmed)
- `passwordHash`: String (scrypt hex, `select: false`)
- `passwordSalt`: String (hex, `select: false`)
- `role`: Enum `['user', 'support', 'admin']` (default `'user'`)
- `status`: Enum `['active', 'suspended', 'deletion_pending']` (default `'active'`)
- `statusReason`: String (optional)
- `avatarUrl`: String
- `timezone`: Enum `['Asia/Kolkata', 'UTC']`
- `language`: Enum `['en-IN', 'en-US']`
- `theme`: Enum `['light', 'dark']`
- `notifyEmailReminders`, `notifyCapsuleUnlock`, `autoAnniversaryReminders`: Boolean
- `storageQuotaBytes`: Number (default 100 MB)
- `createdAt`, `updatedAt`: Date
- Indexes: `{ email: 1 }` (unique), `{ status: 1 }`

### 2. `sessions`
- `_id`: String (`ses_<uuid>`)
- `userId`: String (indexed)
- `expiresAt`: Date (TTL index `{ expiresAt: 1 }, expireAfterSeconds: 0`)
- `revokedAt`: Date | null
- `createdAt`: Date

### 3. `password_reset_tokens`
- `_id`: String (`prt_<uuid>`)
- `userId`: String (indexed)
- `tokenHash`: String (SHA-256 of raw token, unique)
- `expiresAt`: Date (TTL index)
- `usedAt`: Date | null
- `createdAt`: Date

### 4. `memories`
- `_id`: String (`mem_<uuid>`)
- `ownerId`: String (indexed, required)
- `title`: String (1–180)
- `story`: String (0–10,000)
- `eventDate`: String | null (`YYYY-MM-DD`)
- `location`: String (0–120)
- `category`: Enum `['Milestones', 'Travel', 'Family', 'Career', 'Uncategorized']`
- `version`: Number (optimistic concurrency, starts at 1)
- `createdAt`, `updatedAt`: Date
- Indexes: `{ ownerId: 1, eventDate: -1, createdAt: -1 }`, `{ ownerId: 1, category: 1 }`

### 5. `media_assets`
- `_id`: String (`med_<uuid>`)
- `ownerId`: String (indexed, required)
- `parentType`: Enum `['memory', 'capsule']`
- `parentId`: String (indexed)
- `kind`: Enum `['local', 'external']`
- `objectKey`: String | null (opaque path `<ownerId>/<uuid>.<ext>`)
- `externalUrl`: String | null
- `alt`: String
- `mimeType`: String (`image/jpeg`, `image/png`, `image/webp`)
- `sizeBytes`: Number
- `createdAt`: Date
- Indexes: `{ ownerId: 1, parentType: 1, parentId: 1 }`

### 6. `time_capsules`
- `_id`: String (`cap_<uuid>`)
- `ownerId`: String (indexed, required)
- `title`: String (1–160)
- `letter`: String (1–20,000, excluded from summary projections)
- `sealedAtUtc`: Date
- `unlockAtUtc`: Date (authoritative UTC instant)
- `timezone`: Enum `['IST', 'UTC']`
- `unlockNotifiedAt`: Date | null
- `createdAt`, `updatedAt`: Date
- Indexes: `{ ownerId: 1, unlockAtUtc: 1 }`, `{ unlockAtUtc: 1, unlockNotifiedAt: 1 }`

### 7. `reminders`
- `_id`: String (`rem_<uuid>`)
- `ownerId`: String (indexed, required)
- `title`: String (1–160)
- `date`: String (`YYYY-MM-DD`)
- `time`: String (`HH:mm`)
- `timezone`: Enum `['IST', 'UTC']`
- `nextOccurrenceUtc`: Date (indexed)
- `channel`: Enum `['Email & in-app notification', 'Email only', 'In-app only']`
- `linkedMemoryId`: String | null
- `isAnniversary`: Boolean
- `status`: Enum `['active', 'due', 'dispatched', 'dismissed']`
- `createdAt`, `updatedAt`: Date
- Indexes: `{ ownerId: 1, status: 1, date: 1 }`, `{ status: 1, nextOccurrenceUtc: 1 }`

### 8. `notification_jobs`
- `_id`: String (`ntf_<uuid>`)
- `ownerId`: String (indexed)
- `sourceType`: Enum `['reminder', 'capsule_unlock', 'anniversary']`
- `sourceId`: String
- `channel`: Enum `['email', 'in_app']`
- `dedupKey`: String (unique index — guarantees at-most-once logical notification per event+channel)
- `status`: Enum `['queued', 'processing', 'delivered', 'suppressed', 'failed', 'dead_letter']`
- `attempts`: Number
- `maxAttempts`: Number (default 3)
- `nextAttemptAt`: Date
- `lastError`: String | null
- `createdAt`, `updatedAt`: Date
- Indexes: `{ dedupKey: 1 }` (unique), `{ status: 1, nextAttemptAt: 1 }`

### 9. `idempotency_keys`
- `_id`: String (`idm_<uuid>`)
- `ownerId`: String
- `endpoint`: String
- `key`: String
- `resourceId`: String
- `expiresAt`: Date (TTL 24h)
- Indexes: `{ ownerId: 1, endpoint: 1, key: 1 }` (unique)

### 10. `audit_events` (Append-only, Platform Collection)
- `_id`: String (`aud_<uuid>`)
- `actorId`: String
- `actorRole`: String
- `action`: String
- `targetType`: String
- `targetId`: String
- `outcome`: Enum `['success', 'denied', 'error']`
- `reason`: String (optional)
- `correlationId`: String (optional)
- `timestampUtc`: Date
- Never stores memory bodies, capsule letters, passwords, or session secrets.
- Indexes: `{ timestampUtc: -1 }`, `{ actorId: 1, timestampUtc: -1 }`
