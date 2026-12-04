# LifeVault — Project Context

## Overview
- **Project Name**: LifeVault
- **Purpose**: A private, personal memory archive combining a digital diary, chronological timeline, searchable media gallery, important-date reminders, and server-enforced future Time Capsules.
- **Target Users**: Individual account holders (students, working professionals, travellers, milestone-oriented individuals) in India (English-first MVP, IST & UTC support). Secondary users: restricted internal Support and Admin/Operations operators.
- **Scope Boundary (MVP)**: Single-owner accounts only (`tenantId = ownerId`). No public sharing, social feeds, family vaults, AI tagging, payments, or native mobile apps.

## Core Modules
1. **Identity & Policy**: Registration, login, session lifecycle, password recovery (P1), owner-scoped authorization, role checks (`user`, `support`, `admin`).
2. **Account & Profile**: Profile view/update, timezone (`Asia/Kolkata`, `UTC`), language, theme, notification preferences, archive export, and account deletion.
3. **Memories & Timeline**: Owner-scoped Memory CRUD, optimistic concurrency (`version`), categories, search/filters, chronological sorting (undated fallback).
4. **Media & Gallery**: Image upload validation (MIME + magic bytes + size limit), private object storage adapter, short-lived HMAC-signed URL delivery, owner-scoped gallery.
5. **Time Capsules**: Future-dated letters and optional media sealed behind a strict server-authoritative UTC unlock gate.
6. **Reminders & Async Worker**: Important-date and memory-anniversary reminders, durable notification job queue, bounded retries, DLQ, and idempotent dispatch.
7. **Admin, Operations & Audit**: Service health, operational metrics, append-only `AuditEvent` records (without private content), and audited account suspension/reinstatement.

## Technology Stack
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4 (served by Express in dev/prod).
- **Backend**: Node.js, Express 4, TypeScript (`tsx`), Modular Monolith + separate/embedded async Worker.
- **Database**: MongoDB with Mongoose ODM (single shared schema, tenant/owner-scoped repositories).
- **Media Storage**: Private object storage abstraction (`LocalObjectStorage` adapter for dev/self-hosted; cloud bucket adapter interface for production).
- **Authentication**: Scrypt password hashing (per-user salt) + HMAC-signed opaque Bearer session tokens backed by MongoDB `Session` records (revocable, expiring).

## Current Implementation Status
- **Phase**: Production-oriented modular monolith implemented with MongoDB/Mongoose, layered architecture, private object storage adapter, durable notification worker, and automated unit/integration tests.
- **Compatibility Constraint**: Frontend (`src/lib/api.ts`) calls `/api/...` routes and reads `{ error, message }`. Backend preserves `/api/...` endpoints and response shapes.
