import type { ReactNode } from 'react';
import type { ArchiveStats, FeedSort, TagSummary } from '../../shared/types.ts';
import { BookmarkIcon, FileTextIcon, LayersIcon, NewspaperIcon } from './Icons.tsx';
import type { FeedTab } from './LeftFloatingRail.tsx';

interface FeedToolbarProps {
  activeTab: FeedTab;
  onSelectTab: (tab: FeedTab) => void;
  sort: FeedSort;
  onSelectSort: (sort: FeedSort) => void;
  tags: TagSummary[];
  selectedTag: string | null;
  onSelectTag: (slug: string | null) => void;
  bookmarkCount: number;
  stats: ArchiveStats;
}

/* Stitch tabs-with-icon 규약: 아이콘 + 라벨 + mono 카운트 */
const TYPE_OPTIONS: {
  value: FeedTab;
  label: string;
  icon: () => ReactNode;
  count: (stats: ArchiveStats) => number;
}[] = [
  { value: 'all', label: '전체', icon: () => <LayersIcon width={15} height={15} />, count: (s) => s.totalCount },
  { value: 'note', label: 'Note', icon: () => <FileTextIcon width={15} height={15} />, count: (s) => s.noteCount },
  { value: 'news', label: 'News', icon: () => <NewspaperIcon width={15} height={15} />, count: (s) => s.newsCount },
];

const SORT_OPTIONS: { value: FeedSort; label: string }[] = [
  { value: 'latest', label: '최신순' },
  { value: 'views', label: '조회순' },
];

/**
 * 검색바 바로 아래 탐색 툴바 (모바일·태블릿 전용).
 * 좌측 레일이 숨는 구간에서 타입 필터·정렬을 제공하고,
 * 데스크톱에서는 레일(필터)과 검색바 통합 정렬이 담당해 이 툴바를 숨긴다.
 * 태그 스트립은 우측 태그 패널이 없는 화면(< 900px)에서만 CSS로 노출한다.
 */
export function FeedToolbar({
  activeTab,
  onSelectTab,
  sort,
  onSelectSort,
  tags,
  selectedTag,
  onSelectTag,
  bookmarkCount,
  stats,
}: FeedToolbarProps) {
  return (
    <div className="feed-toolbar">
      <div className="feed-toolbar-row">
        <div className="feed-toolbar-group feed-toolbar-type" role="group" aria-label="콘텐츠 종류">
          {TYPE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`feed-toolbar-btn ${activeTab === option.value ? 'is-active' : ''}`}
              onClick={() => onSelectTab(option.value)}
              aria-pressed={activeTab === option.value}
            >
              {option.icon()}
              <span>{option.label}</span>
              <span className="feed-toolbar-count">{option.count(stats)}</span>
            </button>
          ))}
          <button
            type="button"
            className={`feed-toolbar-btn ${activeTab === 'bookmarks' ? 'is-active' : ''}`}
            onClick={() => onSelectTab('bookmarks')}
            aria-pressed={activeTab === 'bookmarks'}
            aria-label={`저장함 (${bookmarkCount}개)`}
            title={`저장함 (${bookmarkCount}개)`}
          >
            <BookmarkIcon filled={activeTab === 'bookmarks'} width={15} height={15} />
            <span>저장함</span>
            <span className="feed-toolbar-count">{bookmarkCount}</span>
          </button>
        </div>

        <div className="feed-toolbar-group feed-toolbar-sort" role="group" aria-label="정렬">
          {SORT_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`feed-toolbar-btn ${sort === option.value ? 'is-active' : ''}`}
              onClick={() => onSelectSort(option.value)}
              aria-pressed={sort === option.value}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {tags.length > 0 && (
        <div className="mobile-tag-strip feed-toolbar-tags" aria-label="태그 필터" role="group">
          <button
            type="button"
            className={`mobile-tag-chip ${selectedTag === null ? 'is-active' : ''}`}
            onClick={() => onSelectTag(null)}
            aria-pressed={selectedTag === null}
          >
            전체 태그
          </button>
          {tags.map((tag) => {
            const isActive = selectedTag === tag.slug;
            return (
              <button
                key={tag.id}
                type="button"
                className={`mobile-tag-chip ${isActive ? 'is-active' : ''}`}
                onClick={() => onSelectTag(isActive ? null : tag.slug)}
                aria-pressed={isActive}
              >
                <span>#{tag.name}</span>
                <span className="mobile-tag-count">{tag.postCount}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
