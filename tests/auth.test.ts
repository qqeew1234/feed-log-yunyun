import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Context } from 'hono';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  checkLoginRateLimit,
  clearLoginFailures,
  createSessionToken,
  isAdminAuthenticated,
  recordLoginFailure,
  timingSafeEqualString,
  verifySessionToken,
} from '../worker/lib/auth.ts';

const SECRET = 'test-session-secret-0123456789';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('session token', () => {
  it('round-trips a valid token', async () => {
    const token = await createSessionToken(SECRET);
    expect(token.split('.')).toHaveLength(2);
    await expect(verifySessionToken(token, SECRET)).resolves.toBe(true);
  });

  it('rejects tampered payload, signature, and wrong secret', async () => {
    const token = await createSessionToken(SECRET);
    const [payload, sig] = token.split('.');
    await expect(verifySessionToken(`tampered.${sig}`, SECRET)).resolves.toBe(false);
    await expect(verifySessionToken(`${payload}.invalidsig`, SECRET)).resolves.toBe(false);
    await expect(verifySessionToken(token, 'another-secret')).resolves.toBe(false);
    await expect(verifySessionToken('no-dot', SECRET)).resolves.toBe(false);
    await expect(verifySessionToken('', SECRET)).resolves.toBe(false);
  });

  it('rejects expired tokens', async () => {
    const t0 = Date.parse('2026-11-25T00:00:00.000Z');
    vi.spyOn(Date, 'now').mockReturnValue(t0);
    const token = await createSessionToken(SECRET);
    vi.spyOn(Date, 'now').mockReturnValue(t0 + 8 * 24 * 60 * 60 * 1000);
    await expect(verifySessionToken(token, SECRET)).resolves.toBe(false);
  });
});

describe('timingSafeEqualString', () => {
  it('matches equal strings only', async () => {
    await expect(timingSafeEqualString('pw', 'pw')).resolves.toBe(true);
    await expect(timingSafeEqualString('pw', 'px')).resolves.toBe(false);
    await expect(timingSafeEqualString('pw', 'pwx')).resolves.toBe(false);
    await expect(timingSafeEqualString('', '')).resolves.toBe(true);
  });
});

describe('session cookies', () => {
  it('adds Secure only on https and clears with Max-Age=0', () => {
    expect(buildSessionCookie('tok', 'https://feedlog.yunyun.page/api/auth/login')).toContain('Secure');
    expect(buildSessionCookie('tok', 'http://localhost:5173/api/auth/login')).not.toContain('Secure');
    expect(buildSessionCookie('tok', 'https://feedlog.yunyun.page/')).toContain('HttpOnly');
    expect(buildClearSessionCookie('https://feedlog.yunyun.page/api/auth/logout')).toContain('Max-Age=0');
  });
});

describe('isAdminAuthenticated', () => {
  function fakeContext(cookieHeader: string | undefined, secret: string | undefined) {
    return {
      env: { SESSION_SECRET: secret },
      req: { header: (name: string) => (name.toLowerCase() === 'cookie' ? cookieHeader : undefined) },
    } as unknown as Context<{ Bindings: never }>;
  }

  it('accepts a valid session cookie and rejects others', async () => {
    const token = await createSessionToken(SECRET);
    await expect(isAdminAuthenticated(fakeContext(`feedlog_session=${token}`, SECRET))).resolves.toBe(true);
    await expect(isAdminAuthenticated(fakeContext(undefined, SECRET))).resolves.toBe(false);
    await expect(isAdminAuthenticated(fakeContext('feedlog_session=bad', SECRET))).resolves.toBe(false);
    await expect(isAdminAuthenticated(fakeContext(`feedlog_session=${token}`, undefined))).resolves.toBe(false);
  });
});

describe('login rate limit', () => {
  it('blocks after 10 failures and resets on clear', () => {
    const ip = `203.0.113.${Math.floor(Math.random() * 200) + 10}`;
    expect(checkLoginRateLimit(ip).allowed).toBe(true);
    for (let i = 0; i < 10; i++) recordLoginFailure(ip);
    const blocked = checkLoginRateLimit(ip);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    clearLoginFailures(ip);
    expect(checkLoginRateLimit(ip).allowed).toBe(true);
  });
});
