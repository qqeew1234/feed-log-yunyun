import type { ReactNode } from 'react';
import type { ArchiveStats } from '../../shared/types.ts';
import { BookmarkIcon, FileTextIcon, LayersIcon, NewspaperIcon } from './Icons.tsx';
import type { FeedTab } from './LeftFloatingRail.tsx';

interface FeedToolbarProps {
  activeTab: FeedTab;
  onSelectTab: (tab: FeedTab) => void;
  bookmarkCount: number;
  stats: ArchiveStats;
}

/* Stitch tabs-with-icon: 아이콘 + 라벨 + mono 카운트 (모바일은 아이콘 숨김) */
const TABS: {
  value: FeedTab;
  label: string;
  icon: () => ReactNode;
  count: (stats: ArchiveStats, bookmarkCount: number) => number;
}[] = [
  { value: 'all', label: '전체', icon: () => <LayersIcon width={16} height={16} />, count: (s) => s.totalCount },
  { value: 'note', label: 'Note', icon: () => <FileTextIcon width={16} height={16} />, count: (s) => s.noteCount },
  { value: 'news', label: 'News', icon: () => <NewspaperIcon width={16} height={16} />, count: (s) => s.newsCount },
  {
    value: 'bookmarks',
    label: '저장함',
    icon: () => <BookmarkIcon width={16} height={16} />,
    count: (_s, bookmarkCount) => bookmarkCount,
  },
];

export function FeedToolbar({ activeTab, onSelectTab, bookmarkCount, stats }: FeedToolbarProps) {
  return (
    <div className="feed-tabs" role="tablist" aria-label="피드 분류">
      {TABS.map((tab) => {
        const isActive = activeTab === tab.value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            id={`feed-tab-${tab.value}`}
            aria-selected={isActive}
            className={`feed-tab${isActive ? ' is-active' : ''}`}
            onClick={() => onSelectTab(tab.value)}
          >
            <span className="feed-tab-icon" aria-hidden="true">
              {tab.icon()}
            </span>
            <span>{tab.label}</span>
            <span className="feed-tab-count">{tab.count(stats, bookmarkCount)}</span>
          </button>
        );
      })}
    </div>
  );
}
