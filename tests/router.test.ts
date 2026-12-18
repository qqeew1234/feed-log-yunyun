import { describe, expect, it } from 'vitest';
import { buildFeedSearchParams, readInitialRoute } from '../src/utils/router.ts';

describe('buildFeedSearchParams', () => {
  it('includes type only for note/news tabs', () => {
    expect(buildFeedSearchParams('all', null, '').toString()).toBe('');
    expect(buildFeedSearchParams('bookmarks', null, '').toString()).toBe('');
    expect(buildFeedSearchParams('note', null, '').toString()).toBe('type=note');
    expect(buildFeedSearchParams('news', 'ai', ' 검색어 ').toString()).toBe('type=news&tag=ai&q=%EA%B2%80%EC%83%89%EC%96%B4');
  });

  it('includes sort only for views', () => {
    expect(buildFeedSearchParams('all', null, '', 'latest').toString()).toBe('');
    expect(buildFeedSearchParams('all', null, '', 'views').toString()).toBe('sort=views');
    expect(buildFeedSearchParams('news', null, '', 'views').toString()).toBe('type=news&sort=views');
  });

  it('preserves round-trip through URLSearchParams', () => {
    const params = buildFeedSearchParams('note', 'cloud-flare', 'd1');
    expect(params.get('type')).toBe('note');
    expect(params.get('tag')).toBe('cloud-flare');
    expect(params.get('q')).toBe('d1');
  });
});

describe('readInitialRoute (non-browser)', () => {
  it('returns defaults when window is unavailable', () => {
    expect(readInitialRoute()).toEqual({
      tab: 'all',
      tag: null,
      q: '',
      sort: 'latest',
      detailId: null,
      openAdmin: false,
      compose: false,
      legal: null,
    });
  });
});
