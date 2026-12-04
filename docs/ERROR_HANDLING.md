# LifeVault — Error Handling

## Standard Error Response Format
Every error response is emitted by centralized Express error middleware (`server/middlewares/errorHandler.ts`) using a consistent JSON shape compatible with both standard API consumers and `src/lib/api.ts`:

```json
{
  "success": false,
  "error": "VALIDATION_ERROR",
  "code": "VALIDATION_ERROR",
  "message": "Human-readable safe error message",
  "errors": [{ "field": "title", "message": "Title is required" }],
  "requestId": "req-uuid"
}
```

For `CAPSULE_LOCKED` (`403`) and `VERSION_CONFLICT` (`409`), domain context fields (`unlockAtUtc`, `serverTimeUtc`, or `current`) are preserved on the JSON body for frontend handling.

## Error Classes
- `AppError(statusCode, code, message, extra?)` base operational error.
- `ValidationError` (`400`)
- `UnauthorizedError` (`401`)
- `ForbiddenError` (`403`)
- `NotFoundError` (`404`)
- `ConflictError` (`409`)
- `RateLimitError` (`429`)

## Production Safety
- Unknown/unhandled errors return `500 INTERNAL_ERROR` with a generic message.
- Stack traces and internal DB/driver errors are logged with `requestId` and never sent in HTTP responses.
- Invalid JSON payloads (`SyntaxError` from `express.json`) return `400 INVALID_JSON`.
- Multer upload errors (`LIMIT_FILE_SIZE`, etc.) map cleanly to `400 FILE_TOO_LARGE` / `UPLOAD_ERROR`.
