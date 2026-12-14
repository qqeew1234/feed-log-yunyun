import type {
  ArchiveStats,
  FeedResponse,
  FeedSort,
  PostItem,
  PostMedia,
  PostTagRef,
  PostType,
} from '../../shared/types.ts';
import { normalizeTagList } from './tags.ts';

interface PostRow {
  id: string;
  type: PostType;
  title: string | null;
  body: string;
  linkUrl: string | null;
  linkTitle: string | null;
  linkDescription: string | null;
  linkImage: string | null;
  linkDomain: string | null;
  isPinned: number;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SavePostInput {
  type: PostType;
  title?: string | null;
  body: string;
  linkUrl?: string | null;
  linkTitle?: string | null;
  linkDescription?: string | null;
  linkImage?: string | null;
  linkDomain?: string | null;
  isPinned?: boolean;
  tags?: string[];
  media?: { id: string; alt?: string }[];
}

export interface ListPostsQuery {
  type?: 'all' | PostType;
  tag?: string;
  q?: string;
  sort?: FeedSort;
  cursor?: string;
  limit?: number;
  /** false면 응답 stats를 0으로 채우고 통계 쿼리를 건너뜀 (호출자가 /api/tags로 별도 조회할 때) */
  includeStats?: boolean;
}

const EMPTY_STATS: ArchiveStats = {
  totalCount: 0,
  noteCount: 0,
  newsCount: 0,
  totalViews: 0,
  tagCount: 0,
};

export function generateId(length = 12): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, length);
}

export function encodeCursor(row: {
  isPinned: number;
  createdAt: string;
  id: string;
  viewCount?: number;
}): string {
  return `${row.isPinned}|${row.createdAt}|${row.id}|${Math.max(0, Math.trunc(row.viewCount ?? 0))}`;
}

export function decodeCursor(
  cursor: string | undefined
): { isPinned: number; createdAt: string; id: string; viewCount: number } | null {
  if (!cursor) return null;
  const parts = cursor.split('|');
  // 기존 3필드 커서(`pinned|createdAt|id`)도 조회순 정렬 전환기 호환을 위해 허용한다.
  if (parts.length !== 3 && parts.length !== 4) return null;
  const isPinned = Number(parts[0]);
  const createdAt = parts[1];
  const id = parts[2];
  const viewCount = parts.length === 4 ? Number(parts[3]) : 0;
  if ((isPinned !== 0 && isPinned !== 1) || !createdAt || !id) return null;
  if (!Number.isFinite(viewCount) || viewCount < 0) return null;
  return { isPinned, createdAt, id, viewCount };
}

export function buildFtsMatchQuery(raw: string): string | null {
  const tokens = raw
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/["'*^()]/g, '').trim())
    .filter((t) => t.length >= 1)
    .slice(0, 6);
  if (tokens.length === 0) return null;
  return tokens.map((t) => `"${t}"*`).join(' AND ');
}

export async function getArchiveStats(db: D1Database): Promise<ArchiveStats> {
  const [postStats, tagStats] = await Promise.all([
    db
      .prepare(
        `SELECT
           COUNT(*) AS totalCount,
           COALESCE(SUM(CASE WHEN type = 'note' THEN 1 ELSE 0 END), 0) AS noteCount,
           COALESCE(SUM(CASE WHEN type = 'news' THEN 1 ELSE 0 END), 0) AS newsCount,
           COALESCE(SUM(view_count), 0) AS totalViews
         FROM posts`
      )
      .first<{ totalCount: number; noteCount: number; newsCount: number; totalViews: number }>(),
    db
      .prepare(`SELECT COUNT(DISTINCT tag_id) AS tagCount FROM post_tags`)
      .first<{ tagCount: number }>(),
  ]);

  return {
    totalCount: Number(postStats?.totalCount ?? 0),
    noteCount: Number(postStats?.noteCount ?? 0),
    newsCount: Number(postStats?.newsCount ?? 0),
    totalViews: Number(postStats?.totalViews ?? 0),
    tagCount: Number(tagStats?.tagCount ?? 0),
  };
}

async function hydratePosts(db: D1Database, rows: PostRow[]): Promise<PostItem[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(',');

  const [tagResult, mediaResult] = await Promise.all([
    db
      .prepare(
        `SELECT pt.post_id AS postId, t.id AS id, t.name AS name, t.slug AS slug
         FROM post_tags pt
         INNER JOIN tags t ON t.id = pt.tag_id
         WHERE pt.post_id IN (${placeholders})
         ORDER BY t.id ASC`
      )
      .bind(...ids)
      .all<{ postId: string; id: number; name: string; slug: string }>(),
    db
      .prepare(
        `SELECT id, post_id AS postId, r2_key AS r2Key, mime_type AS mimeType,
                size_bytes AS sizeBytes, alt, sort_order AS sortOrder
         FROM post_media
         WHERE post_id IN (${placeholders})
         ORDER BY sort_order ASC, created_at ASC`
      )
      .bind(...ids)
      .all<PostMedia & { postId: string }>(),
  ]);

  const tagsByPost = new Map<string, PostTagRef[]>();
  for (const row of tagResult.results ?? []) {
    const list = tagsByPost.get(row.postId) ?? [];
    list.push({ id: row.id, name: row.name, slug: row.slug });
    tagsByPost.set(row.postId, list);
  }

  const mediaByPost = new Map<string, PostMedia[]>();
  for (const row of mediaResult.results ?? []) {
    const list = mediaByPost.get(row.postId) ?? [];
    list.push({
      id: row.id,
      r2Key: row.r2Key,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      alt: row.alt,
      sortOrder: row.sortOrder,
    });
    mediaByPost.set(row.postId, list);
  }

  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    linkUrl: row.linkUrl,
    linkTitle: row.linkTitle,
    linkDescription: row.linkDescription,
    linkImage: row.linkImage,
    linkDomain: row.linkDomain,
    isPinned: row.isPinned === 1,
    viewCount: Number(row.viewCount ?? 0),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    tags: tagsByPost.get(row.id) ?? [],
    media: mediaByPost.get(row.id) ?? [],
  }));
}

export async function getPostById(db: D1Database, id: string): Promise<PostItem | null> {
  const row = await db
    .prepare(
      `SELECT id, type, title, body,
              link_url AS linkUrl, link_title AS linkTitle, link_description AS linkDescription,
              link_image AS linkImage, link_domain AS linkDomain,
              is_pinned AS isPinned, view_count AS viewCount,
              created_at AS createdAt, updated_at AS updatedAt
       FROM posts
       WHERE id = ?`
    )
    .bind(id)
    .first<PostRow>();

  if (!row) return null;
  const [item] = await hydratePosts(db, [row]);
  return item ?? null;
}

export async function listPosts(db: D1Database, query: ListPostsQuery): Promise<FeedResponse> {
  const rawLimit = query.limit ?? 20;
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.trunc(rawLimit), 1), 50)
    : 20;
  const where: string[] = [];
  const params: unknown[] = [];

  if (query.type === 'note' || query.type === 'news') {
    where.push('p.type = ?');
    params.push(query.type);
  }

  if (query.tag && query.tag.trim()) {
    where.push(
      `EXISTS (
         SELECT 1 FROM post_tags pt
         INNER JOIN tags t ON t.id = pt.tag_id
         WHERE pt.post_id = p.id AND t.slug = ?
       )`
    );
    params.push(query.tag.trim().toLowerCase());
  }

  const q = query.q?.trim() ?? '';
  if (q) {
    const likePattern = `%${q.replace(/[%_]/g, '\\$&')}%`;
    const ftsQuery = buildFtsMatchQuery(q);
    if (ftsQuery) {
      where.push(
        `(
          p.id IN (SELECT post_id FROM posts_fts WHERE posts_fts MATCH ?)
          OR COALESCE(p.title, '') LIKE ? ESCAPE '\\'
          OR p.body LIKE ? ESCAPE '\\'
          OR COALESCE(p.link_title, '') LIKE ? ESCAPE '\\'
          OR COALESCE(p.link_domain, '') LIKE ? ESCAPE '\\'
        )`
      );
      params.push(ftsQuery, likePattern, likePattern, likePattern, likePattern);
    } else {
      where.push(
        `(
          COALESCE(p.title, '') LIKE ? ESCAPE '\\'
          OR p.body LIKE ? ESCAPE '\\'
          OR COALESCE(p.link_title, '') LIKE ? ESCAPE '\\'
          OR COALESCE(p.link_domain, '') LIKE ? ESCAPE '\\'
        )`
      );
      params.push(likePattern, likePattern, likePattern, likePattern);
    }
  }

  const sort: FeedSort = query.sort === 'views' ? 'views' : 'latest';
  const cursor = decodeCursor(query.cursor);
  if (cursor) {
    if (sort === 'views') {
      where.push(
        `(
          p.view_count < ?
          OR (p.view_count = ? AND p.created_at < ?)
          OR (p.view_count = ? AND p.created_at = ? AND p.id < ?)
        )`
      );
      params.push(
        cursor.viewCount,
        cursor.viewCount,
        cursor.createdAt,
        cursor.viewCount,
        cursor.createdAt,
        cursor.id
      );
    } else {
      where.push(
        `(
          p.is_pinned < ?
          OR (p.is_pinned = ? AND p.created_at < ?)
          OR (p.is_pinned = ? AND p.created_at = ? AND p.id < ?)
        )`
      );
      params.push(
        cursor.isPinned,
        cursor.isPinned,
        cursor.createdAt,
        cursor.isPinned,
        cursor.createdAt,
        cursor.id
      );
    }
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  // 조회순은 고정 게시물 우선순위를 벗어나 조회수 자체를 정렬 키로 삼는다.
  const orderBy =
    sort === 'views'
      ? 'p.view_count DESC, p.created_at DESC, p.id DESC'
      : 'p.is_pinned DESC, p.created_at DESC, p.id DESC';
  const sql = `
    SELECT p.id, p.type, p.title, p.body,
           p.link_url AS linkUrl, p.link_title AS linkTitle, p.link_description AS linkDescription,
           p.link_image AS linkImage, p.link_domain AS linkDomain,
           p.is_pinned AS isPinned, p.view_count AS viewCount,
           p.created_at AS createdAt, p.updated_at AS updatedAt
    FROM posts p
    ${whereSql}
    ORDER BY ${orderBy}
    LIMIT ?
  `;

  const [{ results }, stats] = await Promise.all([
    db.prepare(sql).bind(...params, limit + 1).all<PostRow>(),
    query.includeStats === false ? Promise.resolve(EMPTY_STATS) : getArchiveStats(db),
  ]);

  const rows = results ?? [];
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const items = await hydratePosts(db, pageRows);
  const lastRow = pageRows[pageRows.length - 1];

  return {
    items,
    nextCursor: hasMore && lastRow ? encodeCursor(lastRow) : null,
    stats,
  };
}

async function syncPostFts(db: D1Database, postId: string): Promise<void> {
  const post = await getPostById(db, postId);
  if (!post) {
    await db.prepare(`DELETE FROM posts_fts WHERE post_id = ?`).bind(postId).run();
    return;
  }

  const tagsText = post.tags.map((t) => `${t.name} ${t.slug}`).join(' ');
  await db.batch([
    db.prepare(`DELETE FROM posts_fts WHERE post_id = ?`).bind(postId),
    db
      .prepare(
        `INSERT INTO posts_fts (post_id, title, body, link_title, link_domain, tags_text)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(
        post.id,
        post.title ?? '',
        post.body,
        post.linkTitle ?? '',
        post.linkDomain ?? '',
        tagsText
      ),
  ]);
}

export async function savePost(
  db: D1Database,
  bucket: R2Bucket,
  input: SavePostInput,
  existingId?: string
): Promise<PostItem> {
  const nowIso = new Date().toISOString();
  const postId = existingId ?? generateId(12);
  const title = input.title?.trim() ? input.title.trim().slice(0, 200) : null;
  const body = input.body.trim();
  const linkUrl = input.linkUrl?.trim() || null;
  const linkTitle = input.linkTitle?.trim() || null;
  const linkDescription = input.linkDescription?.trim() || null;
  const linkImage = input.linkImage?.trim() || null;
  // linkDomain은 항상 linkUrl에서 도출한다 (저장 시점에도 위조·스테일 값 차단).
  let linkDomain: string | null = null;
  if (linkUrl) {
    try {
      linkDomain = new URL(linkUrl).hostname.replace(/^www\./, '') || null;
    } catch {
      linkDomain = null;
    }
  }

  const isPinned = input.isPinned ? 1 : 0;

  if (existingId) {
    const existing = await db
      .prepare(`SELECT id FROM posts WHERE id = ?`)
      .bind(existingId)
      .first<{ id: string }>();
    if (!existing) {
      throw new Error('수정할 포스트를 찾을 수 없습니다.');
    }

    await db
      .prepare(
        `UPDATE posts
         SET type = ?, title = ?, body = ?,
             link_url = ?, link_title = ?, link_description = ?, link_image = ?, link_domain = ?,
             is_pinned = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(
        input.type,
        title,
        body,
        linkUrl,
        linkTitle,
        linkDescription,
        linkImage,
        linkDomain,
        isPinned,
        nowIso,
        existingId
      )
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO posts (
           id, type, title, body,
           link_url, link_title, link_description, link_image, link_domain,
           is_pinned, view_count, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
      )
      .bind(
        postId,
        input.type,
        title,
        body,
        linkUrl,
        linkTitle,
        linkDescription,
        linkImage,
        linkDomain,
        isPinned,
        nowIso,
        nowIso
      )
      .run();
  }

  // Sync tags: 태그 upsert(RETURNING id)를 배치로 일괄 실행 후 링크를 배치로 삽입
  const normalizedTags = normalizeTagList(input.tags ?? []);
  await db.prepare(`DELETE FROM post_tags WHERE post_id = ?`).bind(postId).run();

  if (normalizedTags.length > 0) {
    const upsertResults = await db.batch<{ id: number }>(
      normalizedTags.map((tag) =>
        db
          .prepare(
            `INSERT INTO tags (name, slug, created_at)
             VALUES (?, ?, ?)
             ON CONFLICT(slug) DO UPDATE SET slug = excluded.slug
             RETURNING id`
          )
          .bind(tag.name, tag.slug, nowIso)
      )
    );

    const linkStatements: D1PreparedStatement[] = [];
    for (let i = 0; i < normalizedTags.length; i++) {
      let tagId: number | undefined = upsertResults[i]?.results?.[0]?.id;
      if (tagId == null) {
        const tagRow = await db
          .prepare(`SELECT id FROM tags WHERE slug = ?`)
          .bind(normalizedTags[i].slug)
          .first<{ id: number }>();
        tagId = tagRow?.id;
      }
      if (tagId != null) {
        linkStatements.push(
          db
            .prepare(`INSERT OR IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)`)
            .bind(postId, tagId)
        );
      }
    }
    if (linkStatements.length > 0) {
      await db.batch(linkStatements);
    }
  }

  // Sync media attachments (max 4)
  const incomingMedia = (input.media ?? []).slice(0, 4);
  const incomingIds = new Set(incomingMedia.map((m) => m.id));

  if (existingId) {
    const { results: currentMedia } = await db
      .prepare(`SELECT id, r2_key AS r2Key FROM post_media WHERE post_id = ?`)
      .bind(postId)
      .all<{ id: string; r2Key: string }>();

    const removed = (currentMedia ?? []).filter((m) => !incomingIds.has(m.id));
    if (removed.length > 0) {
      await bucket.delete(removed.map((m) => m.r2Key));
      await db.batch(
        removed.map((item) => db.prepare(`DELETE FROM post_media WHERE id = ?`).bind(item.id))
      );
    }
  }

  if (incomingMedia.length > 0) {
    await db.batch(
      incomingMedia.map((item, i) =>
        db
          .prepare(
            `UPDATE post_media
             SET post_id = ?, sort_order = ?, alt = ?
             WHERE id = ? AND (post_id IS NULL OR post_id = ?)`
          )
          .bind(postId, i, (item.alt ?? '').slice(0, 180), item.id, postId)
      )
    );
  }

  await syncPostFts(db, postId);
  const saved = await getPostById(db, postId);
  if (!saved) {
    throw new Error('저장된 포스트를 불러오지 못했습니다.');
  }
  return saved;
}

export async function togglePostPin(db: D1Database, postId: string): Promise<PostItem | null> {
  const existing = await db
    .prepare(`SELECT is_pinned AS isPinned FROM posts WHERE id = ?`)
    .bind(postId)
    .first<{ isPinned: number }>();
  if (!existing) return null;

  const next = existing.isPinned === 1 ? 0 : 1;
  await db
    .prepare(`UPDATE posts SET is_pinned = ?, updated_at = ? WHERE id = ?`)
    .bind(next, new Date().toISOString(), postId)
    .run();
  return getPostById(db, postId);
}

export async function deletePost(db: D1Database, bucket: R2Bucket, postId: string): Promise<boolean> {
  const existing = await db
    .prepare(`SELECT id FROM posts WHERE id = ?`)
    .bind(postId)
    .first<{ id: string }>();
  if (!existing) return false;

  const { results: mediaRows } = await db
    .prepare(`SELECT r2_key AS r2Key FROM post_media WHERE post_id = ?`)
    .bind(postId)
    .all<{ r2Key: string }>();

  if (mediaRows && mediaRows.length > 0) {
    await bucket.delete(mediaRows.map((m) => m.r2Key));
  }

  // FK CASCADE 여부와 무관하게 자식 행을 명시적으로 정리 (고아 행 방지)
  await db.batch([
    db.prepare(`DELETE FROM post_tags WHERE post_id = ?`).bind(postId),
    db.prepare(`DELETE FROM post_media WHERE post_id = ?`).bind(postId),
    db.prepare(`DELETE FROM posts_fts WHERE post_id = ?`).bind(postId),
    db.prepare(`DELETE FROM posts WHERE id = ?`).bind(postId),
  ]);
  return true;
}

export async function incrementPostView(db: D1Database, postId: string): Promise<number | null> {
  const row = await db
    .prepare(`UPDATE posts SET view_count = view_count + 1 WHERE id = ? RETURNING view_count AS viewCount`)
    .bind(postId)
    .first<{ viewCount: number }>();
  return row ? Number(row.viewCount) : null;
}
