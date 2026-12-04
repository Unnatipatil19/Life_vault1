import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createTestHarness, type TestContextHandle } from '../fixtures/testHarness.ts';

const VALID_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89,
]);

describe('LifeVault Backend API & Security Integration Tests', () => {
  let ctx: TestContextHandle;
  let userAToken = '';
  let userAId = '';
  let userBToken = '';
  let userBId = '';

  before(async () => {
    ctx = await createTestHarness();
  });

  after(async () => {
    await ctx.teardown();
  });

  it('reports healthy database connection on GET /api/health', async () => {
    const res = await ctx.request('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.ok, true);
    assert.equal(res.data.dbConnected, true);
  });

  it('registers users, prevents duplicate email enumeration, logs in, and invalidates token on logout', async () => {
    const regA = await ctx.request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Aanya Deshmukh', email: 'aanya@example.com', password: 'StrongPassword1!' },
    });
    assert.equal(regA.status, 201);
    assert.ok(typeof regA.data.token === 'string');
    userAToken = regA.data.token as string;
    userAId = (regA.data.user as { id: string }).id;

    // Duplicate registration returns safe 409
    const dup = await ctx.request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Aanya Clone', email: 'AANYA@example.com', password: 'StrongPassword1!' },
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.data.error, 'EMAIL_EXISTS');

    // Register User B
    const regB = await ctx.request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Meera Nair', email: 'meera@example.com', password: 'StrongPassword2!' },
    });
    assert.equal(regB.status, 201);
    userBToken = regB.data.token as string;
    userBId = (regB.data.user as { id: string }).id;

    // Wrong password returns generic 401
    const badLogin = await ctx.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'aanya@example.com', password: 'WrongPassword!' },
    });
    assert.equal(badLogin.status, 401);
    assert.equal(badLogin.data.error, 'INVALID_CREDENTIALS');

    // Logout invalidates session token immediately
    const loginTemp = await ctx.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'aanya@example.com', password: 'StrongPassword1!' },
    });
    assert.equal(loginTemp.status, 200);
    const tempToken = loginTemp.data.token as string;

    const logoutRes = await ctx.request('/api/auth/logout', {
      method: 'POST',
      token: tempToken,
    });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await ctx.request('/api/auth/me', { token: tempToken });
    assert.equal(afterLogout.status, 401);
  });

  it('supports single-use password recovery flow without email enumeration', async () => {
    const unknownReset = await ctx.request('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'nobody@example.com' },
    });
    assert.equal(unknownReset.status, 200);
    assert.equal(unknownReset.data.resetTokenForDev, undefined);

    const forgot = await ctx.request('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'meera@example.com' },
    });
    assert.equal(forgot.status, 200);
    const resetToken = forgot.data.resetTokenForDev as string;
    assert.ok(resetToken);

    const resetOk = await ctx.request('/api/auth/reset-password', {
      method: 'POST',
      body: { token: resetToken, newPassword: 'NewStrongPassword2!' },
    });
    assert.equal(resetOk.status, 200);

    // Token cannot be reused
    const reuse = await ctx.request('/api/auth/reset-password', {
      method: 'POST',
      body: { token: resetToken, newPassword: 'AnotherPassword3!' },
    });
    assert.equal(reuse.status, 400);

    // Re-login with new password
    const relogin = await ctx.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'meera@example.com', password: 'NewStrongPassword2!' },
    });
    assert.equal(relogin.status, 200);
    userBToken = relogin.data.token as string;
  });

  it('enforces tenant isolation (ARCH-01, ARCH-02), idempotency, and version conflicts on memories', async () => {
    // Client attempts to spoof ownerId -> ignored; owned by User A
    const created = await ctx.request('/api/memories', {
      method: 'POST',
      token: userAToken,
      headers: { 'X-Idempotency-Key': 'mem-idem-1' },
      body: {
        ownerId: userBId,
        title: 'Convocation Day',
        story: 'Graduated with honours.',
        eventDate: '2026-06-15',
        location: 'Pune',
        category: 'Milestones',
      },
    });
    assert.equal(created.status, 201);
    const mem = created.data.memory as { id: string; ownerId: string; version: number };
    assert.equal(mem.ownerId, userAId);
    assert.equal(mem.version, 1);

    // Retry with same idempotency key returns existing resource without duplicate
    const retry = await ctx.request('/api/memories', {
      method: 'POST',
      token: userAToken,
      headers: { 'X-Idempotency-Key': 'mem-idem-1' },
      body: {
        title: 'Convocation Day',
        story: 'Graduated with honours.',
        eventDate: '2026-06-15',
        location: 'Pune',
        category: 'Milestones',
      },
    });
    assert.equal(retry.status, 200);
    assert.equal((retry.data.memory as { id: string }).id, mem.id);
    assert.equal(retry.data.deduplicated, true);

    // Cross-account read, update, delete by User B are denied/isolated (ARCH-01)
    const crossGet = await ctx.request(`/api/memories/${mem.id}`, { token: userBToken });
    assert.equal(crossGet.status, 404);

    const crossPut = await ctx.request(`/api/memories/${mem.id}`, {
      method: 'PUT',
      token: userBToken,
      body: { title: 'Hacked', story: 'x', eventDate: null, location: '', category: 'Milestones' },
    });
    assert.equal(crossPut.status, 404);

    await ctx.request(`/api/memories/${mem.id}`, { method: 'DELETE', token: userBToken });
    const stillExists = await ctx.request(`/api/memories/${mem.id}`, { token: userAToken });
    assert.equal(stillExists.status, 200);

    // Optimistic concurrency: update succeeds -> v2, stale v1 update -> 409 VERSION_CONFLICT
    const updateOk = await ctx.request(`/api/memories/${mem.id}`, {
      method: 'PUT',
      token: userAToken,
      body: {
        title: 'Convocation Day Updated',
        story: 'Graduated with honours and applause.',
        eventDate: '2026-06-15',
        location: 'Pune',
        category: 'Milestones',
        version: 1,
      },
    });
    assert.equal(updateOk.status, 200);
    assert.equal((updateOk.data.memory as { version: number }).version, 2);

    const staleUpdate = await ctx.request(`/api/memories/${mem.id}`, {
      method: 'PUT',
      token: userAToken,
      body: {
        title: 'Stale Overwrite',
        story: 'Should conflict',
        eventDate: '2026-06-15',
        location: 'Pune',
        category: 'Milestones',
        version: 1,
      },
    });
    assert.equal(staleUpdate.status, 409);
    assert.equal(staleUpdate.data.error, 'VERSION_CONFLICT');
  });

  it('validates media signatures, isolates media delivery, and rejects tampered signed URLs (ARCH-06)', async () => {
    const memRes = await ctx.request('/api/memories', {
      method: 'POST',
      token: userAToken,
      body: { title: 'Photo Memory', category: 'Travel' },
    });
    const memId = (memRes.data.memory as { id: string }).id;

    // Spoofed PNG rejected
    const badForm = new FormData();
    badForm.append('file', new Blob(['not a png'], { type: 'image/png' }), 'fake.png');
    badForm.append('parentType', 'memory');
    badForm.append('parentId', memId);
    const badUpload = await ctx.request('/api/media/upload', {
      method: 'POST',
      token: userAToken,
      formData: badForm,
    });
    assert.equal(badUpload.status, 400);
    assert.equal(badUpload.data.error, 'UNSUPPORTED_TYPE');

    // Valid PNG accepted
    const okForm = new FormData();
    okForm.append('file', new Blob([VALID_PNG_BYTES], { type: 'image/png' }), 'photo.png');
    okForm.append('parentType', 'memory');
    okForm.append('parentId', memId);
    const okUpload = await ctx.request('/api/media/upload', {
      method: 'POST',
      token: userAToken,
      formData: okForm,
    });
    assert.equal(okUpload.status, 201);
    const media = okUpload.data.media as { id: string; url: string };

    // Signed URL works
    const fetchSigned = await ctx.request(media.url);
    assert.equal(fetchSigned.status, 200);

    // Tampered signature rejected
    const tamperedUrl = media.url.slice(0, -2) + (media.url.endsWith('aa') ? 'bb' : 'aa');
    const fetchTampered = await ctx.request(tamperedUrl);
    assert.equal(fetchTampered.status, 403);

    // Cross-user Bearer fetch rejected
    const crossMedia = await ctx.request(`/api/media/${media.id}`, { token: userBToken });
    assert.equal(crossMedia.status, 404);
  });

  it('enforces server-authoritative UTC Time Capsule lock on API, media, and export (ARCH-03, ARCH-04)', async () => {
    // Reject past date
    const pastCap = await ctx.request('/api/capsules', {
      method: 'POST',
      token: userAToken,
      body: {
        title: 'Past Capsule',
        letter: 'Should not seal',
        unlockDate: '2020-01-01',
        unlockTime: '09:00',
        timezone: 'IST',
      },
    });
    assert.equal(pastCap.status, 400);
    assert.equal(pastCap.data.error, 'UNLOCK_MUST_BE_FUTURE');

    // Create future capsule
    const futureCap = await ctx.request('/api/capsules', {
      method: 'POST',
      token: userAToken,
      headers: { 'X-Idempotency-Key': 'cap-idem-1' },
      body: {
        title: 'Locked Letter 2030',
        letter: 'TOP_SECRET_FUTURE_LETTER_CONTENT',
        unlockDate: '2030-05-01',
        unlockTime: '09:00',
        timezone: 'IST',
      },
    });
    assert.equal(futureCap.status, 201);
    const capId = (futureCap.data.capsule as { id: string }).id;

    // Attach media to locked capsule
    const capForm = new FormData();
    capForm.append('file', new Blob([VALID_PNG_BYTES], { type: 'image/png' }), 'capsule.png');
    capForm.append('parentType', 'capsule');
    capForm.append('parentId', capId);
    const capMediaRes = await ctx.request('/api/media/upload', {
      method: 'POST',
      token: userAToken,
      formData: capForm,
    });
    assert.equal(capMediaRes.status, 201);
    const capMedia = capMediaRes.data.media as { id: string; url: string };

    // List capsules never exposes letter or media URLs
    const listCaps = await ctx.request('/api/capsules', { token: userAToken });
    assert.equal(listCaps.status, 200);
    const serializedList = JSON.stringify(listCaps.data);
    assert.equal(serializedList.includes('TOP_SECRET_FUTURE_LETTER_CONTENT'), false);

    // Pre-unlock open returns 403 CAPSULE_LOCKED
    const openLocked = await ctx.request(`/api/capsules/${capId}`, { token: userAToken });
    assert.equal(openLocked.status, 403);
    assert.equal(openLocked.data.error, 'CAPSULE_LOCKED');

    // Pre-unlock capsule media returns 403 CAPSULE_LOCKED (both Bearer and signed URL)
    const mediaLockedBearer = await ctx.request(`/api/media/${capMedia.id}`, { token: userAToken });
    assert.equal(mediaLockedBearer.status, 403);
    assert.equal(mediaLockedBearer.data.error, 'CAPSULE_LOCKED');

    const mediaLockedSigned = await ctx.request(capMedia.url);
    assert.equal(mediaLockedSigned.status, 403);

    // Archive export must NOT include locked capsule letter
    const exportRes = await ctx.request('/api/account/export', { token: userAToken });
    assert.equal(exportRes.status, 200);
    assert.equal(JSON.stringify(exportRes.data).includes('TOP_SECRET_FUTURE_LETTER_CONTENT'), false);

    // Simulate time passing past unlockAtUtc directly in DB to verify ARCH-04 read-time unlock without scheduler
    const { TimeCapsuleModel } = await import('../../server/models/TimeCapsule.ts');
    await TimeCapsuleModel.updateOne(
      { _id: capId },
      { $set: { unlockAtUtc: new Date(Date.now() - 1000) } },
    ).exec();

    const openUnlocked = await ctx.request(`/api/capsules/${capId}`, { token: userAToken });
    assert.equal(openUnlocked.status, 200);
    assert.equal(
      (openUnlocked.data.capsule as { letter: string }).letter,
      'TOP_SECRET_FUTURE_LETTER_CONTENT',
    );

    const mediaUnlocked = await ctx.request(capMedia.url);
    assert.equal(mediaUnlocked.status, 200);
  });

  it('deduplicates notification jobs and handles provider retries + DLQ (ARCH-05, ARCH-07)', async () => {
    const { ReminderModel } = await import('../../server/models/Reminder.ts');
    const { NotificationJobModel } = await import('../../server/models/NotificationJob.ts');
    const { runNotificationCycle } = await import('../../server/jobs/notificationWorker.ts');

    const remRes = await ctx.request('/api/reminders', {
      method: 'POST',
      token: userAToken,
      body: {
        title: 'Due Milestone Reminder',
        date: '2026-12-04',
        time: '09:00',
        timezone: 'IST',
        channel: 'Email & in-app notification',
      },
    });
    assert.equal(remRes.status, 201);
    const remId = (remRes.data.reminder as { id: string }).id;

    // Force reminder due in the past
    await ReminderModel.updateOne(
      { _id: remId },
      { $set: { nextOccurrenceUtc: new Date(Date.now() - 5000) } },
    ).exec();

    // Failing provider triggers retry, then dead_letter after maxAttempts
    let sendCalls = 0;
    const failingProvider = {
      async send() {
        sendCalls += 1;
        throw new Error('SMTP_TIMEOUT');
      },
    };

    const cycle1 = await runNotificationCycle(failingProvider, new Date());
    assert.equal(cycle1.enqueuedReminders, 2); // email + in_app
    assert.equal(cycle1.enqueuedCapsules, 2); // unlocked capsule email + in_app
    assert.equal(cycle1.retried, 2);
    assert.equal(sendCalls, 2);

    // Running enqueue again never duplicates jobs (ARCH-05)
    const cycle2 = await runNotificationCycle(failingProvider, new Date());
    assert.equal(cycle2.enqueuedReminders, 0);
    assert.equal(cycle2.enqueuedCapsules, 0);

    // Simulate backoff elapsed for remaining attempts to hit dead_letter
    for (let i = 0; i < 2; i++) {
      await NotificationJobModel.updateMany(
        { sourceId: remId, channel: 'email', status: 'failed' },
        { $set: { nextAttemptAt: new Date(Date.now() - 1000) } },
      ).exec();
      await runNotificationCycle(failingProvider, new Date());
    }

    const emailJobs = await NotificationJobModel.find({ sourceId: remId, channel: 'email' }).lean().exec();
    assert.equal(emailJobs.length, 1);
    assert.equal(emailJobs[0].status, 'dead_letter');
    assert.equal(emailJobs[0].attempts, 3);
  });

  it('enforces RBAC on admin/support endpoints, revokes sessions on suspend, and cascades account deletion (ARCH-09)', async () => {
    // Normal user denied admin & support routes
    const userAdminRes = await ctx.request('/api/admin/health', { token: userAToken });
    assert.equal(userAdminRes.status, 403);

    const userSupportRes = await ctx.request(`/api/support/users/${userBId}`, { token: userAToken });
    assert.equal(userSupportRes.status, 403);

    // Promote a test admin & support user directly in DB
    const { UserModel } = await import('../../server/models/User.ts');
    const adminReg = await ctx.request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Ops Admin', email: 'admin@lifevault.in', password: 'AdminPassword1!' },
    });
    const adminId = (adminReg.data.user as { id: string }).id;
    const adminToken = adminReg.data.token as string;
    await UserModel.updateOne({ _id: adminId }, { $set: { role: 'admin' } }).exec();

    const adminHealth = await ctx.request('/api/admin/health', { token: adminToken });
    assert.equal(adminHealth.status, 200);
    assert.equal(adminHealth.data.ok, true);

    // Support metadata returns operational metadata only, zero private memory content
    const supportMeta = await ctx.request(`/api/support/users/${userAToken ? userAId : ''}`, {
      token: adminToken,
    });
    assert.equal(supportMeta.status, 200);
    assert.equal(supportMeta.data.memories, undefined);

    // Suspend User B -> immediately revokes User B's session
    const suspend = await ctx.request(`/api/admin/users/${userBId}/suspend`, {
      method: 'POST',
      token: adminToken,
      body: { reason: 'Automated security test suspension' },
    });
    assert.equal(suspend.status, 200);

    const userBBlocked = await ctx.request('/api/memories', { token: userBToken });
    assert.equal(userBBlocked.status, 401);

    // Audit trail contains suspension event
    const auditRes = await ctx.request('/api/admin/audit-events', { token: adminToken });
    assert.equal(auditRes.status, 200);
    const events = auditRes.data.events as Array<{ action: string; targetId: string }>;
    assert.ok(events.some((e) => e.action === 'account_suspended' && e.targetId === userBId));

    // User A deletes own account with explicit confirmation
    const delFail = await ctx.request('/api/account', {
      method: 'DELETE',
      token: userAToken,
      body: { confirm: false },
    });
    assert.equal(delFail.status, 400);

    const delOk = await ctx.request('/api/account', {
      method: 'DELETE',
      token: userAToken,
      body: { confirm: true },
    });
    assert.equal(delOk.status, 200);

    const userAGone = await ctx.request('/api/auth/me', { token: userAToken });
    assert.equal(userAGone.status, 401);
  });

  it('seeds demo archive idempotently and enforces capsule gate on seeded capsules', async () => {
    const { seedDemoArchiveIfEnabled } = await import('../../server/services/seedService.ts');
    await seedDemoArchiveIfEnabled();
    await seedDemoArchiveIfEnabled(); // idempotent second call

    const demoRes = await ctx.request('/api/auth/demo', { method: 'POST' });
    assert.equal(demoRes.status, 200);
    const demoToken = demoRes.data.token as string;
    assert.equal((demoRes.data.stats as { totalMemories: number }).totalMemories, 6);

    const unlockedRes = await ctx.request('/api/capsules/cap_bengaluru_first_year', {
      token: demoToken,
    });
    assert.equal(unlockedRes.status, 200);

    const lockedRes = await ctx.request('/api/capsules/cap_35_self', { token: demoToken });
    assert.equal(lockedRes.status, 403);
    assert.equal(lockedRes.data.error, 'CAPSULE_LOCKED');
  });
});
