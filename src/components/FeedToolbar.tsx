import type { FeedSort, TagSummary } from '../../shared/types.ts';
import { BookmarkIcon, FlameIcon, SparkleIcon } from './Icons.tsx';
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
}

const TYPE_OPTIONS: { value: FeedTab; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'note', label: 'Note' },
  { value: 'news', label: 'News' },
];

const SORT_OPTIONS: { value: FeedSort; label: string }[] = [
  { value: 'latest', label: '최신순' },
  { value: 'views', label: '조회순' },
];

/**
 * 검색바 바로 아래 탐색 툴바 — 타입 필터 + 정렬.
 * 모바일에서 사이드바 레일이 접혀도 탐색 흐름이 유지된다.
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
}: FeedToolbarProps) {
  return (
    <div className="feed-toolbar">
      <div className="feed-toolbar-row">
        <div className="feed-toolbar-group" role="group" aria-label="콘텐츠 종류">
          {TYPE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`feed-toolbar-btn ${activeTab === option.value ? 'is-active' : ''}`}
              onClick={() => onSelectTab(option.value)}
              aria-pressed={activeTab === option.value}
            >
              {option.label}
            </button>
          ))}
          <button
            type="button"
            className={`feed-toolbar-btn feed-toolbar-btn--icon ${activeTab === 'bookmarks' ? 'is-active' : ''}`}
            onClick={() => onSelectTab('bookmarks')}
            aria-pressed={activeTab === 'bookmarks'}
            aria-label={`저장함 (${bookmarkCount}개)`}
            title={`저장함 (${bookmarkCount}개)`}
          >
            <BookmarkIcon filled={activeTab === 'bookmarks'} width={15} height={15} />
          </button>
        </div>

        <div className="feed-toolbar-group" role="group" aria-label="정렬">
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
                {tag.isHot && <FlameIcon className="mobile-tag-icon mobile-tag-icon--hot" />}
                {tag.isNew && <SparkleIcon className="mobile-tag-icon mobile-tag-icon--new" />}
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
