import { Hono } from 'hono';
import { buildMediaUrl } from '../shared/media.ts';
import type { AppConfig } from '../shared/types.ts';
import type { Env } from './env.d.ts';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  checkLoginRateLimit,
  clearLoginFailures,
  createSessionToken,
  isAdminAuthenticated,
  parseCookieHeader,
  recordLoginFailure,
  timingSafeEqualString,
} from './lib/auth.ts';
import { fetchLinkPreview } from './lib/linkPreview.ts';
import {
  deletePost,
  generateId,
  getArchiveStats,
  getPostById,
  incrementPostView,
  listPosts,
  savePost,
  togglePostPin,
} from './lib/posts.ts';
import { generateRssXml } from './lib/rss.ts';
import { generateSitemapXml } from './lib/sitemap.ts';
import { fetchRankedTags } from './lib/tags.ts';
import { detectImageMime, parseSavePayload } from './lib/validation.ts';
import {
  appendViewedId,
  buildViewedCookie,
  readViewedIds,
  VIEW_COOKIE_NAME,
} from './lib/views.ts';

const ALLOWED_IMAGE_MIME_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB

const app = new Hono<{ Bindings: Env }>();

// 전역 보안 헤더: 정적 자산은 public/_headers, 워커 경유 응답(API·SSR·RSS·폴백)은 여기서 적용한다.
// script-src 해시는 index.html 인라인 테마 스크립트의 SHA-256 (내용 변경 시 재계산 필요).
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  // Cloudflare Web Analytics 비콘(자동 주입) 허용
  "script-src 'self' 'sha256-wzE9AatsE/m2PPLKWT8TJFBR55PncnEGh/xltblKdV4=' https://static.cloudflareinsights.com",
  // Google Fonts(웹폰트·Material Symbols) 스타일시트와 폰트 파일 허용
  "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com",
  "font-src 'self' https://cdn.jsdelivr.net https://fonts.gstatic.com data:",
  // 윤윤 허브는 헤더 로고 링크와 이미지로만 연결한다 (외부 스크립트·fetch 없음, 이미지는 img-src https 허용).
  "img-src 'self' https: data: blob:",
  "connect-src 'self'",
  "media-src 'self' https:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "worker-src 'self'",
  "manifest-src 'self'",
].join('; ');

const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  // HSTS 기준값은 1년(31536000). Cloudflare 존(Zone) HSTS 설정도 동일 값이어야 하며,
  // 존 설정이 다르면 엣지에서 덮어쓸 수 있다 (public/_headers와 동기화 유지).
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

app.use('*', async (c, next) => {
  await next();
  const missing = Object.entries(SECURITY_HEADERS).filter(([name]) => !c.res.headers.has(name));
  if (missing.length === 0) return;

  // ASSETS.fetch 응답은 헤더가 immutable이라 직접 수정할 수 없다 → 복사본으로 교체한다.
  const headers = new Headers(c.res.headers);
  for (const [name, value] of missing) headers.set(name, value);
  const status = c.res.status;
  const body = c.req.method === 'HEAD' || status === 204 || status === 304 ? null : c.res.body;
  c.res = new Response(body, { status, statusText: c.res.statusText, headers });
});

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: '서버 오류가 발생했습니다.' }, 500);
});

function getAppConfig(env: Env, requestUrl: string): AppConfig {
  const url = new URL(requestUrl);
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  const siteOrigin = (env.SITE_ORIGIN || url.origin).replace(/\/+$/, '');
  const mediaOrigin = isLocal ? '' : (env.MEDIA_PUBLIC_ORIGIN || '').trim().replace(/\/+$/, '');

  return {
    siteOrigin,
    mediaOrigin,
    profile: {
      name: 'FeedLog',
      handle: '@yunyun',
      bio: '기술 노트(Note)와 업계 소식(News)을 실시간 타임라인으로 정리하는 퍼블릭 지식 아카이브',
    },
  };
}

app.get('/api/health', async (c) => {
  try {
    await c.env.DB.prepare('SELECT 1').first();
    return c.json({ ok: true, d1: true, r2: Boolean(c.env.MEDIA) });
  } catch (err) {
    console.error(err);
    return c.json({ ok: false, error: '데이터베이스 연결 오류' }, 500);
  }
});

app.get('/api/config', (c) => {
  c.header('Cache-Control', 'public, max-age=300');
  return c.json(getAppConfig(c.env, c.req.url));
});

app.get('/api/auth/me', async (c) => {
  const isAdmin = await isAdminAuthenticated(c);
  c.header('Cache-Control', 'private, no-store');
  return c.json({ isAdmin });
});

app.post('/api/auth/login', async (c) => {
  const ip = c.req.header('cf-connecting-ip') || 'local';
  const limit = checkLoginRateLimit(ip);
  if (!limit.allowed) {
    return c.json(
      { error: `로그인 시도가 너무 많습니다. ${limit.retryAfterSec ?? 60}초 후 다시 시도하세요.` },
      429
    );
  }

  const adminPassword = c.env.ADMIN_PASSWORD;
  const sessionSecret = c.env.SESSION_SECRET;
  if (!adminPassword || !sessionSecret) {
    return c.json({ error: '서버에 어드민 비밀번호 또는 세션 시크릿이 설정되지 않았습니다.' }, 503);
  }

  let body: { password?: string };
  try {
    body = await c.req.json<{ password?: string }>();
  } catch {
    return c.json({ error: '잘못된 요청 형식입니다.' }, 400);
  }

  const password = typeof body.password === 'string' ? body.password : '';
  if (!password) {
    return c.json({ error: '비밀번호를 입력해 주세요.' }, 400);
  }
  if (password.length > 256) {
    return c.json({ error: '비밀번호가 너무 깁니다.' }, 400);
  }

  const matches = await timingSafeEqualString(password, adminPassword);
  if (!matches) {
    recordLoginFailure(ip);
    return c.json({ error: '비밀번호가 일치하지 않습니다.' }, 401);
  }

  clearLoginFailures(ip);
  const token = await createSessionToken(sessionSecret);
  c.header('Set-Cookie', buildSessionCookie(token, c.req.url));
  c.header('Cache-Control', 'private, no-store');
  return c.json({ isAdmin: true });
});

app.post('/api/auth/logout', (c) => {
  c.header('Set-Cookie', buildClearSessionCookie(c.req.url));
  c.header('Cache-Control', 'private, no-store');
  return c.json({ isAdmin: false });
});

app.get('/api/posts', async (c) => {
  const typeParam = c.req.query('type');
  const type = typeParam === 'note' || typeParam === 'news' ? typeParam : 'all';
  const tag = c.req.query('tag');
  const q = c.req.query('q');
  const cursor = c.req.query('cursor');
  const limitRaw = Number(c.req.query('limit') ?? 20);
  const limit = Number.isFinite(limitRaw) ? limitRaw : 20;
  const includeStats = c.req.query('stats') !== '0';
  const sort = c.req.query('sort') === 'views' ? 'views' : 'latest';

  const data = await listPosts(c.env.DB, { type, tag, q, sort, cursor, limit, includeStats });
  c.header('Cache-Control', 'private, no-store');
  return c.json(data);
});

app.get('/api/posts/:id', async (c) => {
  const post = await getPostById(c.env.DB, c.req.param('id'));
  if (!post) {
    return c.json({ error: '포스트를 찾을 수 없습니다.' }, 404);
  }
  return c.json({ item: post });
});

app.post('/api/posts/:id/view', async (c) => {
  const id = c.req.param('id');
  const secret = c.env.SESSION_SECRET;
  const viewedCookie = parseCookieHeader(c.req.header('cookie'))[VIEW_COOKIE_NAME];
  const viewedIds = secret ? await readViewedIds(viewedCookie, secret) : [];

  c.header('Cache-Control', 'private, no-store');

  // 같은 요청자의 반복 조회는 카운트를 올리지 않고 현재 값만 돌려준다.
  if (viewedIds.includes(id)) {
    const post = await getPostById(c.env.DB, id);
    if (!post) {
      return c.json({ error: '포스트를 찾을 수 없습니다.' }, 404);
    }
    return c.json({ viewCount: post.viewCount, counted: false });
  }

  const viewCount = await incrementPostView(c.env.DB, id);
  if (viewCount === null) {
    return c.json({ error: '포스트를 찾을 수 없습니다.' }, 404);
  }

  if (secret) {
    const token = await appendViewedId(viewedCookie, id, secret);
    c.header('Set-Cookie', buildViewedCookie(token, c.req.url));
  }
  return c.json({ viewCount, counted: true });
});

app.get('/api/tags', async (c) => {
  const [tags, stats] = await Promise.all([
    fetchRankedTags(c.env.DB),
    getArchiveStats(c.env.DB),
  ]);
  c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
  return c.json({ tags, stats });
});

app.get('/api/media/*', async (c) => {
  const key = c.req.path.replace(/^\/api\/media\//, '');
  if (!key) {
    return c.json({ error: '잘못된 미디어 경로입니다.' }, 400);
  }

  const obj = await c.env.MEDIA.get(key);
  if (!obj) {
    return c.json({ error: '이미지를 찾을 수 없습니다.' }, 404);
  }

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  if (!headers.has('cache-control')) {
    headers.set('cache-control', 'public, max-age=31536000, immutable');
  }

  return new Response(obj.body, { headers });
});

app.use('/api/admin/*', async (c, next) => {
  const authed = await isAdminAuthenticated(c);
  if (!authed) {
    return c.json({ error: '어드민 인증이 필요합니다.' }, 401);
  }
  await next();
});

app.post('/api/admin/link-preview', async (c) => {
  let body: { url?: string };
  try {
    body = await c.req.json<{ url?: string }>();
  } catch {
    return c.json({ error: '잘못된 요청 형식입니다.' }, 400);
  }

  if (!body.url || typeof body.url !== 'string') {
    return c.json({ error: 'URL을 입력해 주세요.' }, 400);
  }

  try {
    const preview = await fetchLinkPreview(body.url);
    return c.json({ preview });
  } catch (err) {
    return c.json(
      { error: err instanceof Error ? err.message : '링크 메타데이터를 가져오지 못했습니다.' },
      400
    );
  }
});

app.post('/api/admin/media', async (c) => {
  let formData: FormData;
  try {
    formData = await c.req.formData();
  } catch {
    return c.json({ error: '잘못된 업로드 형식입니다.' }, 400);
  }
  const file = formData.get('file');
  if (!(file instanceof File)) {
    return c.json({ error: '업로드할 이미지 파일이 필요합니다.' }, 400);
  }

  const mimeType = file.type.toLowerCase();
  const ext = ALLOWED_IMAGE_MIME_TYPES[mimeType];
  if (!ext) {
    return c.json({ error: 'JPEG, PNG, WebP, GIF, AVIF 이미지 형식만 업로드할 수 있습니다.' }, 400);
  }

  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    return c.json({ error: '이미지 크기는 10MB 이하여야 합니다.' }, 400);
  }

  const now = new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const id = generateId(16);
  const r2Key = `uploads/${yyyy}/${mm}/${id}.${ext}`;
  const alt = typeof formData.get('alt') === 'string' ? String(formData.get('alt')).slice(0, 180) : '';

  const bytes = await file.arrayBuffer();
  if (detectImageMime(bytes) !== mimeType) {
    return c.json({ error: '파일 내용이 선언된 이미지 형식과 일치하지 않습니다.' }, 400);
  }

  await c.env.MEDIA.put(r2Key, bytes, {
    httpMetadata: {
      contentType: mimeType,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });

  try {
    await c.env.DB.prepare(
      `INSERT INTO post_media (id, post_id, r2_key, mime_type, size_bytes, alt, sort_order)
       VALUES (?, NULL, ?, ?, ?, ?, 0)`
    )
      .bind(id, r2Key, mimeType, file.size, alt)
      .run();
  } catch (err) {
    console.error(err);
    await c.env.MEDIA.delete(r2Key).catch(() => {});
    return c.json({ error: '이미지 메타데이터 저장에 실패했습니다.' }, 500);
  }

  return c.json(
    {
      media: {
        id,
        r2Key,
        mimeType,
        sizeBytes: file.size,
        alt,
        sortOrder: 0,
      },
    },
    201
  );
});

app.delete('/api/admin/media/:id', async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(`SELECT id, r2_key AS r2Key FROM post_media WHERE id = ?`)
    .bind(id)
    .first<{ id: string; r2Key: string }>();
  if (!row) {
    return c.json({ error: '미디어를 찾을 수 없습니다.' }, 404);
  }

  await c.env.MEDIA.delete(row.r2Key);
  await c.env.DB.prepare(`DELETE FROM post_media WHERE id = ?`).bind(id).run();
  return c.json({ deleted: true });
});


app.post('/api/admin/posts', async (c) => {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return c.json({ error: 'JSON 본문 파싱에 실패했습니다.' }, 400);
  }

  const parsed = parseSavePayload(raw);
  if (!parsed.ok) {
    return c.json({ error: parsed.error }, 400);
  }

  try {
    const item = await savePost(c.env.DB, c.env.MEDIA, parsed.data);
    return c.json({ item }, 201);
  } catch (err) {
    console.error(err);
    return c.json({ error: '포스트 저장에 실패했습니다.' }, 500);
  }
});

app.patch('/api/admin/posts/:id', async (c) => {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return c.json({ error: 'JSON 본문 파싱에 실패했습니다.' }, 400);
  }

  const parsed = parseSavePayload(raw);
  if (!parsed.ok) {
    return c.json({ error: parsed.error }, 400);
  }

  try {
    const item = await savePost(c.env.DB, c.env.MEDIA, parsed.data, c.req.param('id'));
    return c.json({ item });
  } catch (err) {
    console.error(err);
    const message = err instanceof Error ? err.message : '';
    if (message.includes('수정할 포스트를 찾을 수 없습니다')) {
      return c.json({ error: '포스트를 찾을 수 없습니다.' }, 404);
    }
    return c.json({ error: '포스트 수정에 실패했습니다.' }, 500);
  }
});

app.post('/api/admin/posts/:id/pin', async (c) => {
  const item = await togglePostPin(c.env.DB, c.req.param('id'));
  if (!item) {
    return c.json({ error: '포스트를 찾을 수 없습니다.' }, 404);
  }
  return c.json({ item });
});

app.delete('/api/admin/posts/:id', async (c) => {
  const deleted = await deletePost(c.env.DB, c.env.MEDIA, c.req.param('id'));
  if (!deleted) {
    return c.json({ error: '포스트를 찾을 수 없습니다.' }, 404);
  }
  return c.json({ deleted: true });
});

app.get('/sitemap.xml', async (c) => {
  const cfg = getAppConfig(c.env, c.req.url);
  const { results } = await c.env.DB.prepare(
    `SELECT id, updated_at AS updatedAt FROM posts ORDER BY updated_at DESC, id DESC LIMIT 5000`
  ).all<{ id: string; updatedAt: string }>();
  const xml = generateSitemapXml(results ?? [], cfg.siteOrigin);
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  });
});

app.get('/rss.xml', async (c) => {
  const cfg = getAppConfig(c.env, c.req.url);
  const { items } = await listPosts(c.env.DB, { type: 'all', limit: 30 });
  const xml = generateRssXml(items, cfg.siteOrigin);
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=120',
    },
  });
});

app.get('/p/:id', async (c) => {
  const assetRes = await c.env.ASSETS.fetch(new Request(new URL('/', c.req.url).toString(), c.req.raw));
  const post = await getPostById(c.env.DB, c.req.param('id'));
  if (!post) {
    // 소프트 404 방지: 본문은 SPA 셸을 유지하되 상태 코드는 404로 반환
    return new Response(assetRes.body, { status: 404, headers: assetRes.headers });
  }

  const cfg = getAppConfig(c.env, c.req.url);
  const pageTitle = post.title
    ? `${post.title} — FeedLog`
    : post.linkTitle
      ? `${post.linkTitle} — FeedLog`
      : `FeedLog (${post.type === 'note' ? 'Note' : 'News'})`;

  const description = [...(post.body || post.linkDescription || '').replace(/\s+/g, ' ').trim()]
    .slice(0, 180)
    .join('');
  const firstMedia = post.media[0];
  const ogImage = firstMedia
    ? buildMediaUrl(firstMedia.r2Key, firstMedia.mimeType, 'feed', cfg.mediaOrigin)
    : post.linkImage || `${cfg.siteOrigin}/og-default.png`;
  const canonicalUrl = `${cfg.siteOrigin}/p/${post.id}`;

  // HTMLRewriter는 setAttribute/setInnerContent(기본 텍스트 모드) 값을 직렬화 시 이스케이프하므로
  // 사전 이스케이프하면 이중 인코딩(& → &amp;amp;)이 발생한다. 원본 값을 그대로 전달한다.
  const transformed = new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(pageTitle);
      },
    })
    .on('meta[property="og:title"], meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute('content', pageTitle);
      },
    })
    .on('meta[property="og:description"], meta[name="description"], meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute('content', description);
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute('content', canonicalUrl);
      },
    })
    .on('meta[property="og:image"], meta[name="twitter:image"]', {
      element(el) {
        el.setAttribute('content', ogImage);
      },
    })
    .on('link[rel="canonical"]', {
      element(el) {
        el.setAttribute('href', canonicalUrl);
      },
    })
    .transform(assetRes);

  return transformed;
});

app.all('/api/*', (c) => {
  return c.json({ error: '요청한 API를 찾을 수 없습니다.' }, 404);
});

// SPA 셸을 200으로 서빙해야 하는 앱 라우트 (wrangler.jsonc의 run_worker_first와 함께 유지)
const APP_ROUTE_PATHS = new Set(['/', '/admin', '/privacy', '/terms']);
const APP_ROUTE_PREFIXES = ['/p/', '/admin/'];

function isAppRoutePath(path: string): boolean {
  const normalized = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return (
    APP_ROUTE_PATHS.has(normalized) ||
    APP_ROUTE_PREFIXES.some((prefix) => normalized.startsWith(prefix))
  );
}

app.all('*', async (c) => {
  const path = c.req.path;
  const isNavigation = c.req.method === 'GET' || c.req.method === 'HEAD';

  // 앱 라우트는 항상 SPA 셸(index.html)을 200으로 서빙한다.
  // not_found_handling이 404-page이므로 딥링크는 셸을 직접 가져와야 한다.
  if (isNavigation && isAppRoutePath(path)) {
    return c.env.ASSETS.fetch(new Request(new URL('/', c.req.url).toString(), c.req.raw));
  }

  const res = await c.env.ASSETS.fetch(c.req.raw);
  const isHtml = (res.headers.get('content-type') ?? '').includes('text/html');
  // 방어적 처리: 정적 404.html이 아닌 SPA 폴백 HTML이 200으로 오면 404 상태를 부여한다.
  if (isHtml && res.status === 200) {
    if (c.req.method === 'GET') {
      return new Response(res.body, { status: 404, headers: res.headers });
    }
    return new Response(null, { status: 404, headers: res.headers });
  }
  return res;
});

export default app;
