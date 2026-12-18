import { describe, expect, it } from 'vitest';
import app from '../worker/index.ts';
import { createSessionToken } from '../worker/lib/auth.ts';
import type { Env } from '../worker/env.d.ts';

interface FakeResult {
  first?: unknown;
  all?: unknown;
}

type DbHandler = (sql: string, args: unknown[]) => FakeResult;

function createMockDb(handler: DbHandler) {
  const calls: { sql: string; args: unknown[] }[] = [];
  function makeStmt(sql: string) {
    let bound: unknown[] = [];
    const stmt = {
      bind(...args: unknown[]) {
        bound = args;
        return stmt;
      },
      async first() {
        calls.push({ sql, args: bound });
        return handler(sql, bound).first ?? null;
      },
      async all() {
        calls.push({ sql, args: bound });
        return handler(sql, bound).all ?? { results: [] };
      },
      async run() {
        calls.push({ sql, args: bound });
        return { success: true, meta: { changes: 1 } };
      },
      async raw() {
        return [];
      },
    };
    return stmt;
  }
  const db = {
    prepare: (sql: string) => makeStmt(sql),
    batch: async (stmts: unknown[]) => stmts.map(() => ({ success: true, results: [], meta: {} })),
    exec: async () => ({ success: true }),
    dump: async () => new ArrayBuffer(0),
  };
  return { db: db as unknown as D1Database, calls };
}

const POST_ROW = {
  id: 'post001',
  type: 'note',
  title: '테스트 노트',
  body: '본문',
  linkUrl: null,
  linkTitle: null,
  linkDescription: null,
  linkImage: null,
  linkDomain: null,
  isPinned: 0,
  viewCount: 3,
  createdAt: '2026-11-25T00:00:00.000Z',
  updatedAt: '2026-11-25T00:00:00.000Z',
};

function defaultHandler(sql: string): FakeResult {
  if (sql.includes('COUNT(*) AS totalCount')) {
    return { first: { totalCount: 1, noteCount: 1, newsCount: 0, totalViews: 7 } };
  }
  if (sql.includes('COUNT(DISTINCT tag_id)')) {
    return { first: { tagCount: 2 } };
  }
  if (sql.includes('FROM posts p')) {
    return { all: { results: [POST_ROW] } };
  }
  if (sql.includes('FROM tags t')) {
    return {
      all: {
        results: [
          {
            id: 1,
            name: 'AI',
            slug: 'ai',
            postCount: 2,
            totalViews: 10,
            createdAt: '2026-11-20T00:00:00.000Z',
            lastUsedAt: '2026-11-24T00:00:00.000Z',
          },
        ],
      },
    };
  }
  if (sql.includes('FROM post_tags pt') || sql.includes('FROM post_media')) {
    return { all: { results: [] } };
  }
  return {};
}

function makeEnv(handler: DbHandler = defaultHandler, overrides: Partial<Env> = {}) {
  const { db, calls } = createMockDb(handler);
  const env = {
    DB: db,
    ASSETS: {
      fetch: async () =>
        new Response('<!doctype html><html><head><title>FeedLog</title></head><body></body></html>', {
          headers: { 'content-type': 'text/html; charset=utf-8' },
        }),
    },
    MEDIA: {
      get: async (key: string) =>
        key === 'uploads/2026/11/pic.png'
          ? {
              body: 'fake-png-bytes',
              httpEtag: '"etag1"',
              writeHttpMetadata(headers: Headers) {
                headers.set('content-type', 'image/png');
              },
            }
          : null,
      put: async () => ({}),
      delete: async () => {},
    },
    ADMIN_PASSWORD: 'correct-password',
    SESSION_SECRET: 'test-session-secret-0123456789',
    SITE_ORIGIN: 'https://feedlog.yunyun.page',
    MEDIA_PUBLIC_ORIGIN: 'https://feedlog-media.yunyun.page',
    ...overrides,
  } as unknown as Env;
  return { env, calls };
}

describe('security headers middleware', () => {
  it('applies CSP and related headers to API responses', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/api/config', {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");
    // 플로팅 허브 스크립트 제거: 외부 스크립트/fetch 허용 없이 인라인 테마 해시만 허용
    expect(res.headers.get('content-security-policy')).toContain("script-src 'self' 'sha256-");
    expect(res.headers.get('content-security-policy')).toContain("connect-src 'self';");
    expect(res.headers.get('content-security-policy')).not.toContain('https://yunyun.page');
    // 윤윤 허브 로고 이미지는 img-src https 허용 범위에서 로드된다
    expect(res.headers.get('content-security-policy')).toContain("img-src 'self' https:");
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('strict-transport-security')).toContain('max-age=');
  });
});

describe('GET /api/config', () => {
  it('returns site config with empty mediaOrigin on localhost', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/api/config', {}, env);
    const body = (await res.json()) as { siteOrigin: string; mediaOrigin: string; profile: { name: string } };
    expect(body.profile.name).toBe('FeedLog');
    expect(body.siteOrigin).toBe('https://feedlog.yunyun.page');
    expect(body.mediaOrigin).toBe('');
  });
});

describe('GET /api/health', () => {
  it('sanitizes DB error details', async () => {
    const { env } = makeEnv(() => {
      throw new Error('sensitive-connection-string-detail');
    });
    const res = await app.request('http://localhost/api/health', {}, env);
    expect(res.status).toBe(500);
    const body = (await res.json()) as { ok: boolean; error: string };
    expect(body.ok).toBe(false);
    expect(body.error).not.toContain('sensitive-connection-string-detail');
  });
});

describe('auth endpoints', () => {
  it('reports isAdmin from a valid session cookie only', async () => {
    const { env } = makeEnv();
    const anon = await app.request('http://localhost/api/auth/me', {}, env);
    expect((await anon.json()) as { isAdmin: boolean }).toEqual({ isAdmin: false });

    const token = await createSessionToken('test-session-secret-0123456789');
    const authed = await app.request(
      'http://localhost/api/auth/me',
      { headers: { cookie: `feedlog_session=${token}` } },
      env
    );
    expect((await authed.json()) as { isAdmin: boolean }).toEqual({ isAdmin: true });
  });

  it('rejects wrong password with 401 and accepts correct with a session cookie', async () => {
    const { env } = makeEnv();
    const wrong = await app.request(
      'http://localhost/api/auth/login',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.201' },
        body: JSON.stringify({ password: 'nope' }),
      },
      env
    );
    expect(wrong.status).toBe(401);

    const right = await app.request(
      'http://localhost/api/auth/login',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.202' },
        body: JSON.stringify({ password: 'correct-password' }),
      },
      env
    );
    expect(right.status).toBe(200);
    expect(right.headers.get('set-cookie')).toContain('feedlog_session=');
    expect((await right.json()) as { isAdmin: boolean }).toEqual({ isAdmin: true });
  });

  it('returns 503 when server secrets are not configured', async () => {
    const { env } = makeEnv(defaultHandler, { ADMIN_PASSWORD: undefined, SESSION_SECRET: undefined });
    const res = await app.request(
      'http://localhost/api/auth/login',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.203' },
        body: JSON.stringify({ password: 'whatever' }),
      },
      env
    );
    expect(res.status).toBe(503);
  });
});

describe('admin guard middleware', () => {
  it('blocks unauthenticated admin routes with 401 JSON', async () => {
    const { env } = makeEnv();
    const preview = await app.request(
      'http://localhost/api/admin/link-preview',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: 'https://example.com' }),
      },
      env
    );
    expect(preview.status).toBe(401);

    const del = await app.request('http://localhost/api/admin/media/xyz', { method: 'DELETE' }, env);
    expect(del.status).toBe(401);
  });
});

describe('GET /api/posts', () => {
  it('returns hydrated items with stats by default', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/api/posts', {}, env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { items: { id: string }[]; stats: { totalCount: number } };
    expect(body.items).toHaveLength(1);
    expect(body.items[0].id).toBe('post001');
    expect(body.stats.totalCount).toBe(1);
  });

  it('skips stats queries when stats=0', async () => {
    const { env, calls } = makeEnv();
    const res = await app.request('http://localhost/api/posts?stats=0', {}, env);
    expect(res.status).toBe(200);
    expect(calls.some((c) => c.sql.includes('COUNT(*) AS totalCount'))).toBe(false);
    const body = (await res.json()) as { stats: { totalCount: number } };
    expect(body.stats.totalCount).toBe(0);
  });

  it('returns 404 JSON for a missing post detail', async () => {
    const { env } = makeEnv(() => ({}));
    const res = await app.request('http://localhost/api/posts/missing-id', {}, env);
    expect(res.status).toBe(404);
    expect((await res.json()) as { error: string }).toEqual({ error: '포스트를 찾을 수 없습니다.' });
  });
});

describe('GET /api/tags and /rss.xml', () => {
  it('returns ranked tags with stats', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/api/tags', {}, env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { tags: { slug: string }[]; stats: { totalCount: number } };
    expect(body.tags[0].slug).toBe('ai');
    expect(body.stats.totalCount).toBe(1);
  });

  it('serves RSS with the post permalink', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/rss.xml', {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/rss+xml');
    const xml = await res.text();
    expect(xml).toContain('https://feedlog.yunyun.page/p/post001');
    expect(xml).toContain('테스트 노트');
  });
});

describe('GET /api/media/*', () => {
  it('serves stored media with immutable cache headers', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/api/media/uploads/2026/11/pic.png', {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('image/png');
    expect(res.headers.get('cache-control')).toContain('immutable');
    await expect(res.text()).resolves.toBe('fake-png-bytes');
  });

  it('returns 404 JSON for missing media', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/api/media/uploads/2026/11/none.png', {}, env);
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toContain('application/json');
  });
});

describe('POST /api/posts/:id/view', () => {
  it('counts once per viewer and skips repeats from the same cookie', async () => {
    let currentViewCount = 3;
    const { env } = makeEnv((sql) => {
      if (sql.includes('UPDATE posts SET view_count')) {
        currentViewCount += 1;
        return { first: { viewCount: currentViewCount } };
      }
      if (sql.includes('FROM posts') && sql.includes('WHERE id')) {
        return { first: { ...POST_ROW, viewCount: currentViewCount } };
      }
      return defaultHandler(sql);
    });

    const first = await app.request('http://localhost/api/posts/post001/view', { method: 'POST' }, env);
    expect(first.status).toBe(200);
    expect((await first.json()) as { viewCount: number; counted: boolean }).toEqual({
      viewCount: 4,
      counted: true,
    });
    const cookie = first.headers.get('set-cookie')?.split(';')[0];
    expect(cookie).toContain('feedlog_viewed=');

    const second = await app.request(
      'http://localhost/api/posts/post001/view',
      { method: 'POST', headers: { cookie: cookie! } },
      env
    );
    expect(second.status).toBe(200);
    expect((await second.json()) as { viewCount: number; counted: boolean }).toEqual({
      viewCount: 4,
      counted: false,
    });
    expect(currentViewCount).toBe(4);
  });

  it('returns 404 JSON for a missing post', async () => {
    const { env } = makeEnv(() => ({}));
    const res = await app.request('http://localhost/api/posts/missing/view', { method: 'POST' }, env);
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: string }).error).toBeTruthy();
  });
});

describe('admin post validation', () => {
  it('rejects invalid payloads with 400 before touching the DB', async () => {
    const { env } = makeEnv();
    const token = await createSessionToken('test-session-secret-0123456789');
    const res = await app.request(
      'http://localhost/api/admin/posts',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: `feedlog_session=${token}` },
        body: JSON.stringify({ type: 'news', body: '', linkUrl: 'javascript:alert(1)' }),
      },
      env
    );
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBeTruthy();
  });
});

describe('login rate limiting', () => {
  it('returns 429 after repeated failures from the same IP', async () => {
    const { env } = makeEnv();
    const ip = '203.0.113.250';
    for (let i = 0; i < 10; i++) {
      const res = await app.request(
        'http://localhost/api/auth/login',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
          body: JSON.stringify({ password: `wrong-${i}` }),
        },
        env
      );
      expect(res.status).toBe(401);
    }
    const limited = await app.request(
      'http://localhost/api/auth/login',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
        body: JSON.stringify({ password: 'correct-password' }),
      },
      env
    );
    expect(limited.status).toBe(429);
  });
});

describe('unknown API routes', () => {
  it('returns JSON 404 instead of the SPA HTML fallback', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/api/does-not-exist', {}, env);
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(((await res.json()) as { error: string }).error).toBeTruthy();
  });
});
