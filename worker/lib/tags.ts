import type { TagSummary } from '../../shared/types.ts';

export const NEW_TAG_WINDOW_MS = 72 * 60 * 60 * 1000;
export const HOT_TAG_LIMIT = 3;

export interface RawTagRow {
  id: number;
  name: string;
  slug: string;
  postCount: number;
  totalViews: number;
  createdAt: string;
  lastUsedAt: string;
}

export interface NormalizedTag {
  name: string;
  slug: string;
}

/**
 * Normalizes a tag label into a clean display name and URL-safe Unicode slug.
 */
export function normalizeTagInput(raw: string): NormalizedTag | null {
  const trimmed = raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').trim();
  if (!trimmed) return null;

  const displayName = trimmed.slice(0, 32);
  const slug = displayName
    .toLowerCase()
    .replace(/[\s_/]+/g, '-')
    .replace(/[^\p{L}\p{N}-]/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!slug) return null;
  return { name: displayName, slug };
}

export function normalizeTagList(inputs: string[]): NormalizedTag[] {
  const seen = new Set<string>();
  const result: NormalizedTag[] = [];
  for (const raw of inputs) {
    const normalized = normalizeTagInput(raw);
    if (!normalized || seen.has(normalized.slug)) continue;
    seen.add(normalized.slug);
    result.push(normalized);
    if (result.length >= 10) break;
  }
  return result;
}

/**
 * Ranks active tags and attaches `isHot` (top view-count tier) and `isNew` (<= 72h).
 * Sort priority: Hot -> New -> General.
 */
export function rankTags(rows: RawTagRow[], nowMs = Date.now()): TagSummary[] {
  const active = rows.filter((row) => row.postCount > 0);

  const hotCandidates = active
    .filter((row) => row.totalViews > 0)
    .slice()
    .sort((a, b) => {
      if (b.totalViews !== a.totalViews) return b.totalViews - a.totalViews;
      if (b.postCount !== a.postCount) return b.postCount - a.postCount;
      return b.lastUsedAt.localeCompare(a.lastUsedAt);
    })
    .slice(0, HOT_TAG_LIMIT);

  const hotIds = new Set(hotCandidates.map((row) => row.id));

  const enriched: TagSummary[] = active.map((row) => {
    const createdMs = Date.parse(row.createdAt);
    const isNew = Number.isFinite(createdMs) && nowMs - createdMs >= 0 && nowMs - createdMs <= NEW_TAG_WINDOW_MS;
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      postCount: row.postCount,
      totalViews: row.totalViews,
      createdAt: row.createdAt,
      lastUsedAt: row.lastUsedAt,
      isHot: hotIds.has(row.id),
      isNew,
    };
  });

  enriched.sort((a, b) => {
    if (a.isHot !== b.isHot) return a.isHot ? -1 : 1;
    if (a.isHot && b.isHot) {
      if (b.totalViews !== a.totalViews) return b.totalViews - a.totalViews;
      if (b.postCount !== a.postCount) return b.postCount - a.postCount;
      return b.lastUsedAt.localeCompare(a.lastUsedAt);
    }

    if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
    if (a.isNew && b.isNew) {
      const createdCmp = b.createdAt.localeCompare(a.createdAt);
      if (createdCmp !== 0) return createdCmp;
      return b.totalViews - a.totalViews;
    }

    if (b.totalViews !== a.totalViews) return b.totalViews - a.totalViews;
    if (b.postCount !== a.postCount) return b.postCount - a.postCount;
    return b.lastUsedAt.localeCompare(a.lastUsedAt);
  });

  return enriched;
}

export async function fetchRankedTags(db: D1Database): Promise<TagSummary[]> {
  const { results } = await db
    .prepare(
      `SELECT
         t.id AS id,
         t.name AS name,
         t.slug AS slug,
         t.created_at AS createdAt,
         COUNT(pt.post_id) AS postCount,
         COALESCE(SUM(p.view_count), 0) AS totalViews,
         MAX(p.created_at) AS lastUsedAt
       FROM tags t
       INNER JOIN post_tags pt ON pt.tag_id = t.id
       INNER JOIN posts p ON p.id = pt.post_id
       GROUP BY t.id
       HAVING COUNT(pt.post_id) > 0`
    )
    .all<RawTagRow>();

  return rankTags(results ?? []);
}
