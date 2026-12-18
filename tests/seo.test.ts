import { beforeAll, describe, expect, it } from 'vitest';
import app from '../worker/index.ts';
import type { Env } from '../worker/env.d.ts';

// Node 환경에는 HTMLRewriter가 없으므로, 핸들러 등록(selector→element 콜백)과
// 전달되는 속성 값을 기록하는 최소 스텁으로 /p/:id 배선을 검증한다.
interface CapturedElement {
  attrs: Record<string, string>;
  inner: string;
}
const captured = new Map<string, CapturedElement>();

class FakeElement {
  attrs: Record<string, string> = {};
  inner = '';
  setAttribute(name: string, value: string) {
    this.attrs[name] = value;
  }
  setInnerContent(value: string) {
    this.inner = value;
  }
}
class FakeHTMLRewriter {
  private handlers = new Map<string, { element(el: FakeElement): void }>();
  on(selector: string, handler: { element(el: FakeElement): void }) {
    this.handlers.set(selector, handler);
    return this;
  }
  transform(response: Response) {
    captured.clear();
    for (const [selector, handler] of this.handlers) {
      const el = new FakeElement();
      handler.element(el);
      captured.set(selector, { attrs: el.attrs, inner: el.inner });
    }
    return response;
  }
}

beforeAll(() => {
  (globalThis as Record<string, unknown>).HTMLRewriter = FakeHTMLRewriter;
});

const POST_ROW = {
  id: 'post001',
  type: 'note',
  title: 'SSR 제목',
  body: '본문 내용입니다.',
  linkUrl: null,
  linkTitle: null,
  linkDescription: null,
  linkImage: null,
  linkDomain: null,
  isPinned: 0,
  viewCount: 0,
  createdAt: '2026-11-25T00:00:00.000Z',
  updatedAt: '2026-11-26T00:00:00.000Z',
};

function createMockDb(post: typeof POST_ROW | null) {
  function makeStmt(sql: string) {
    const stmt = {
      bind() {
        return stmt;
      },
      async first() {
        if (sql.includes('FROM posts') && sql.includes('WHERE id')) return post;
        return null;
      },
      async all() {
        if (sql.includes('SELECT id, updated_at')) {
          return { results: post ? [{ id: post.id, updatedAt: post.updatedAt }] : [] };
        }
        return { results: [] };
      },
      async run() {
        return { success: true };
      },
    };
    return stmt;
  }
  return {
    prepare: (sql: string) => makeStmt(sql),
    batch: async () => [],
  } as unknown as D1Database;
}

function makeEnv(
  db: D1Database,
  assetsFetch?: (request: Request) => Promise<Response>
): Env {
  return {
    DB: db,
    ASSETS: {
      fetch:
        assetsFetch ??
        (async () =>
          new Response(
            '<!doctype html><html><head><title>FeedLog</title><link rel="canonical" href="https://feedlog.yunyun.page/"></head><body></body></html>',
            { headers: { 'content-type': 'text/html; charset=utf-8' } }
          )),
    },
    MEDIA: { get: async () => null, put: async () => ({}), delete: async () => {} },
    ADMIN_PASSWORD: 'pw',
    SESSION_SECRET: 'secret',
    SITE_ORIGIN: 'https://feedlog.yunyun.page',
    MEDIA_PUBLIC_ORIGIN: 'https://feedlog-media.yunyun.page',
  } as unknown as Env;
}

describe('GET /p/:id (SSR 메타)', () => {
  it('rewrites title/OG/Twitter/canonical for an existing post', async () => {
    const env = makeEnv(createMockDb(POST_ROW));
    const res = await app.request('https://feedlog.yunyun.page/p/post001', {}, env);
    expect(res.status).toBe(200);
    expect(captured.get('title')?.inner).toBe('SSR 제목 — FeedLog');
    expect(captured.get('meta[property="og:title"], meta[name="twitter:title"]')?.attrs.content).toBe(
      'SSR 제목 — FeedLog'
    );
    expect(
      captured.get('meta[property="og:description"], meta[name="description"], meta[name="twitter:description"]')
        ?.attrs.content
    ).toBe('본문 내용입니다.');
    expect(captured.get('meta[property="og:image"], meta[name="twitter:image"]')?.attrs.content).toBe(
      'https://feedlog.yunyun.page/og-default.png'
    );
    expect(captured.get('link[rel="canonical"]')?.attrs.href).toBe('https://feedlog.yunyun.page/p/post001');
    expect(captured.get('meta[property="og:url"]')?.attrs.content).toBe('https://feedlog.yunyun.page/p/post001');
  });

  it('passes special characters raw to HTMLRewriter (no double-escaping)', async () => {
    const special = { ...POST_ROW, title: 'A & "B" <C>', body: '본문 & 설명 > 인용' };
    const env = makeEnv(createMockDb(special));
    const res = await app.request('https://feedlog.yunyun.page/p/post001', {}, env);
    expect(res.status).toBe(200);
    expect(captured.get('title')?.inner).toBe('A & "B" <C> — FeedLog');
    expect(captured.get('meta[property="og:title"], meta[name="twitter:title"]')?.attrs.content).toBe(
      'A & "B" <C> — FeedLog'
    );
    expect(
      captured.get('meta[property="og:description"], meta[name="description"], meta[name="twitter:description"]')?.attrs.content
    ).toBe('본문 & 설명 > 인용');
  });

  it('returns a real 404 status for a missing post (no soft-404)', async () => {
    const env = makeEnv(createMockDb(null));
    const res = await app.request('https://feedlog.yunyun.page/p/missing', {}, env);
    expect(res.status).toBe(404);
  });
});

describe('GET /sitemap.xml', () => {
  it('lists home and post URLs with lastmod dates', async () => {
    const env = makeEnv(createMockDb(POST_ROW));
    const res = await app.request('https://feedlog.yunyun.page/sitemap.xml', {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/xml');
    const xml = await res.text();
    expect(xml).toContain('<loc>https://feedlog.yunyun.page/</loc>');
    expect(xml).toContain('<loc>https://feedlog.yunyun.page/p/post001</loc>');
    expect(xml).toContain('<lastmod>2026-11-26</lastmod>');
  });
});

describe('SPA fallback status codes', () => {
  it('returns 200 for app routes and 404 for unknown paths', async () => {
    const env = makeEnv(createMockDb(null));
    expect((await app.request('https://feedlog.yunyun.page/', {}, env)).status).toBe(200);
    expect((await app.request('https://feedlog.yunyun.page/admin', {}, env)).status).toBe(200);
    expect((await app.request('https://feedlog.yunyun.page/admin/compose', {}, env)).status).toBe(200);
    expect((await app.request('https://feedlog.yunyun.page/privacy', {}, env)).status).toBe(200);
    expect((await app.request('https://feedlog.yunyun.page/terms', {}, env)).status).toBe(200);
    expect((await app.request('https://feedlog.yunyun.page/garbage/path', {}, env)).status).toBe(404);
    expect((await app.request('https://feedlog.yunyun.page/garbage', { method: 'HEAD' }, env)).status).toBe(404);
    expect((await app.request('https://feedlog.yunyun.page/garbage', { method: 'POST' }, env)).status).toBe(404);
  });

  it('serves the SPA shell for app routes even when assets use 404-page handling', async () => {
    // not_found_handling: 404-page 환경에서 ASSETS.fetch('/privacy')는 404.html을 반환하므로
    // 앱 라우트는 셸('/')을 직접 가져와야 200을 유지할 수 있다.
    const requested: string[] = [];
    const env = makeEnv(createMockDb(null), async (request) => {
      const path = new URL(request.url).pathname;
      requested.push(path);
      if (path === '/') {
        return new Response('<!doctype html><html><head><title>FeedLog</title></head><body>shell</body></html>', {
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      }
      return new Response('<!doctype html><html><body>not found</body></html>', {
        status: 404,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    });
    const res = await app.request('https://feedlog.yunyun.page/privacy', {}, env);
    expect(res.status).toBe(200);
    expect(requested).toEqual(['/']);
  });
});
