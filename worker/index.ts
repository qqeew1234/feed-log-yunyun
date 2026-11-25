import { Hono } from 'hono';
import { buildMediaUrl } from '../shared/media.ts';
import type { AppConfig, PostType } from '../shared/types.ts';
import type { Env } from './env.d.ts';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  checkLoginRateLimit,
  clearLoginFailures,
  createSessionToken,
  isAdminAuthenticated,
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
import { fetchRankedTags } from './lib/tags.ts';

const ALLOWED_IMAGE_MIME_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB

const app = new Hono<{ Bindings: Env }>();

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
    return c.json({ ok: false, error: err instanceof Error ? err.message : 'DB error' }, 500);
  }
});

app.get('/api/config', (c) => {
  return c.json(getAppConfig(c.env, c.req.url));
});

app.get('/api/auth/me', async (c) => {
  const isAdmin = await isAdminAuthenticated(c);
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

  let body: { password?: string } = {};
  try {
    body = await c.req.json<{ password?: string }>();
  } catch {
    return c.json({ error: '잘못된 요청 형식입니다.' }, 400);
  }

  const password = typeof body.password === 'string' ? body.password : '';
  if (!password) {
    return c.json({ error: '비밀번호를 입력해 주세요.' }, 400);
  }

  const matches = await timingSafeEqualString(password, adminPassword);
  if (!matches) {
    recordLoginFailure(ip);
    return c.json({ error: '비밀번호가 일치하지 않습니다.' }, 401);
  }

  clearLoginFailures(ip);
  const token = await createSessionToken(sessionSecret);
  c.header('Set-Cookie', buildSessionCookie(token, c.req.url));
  return c.json({ isAdmin: true });
});

app.post('/api/auth/logout', (c) => {
  c.header('Set-Cookie', buildClearSessionCookie(c.req.url));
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

  const data = await listPosts(c.env.DB, { type, tag, q, cursor, limit });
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
  const viewCount = await incrementPostView(c.env.DB, c.req.param('id'));
  if (viewCount === null) {
    return c.json({ error: '포스트를 찾을 수 없습니다.' }, 404);
  }
  return c.json({ viewCount });
});

app.get('/api/tags', async (c) => {
  const [tags, stats] = await Promise.all([
    fetchRankedTags(c.env.DB),
    getArchiveStats(c.env.DB),
  ]);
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
  let body: { url?: string } = {};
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
  const formData = await c.req.formData();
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
  await c.env.MEDIA.put(r2Key, bytes, {
    httpMetadata: {
      contentType: mimeType,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });

  await c.env.DB.prepare(
    `INSERT INTO post_media (id, post_id, r2_key, mime_type, size_bytes, alt, sort_order)
     VALUES (?, NULL, ?, ?, ?, ?, 0)`
  )
    .bind(id, r2Key, mimeType, file.size, alt)
    .run();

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

function parseSavePayload(raw: unknown): {
  ok: true;
  data: {
    type: PostType;
    title: string | null;
    body: string;
    linkUrl: string | null;
    linkTitle: string | null;
    linkDescription: string | null;
    linkImage: string | null;
    linkDomain: string | null;
    isPinned: boolean;
    tags: string[];
    media: { id: string; alt?: string }[];
  };
} | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: '잘못된 요청 본문입니다.' };
  }
  const obj = raw as Record<string, unknown>;
  const type = obj.type === 'note' || obj.type === 'news' ? obj.type : null;
  if (!type) {
    return { ok: false, error: 'type은 note 또는 news여야 합니다.' };
  }

  const body = typeof obj.body === 'string' ? obj.body.trim() : '';
  const linkUrl = typeof obj.linkUrl === 'string' && obj.linkUrl.trim() ? obj.linkUrl.trim() : null;
  if (!body && !linkUrl) {
    return { ok: false, error: '본문 또는 링크 URL 중 하나는 반드시 입력해야 합니다.' };
  }

  const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : null;
  if (type === 'note' && !title && !body) {
    return { ok: false, error: 'Note 제목 또는 본문을 입력해 주세요.' };
  }

  const tags = Array.isArray(obj.tags)
    ? obj.tags.filter((t): t is string => typeof t === 'string')
    : [];

  const media = Array.isArray(obj.media)
    ? obj.media
        .filter(
          (m): m is { id: string; alt?: string } =>
            Boolean(m && typeof m === 'object' && typeof (m as { id?: unknown }).id === 'string')
        )
        .slice(0, 4)
    : [];

  return {
    ok: true,
    data: {
      type,
      title,
      body: body || linkUrl || '',
      linkUrl,
      linkTitle: typeof obj.linkTitle === 'string' ? obj.linkTitle : null,
      linkDescription: typeof obj.linkDescription === 'string' ? obj.linkDescription : null,
      linkImage: typeof obj.linkImage === 'string' ? obj.linkImage : null,
      linkDomain: typeof obj.linkDomain === 'string' ? obj.linkDomain : null,
      isPinned: Boolean(obj.isPinned),
      tags,
      media,
    },
  };
}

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

  const item = await savePost(c.env.DB, c.env.MEDIA, parsed.data);
  return c.json({ item }, 201);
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
    return c.json({ error: err instanceof Error ? err.message : '수정 실패' }, 404);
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

app.get('/rss.xml', async (c) => {
  const cfg = getAppConfig(c.env, c.req.url);
  const { items } = await listPosts(c.env.DB, { type: 'all', limit: 30 });
  const xml = generateRssXml(items, cfg.siteOrigin);
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
});

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

app.get('/p/:id', async (c) => {
  const assetRes = await c.env.ASSETS.fetch(new Request(new URL('/', c.req.url).toString(), c.req.raw));
  const post = await getPostById(c.env.DB, c.req.param('id'));
  if (!post) {
    return assetRes;
  }

  const cfg = getAppConfig(c.env, c.req.url);
  const pageTitle = post.title
    ? `${post.title} — FeedLog`
    : post.linkTitle
      ? `${post.linkTitle} — FeedLog`
      : `FeedLog (${post.type === 'note' ? 'Note' : 'News'})`;

  const description = (post.body || post.linkDescription || '').replace(/\s+/g, ' ').slice(0, 180);
  const firstMedia = post.media[0];
  const ogImage = firstMedia
    ? buildMediaUrl(firstMedia.r2Key, firstMedia.mimeType, 'feed', cfg.mediaOrigin)
    : post.linkImage || `${cfg.siteOrigin}/og-default.svg`;
  const canonicalUrl = `${cfg.siteOrigin}/p/${post.id}`;

  const transformed = new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(pageTitle);
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute('content', escapeAttr(pageTitle));
      },
    })
    .on('meta[property="og:description"], meta[name="description"]', {
      element(el) {
        el.setAttribute('content', escapeAttr(description));
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute('content', escapeAttr(canonicalUrl));
      },
    })
    .on('meta[property="og:image"]', {
      element(el) {
        el.setAttribute('content', escapeAttr(ogImage));
      },
    })
    .on('link[rel="canonical"]', {
      element(el) {
        el.setAttribute('href', escapeAttr(canonicalUrl));
      },
    })
    .transform(assetRes);

  return transformed;
});

app.all('*', (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
