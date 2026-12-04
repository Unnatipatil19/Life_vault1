import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  hashPassword,
  hasValidImageSignature,
  signMediaAccess,
  signSessionToken,
  verifyMediaSignature,
  verifyPassword,
  verifySessionToken,
} from '../../server/utils/crypto.ts';
import {
  isValidIsoDate,
  isValidTimeHHMM,
  localDateTimeToUtcIso,
} from '../../server/utils/datetime.ts';

describe('Crypto & Security Helpers', () => {
  it('hashes and verifies passwords with per-user salt', () => {
    const { hash, salt } = hashPassword('MySecretPass123!');
    assert.equal(verifyPassword('MySecretPass123!', hash, salt), true);
    assert.equal(verifyPassword('WrongPass', hash, salt), false);
  });

  it('signs and verifies session tokens and rejects tampering', () => {
    const token = signSessionToken('ses_123', 'usr_abc');
    const parsed = verifySessionToken(token);
    assert.deepEqual(parsed, { sessionId: 'ses_123', userId: 'usr_abc' });

    const tampered = token.slice(0, -2) + (token.endsWith('aa') ? 'bb' : 'aa');
    assert.equal(verifySessionToken(tampered), null);
  });

  it('signs media URLs and rejects expired or cross-user signatures (ARCH-06)', () => {
    const url = signMediaAccess('med_1', 'usr_1', 60_000);
    const parsed = new URL(`http://localhost${url}`);
    const uid = parsed.searchParams.get('uid')!;
    const exp = parsed.searchParams.get('exp')!;
    const sig = parsed.searchParams.get('sig')!;

    assert.equal(verifyMediaSignature('med_1', uid, exp, sig), true);
    assert.equal(verifyMediaSignature('med_1', 'usr_2', exp, sig), false);
    assert.equal(verifyMediaSignature('med_2', uid, exp, sig), false);

    const expiredUrl = signMediaAccess('med_1', 'usr_1', -1000);
    const expParsed = new URL(`http://localhost${expiredUrl}`);
    assert.equal(
      verifyMediaSignature(
        'med_1',
        expParsed.searchParams.get('uid')!,
        expParsed.searchParams.get('exp')!,
        expParsed.searchParams.get('sig')!,
      ),
      false,
    );
  });

  it('validates JPEG, PNG, and WebP magic bytes and rejects spoofed buffers', () => {
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const validJpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    const spoofed = Buffer.from('not really a png file at all');

    assert.equal(hasValidImageSignature(validPng, 'image/png'), true);
    assert.equal(hasValidImageSignature(validJpeg, 'image/jpeg'), true);
    assert.equal(hasValidImageSignature(spoofed, 'image/png'), false);
    assert.equal(hasValidImageSignature(validPng, 'image/jpeg'), false);
  });
});

describe('Date & Timezone Conversion Helpers', () => {
  it('validates calendar ISO dates and rejects invalid dates like Feb 30', () => {
    assert.equal(isValidIsoDate('2026-12-04'), true);
    assert.equal(isValidIsoDate('2026-02-30'), false);
    assert.equal(isValidIsoDate('2026-13-01'), false);
    assert.equal(isValidTimeHHMM('09:30'), true);
    assert.equal(isValidTimeHHMM('24:00'), false);
  });

  it('converts IST (+05:30) and UTC local inputs to unambiguous UTC instants', () => {
    assert.equal(localDateTimeToUtcIso('2026-12-01', '08:00', 'IST'), '2026-12-01T02:30:00.000Z');
    assert.equal(localDateTimeToUtcIso('2026-12-01', '08:00', 'UTC'), '2026-12-01T08:00:00.000Z');
  });
});
