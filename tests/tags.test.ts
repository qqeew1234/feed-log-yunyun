import { describe, expect, it } from 'vitest';
import { normalizeTagInput, normalizeTagList, rankTags, type RawTagRow } from '../worker/lib/tags.ts';

describe('tag normalization', () => {
  it('strips leading hash and creates clean Unicode slug', () => {
    expect(normalizeTagInput('#AI Infra')).toEqual({ name: 'AI Infra', slug: 'ai-infra' });
    expect(normalizeTagInput('  #클라우드플레어  ')).toEqual({
      name: '클라우드플레어',
      slug: '클라우드플레어',
    });
    expect(normalizeTagInput('###')).toBeNull();
  });

  it('deduplicates tags by slug', () => {
    expect(normalizeTagList(['#AI', 'ai', '#Cloudflare'])).toEqual([
      { name: 'AI', slug: 'ai' },
      { name: 'Cloudflare', slug: 'cloudflare' },
    ]);
  });
});

describe('rankTags (72h 신규 + view-count top 핫)', () => {
  const now = Date.parse('2026-11-25T12:00:00.000Z');
  const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000).toISOString();

  it('marks tags created within 72h as isNew and promotes them above older general tags', () => {
    const rows: RawTagRow[] = [
      {
        id: 1,
        name: 'OldGeneral',
        slug: 'oldgeneral',
        postCount: 10,
        totalViews: 0,
        createdAt: hoursAgo(73),
        lastUsedAt: hoursAgo(2),
      },
      {
        id: 2,
        name: 'Fresh71h',
        slug: 'fresh71h',
        postCount: 1,
        totalViews: 0,
        createdAt: hoursAgo(71),
        lastUsedAt: hoursAgo(71),
      },
    ];

    const ranked = rankTags(rows, now);
    expect(ranked.map((t) => t.slug)).toEqual(['fresh71h', 'oldgeneral']);
    expect(ranked[0].isNew).toBe(true);
    expect(ranked[0].isHot).toBe(false);
    expect(ranked[1].isNew).toBe(false);
  });

  it('promotes top 3 tags by totalViews as isHot above 신규 and general tags', () => {
    const rows: RawTagRow[] = [
      { id: 1, name: 'LowView', slug: 'low', postCount: 5, totalViews: 10, createdAt: hoursAgo(200), lastUsedAt: hoursAgo(5) },
      { id: 2, name: 'Hot3', slug: 'hot3', postCount: 2, totalViews: 50, createdAt: hoursAgo(200), lastUsedAt: hoursAgo(10) },
      { id: 3, name: 'Hot1', slug: 'hot1', postCount: 4, totalViews: 180, createdAt: hoursAgo(120), lastUsedAt: hoursAgo(1) },
      { id: 4, name: 'FreshNew', slug: 'fresh', postCount: 1, totalViews: 0, createdAt: hoursAgo(4), lastUsedAt: hoursAgo(4) },
      { id: 5, name: 'HotAndNew', slug: 'hot-new', postCount: 2, totalViews: 95, createdAt: hoursAgo(12), lastUsedAt: hoursAgo(2) },
    ];

    const ranked = rankTags(rows, now);
    expect(ranked.map((t) => t.slug)).toEqual(['hot1', 'hot-new', 'hot3', 'fresh', 'low']);
    expect(ranked[0]).toMatchObject({ slug: 'hot1', isHot: true, isNew: false });
    expect(ranked[1]).toMatchObject({ slug: 'hot-new', isHot: true, isNew: true });
    expect(ranked[2]).toMatchObject({ slug: 'hot3', isHot: true, isNew: false });
    expect(ranked[3]).toMatchObject({ slug: 'fresh', isHot: false, isNew: true });
    expect(ranked[4]).toMatchObject({ slug: 'low', isHot: false, isNew: false });
  });

  it('excludes zero-post tags', () => {
    const rows: RawTagRow[] = [
      { id: 1, name: 'Orphan', slug: 'orphan', postCount: 0, totalViews: 100, createdAt: hoursAgo(1), lastUsedAt: hoursAgo(1) },
    ];
    expect(rankTags(rows, now)).toEqual([]);
  });
});
