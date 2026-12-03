import type { ArchiveStats, TagSummary } from '../../shared/types.ts';
import {
  BookmarkIcon,
  FlameIcon,
  LockIcon,
  MoonIcon,
  RssIcon,
  SparkleIcon,
  SunIcon,
  UnlockIcon,
} from './Icons.tsx';
import type { FeedTab } from './LeftFloatingRail.tsx';

interface MobileTopBarProps {
  activeTab: FeedTab;
  onSelectTab: (tab: FeedTab) => void;
  tags: TagSummary[];
  selectedTag: string | null;
  onSelectTag: (slug: string | null) => void;
  stats: ArchiveStats;
  bookmarkCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
  isAdmin: boolean;
  onAdminAction: () => void;
  onResetAll: () => void;
}

export function MobileTopBar({
  activeTab,
  onSelectTab,
  tags,
  selectedTag,
  onSelectTag,
  stats,
  bookmarkCount,
  isDark,
  onToggleTheme,
  isAdmin,
  onAdminAction,
  onResetAll,
}: MobileTopBarProps) {
  return (
    <header className="glass-panel mobile-topbar">
      <div className="mobile-topbar-row">
        <a
          href="/"
          className="brand-lockup"
          onClick={(e) => {
            e.preventDefault();
            onResetAll();
          }}
        >
          <span className="brand-icon-box">
            <img src="/logo.svg" alt="" width={40} height={40} />
          </span>
          <div>
            <div className="brand-name">FeedLog</div>
            <div className="brand-handle">@yunyun · Note + News</div>
          </div>
        </a>

        <div className="topbar-actions">
          <a
            href="/rss.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="glass-btn icon-square-btn"
            aria-label="RSS 피드"
          >
            <RssIcon />
          </a>
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={onToggleTheme}
            aria-label={isDark ? '라이트 테마' : '다크 테마'}
          >
            {isDark ? <SunIcon /> : <MoonIcon />}
          </button>
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={onAdminAction}
            aria-label={isAdmin ? '어드민 로그아웃' : '어드민 로그인'}
          >
            {isAdmin ? <UnlockIcon /> : <LockIcon />}
          </button>
        </div>
      </div>

      <div className="segment-tabs" role="tablist" aria-label="콘텐츠 종류">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'all'}
          className={`segment-tab-btn ${activeTab === 'all' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('all')}
        >
          전부 ({stats.totalCount})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'note'}
          className={`segment-tab-btn ${activeTab === 'note' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('note')}
        >
          Note ({stats.noteCount})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'news'}
          className={`segment-tab-btn ${activeTab === 'news' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('news')}
        >
          News ({stats.newsCount})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bookmarks'}
          className={`segment-tab-btn ${activeTab === 'bookmarks' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('bookmarks')}
        >
          <BookmarkIcon filled={activeTab === 'bookmarks'} width={14} height={14} />
          {bookmarkCount}
        </button>
      </div>

      {tags.length > 0 && (
        <div className="mobile-tag-strip" aria-label="태그 필터">
          <button
            type="button"
            className={`mobile-tag-chip ${selectedTag === null ? 'is-active' : ''}`}
            onClick={() => onSelectTag(null)}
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
              >
                {tag.isHot && <FlameIcon style={{ color: isActive ? '#fff' : 'var(--hot-badge-text)' }} />}
                {tag.isNew && <SparkleIcon style={{ color: isActive ? '#fff' : 'var(--new-badge-text)' }} />}
                <span>#{tag.name}</span>
                <span style={{ opacity: 0.78 }}>{tag.postCount}</span>
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
