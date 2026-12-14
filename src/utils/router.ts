import type { FeedSort } from '../../shared/types.ts';
import type { FeedTab } from '../components/LeftFloatingRail.tsx';

export interface InitialRoute {
  tab: FeedTab;
  tag: string | null;
  q: string;
  sort: FeedSort;
  detailId: string | null;
  openAdmin: boolean;
  /** /admin/compose — 어드민 작성 전용 페이지 */
  compose: boolean;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function readInitialRoute(): InitialRoute {
  if (typeof window === 'undefined') {
    return { tab: 'all', tag: null, q: '', sort: 'latest', detailId: null, openAdmin: false, compose: false };
  }
  const url = new URL(window.location.href);
  const path = url.pathname;
  const detailMatch = path.match(/^\/p\/([^/]+)$/);
  const typeParam = url.searchParams.get('type');
  const tab: FeedTab = typeParam === 'note' || typeParam === 'news' ? typeParam : 'all';
  const sort: FeedSort = url.searchParams.get('sort') === 'views' ? 'views' : 'latest';

  return {
    tab,
    tag: url.searchParams.get('tag'),
    q: url.searchParams.get('q') ?? '',
    sort,
    detailId: detailMatch ? safeDecode(detailMatch[1]) : null,
    openAdmin: path === '/admin',
    compose: path === '/admin/compose',
  };
}

/** 피드 필터 상태를 URL 쿼리 파라미터로 변환한다 (bookmarks 탭은 파라미터 없음). */
export function buildFeedSearchParams(
  tab: FeedTab,
  tag: string | null,
  query: string,
  sort: FeedSort = 'latest'
): URLSearchParams {
  const params = new URLSearchParams();
  if (tab === 'note' || tab === 'news') {
    params.set('type', tab);
  }
  if (sort === 'views') {
    params.set('sort', 'views');
  }
  if (tag) {
    params.set('tag', tag);
  }
  const trimmed = query.trim();
  if (trimmed) {
    params.set('q', trimmed);
  }
  return params;
}
