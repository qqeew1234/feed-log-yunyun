import { useEffect, useRef, useState } from 'react';
import type { ArchiveStats, TagSummary } from '../../shared/types.ts';
import {
  BookmarkIcon,
  FeedLogMark,
  FlameIcon,
  LockIcon,
  MoonIcon,
  RssIcon,
  SparkleIcon,
  SunIcon,
  UnlockIcon,
} from './Icons.tsx';
import type { FeedTab } from './LeftFloatingRail.tsx';
import { YunyunHubLogo } from './YunyunHubLogo.tsx';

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
  const [compact, setCompact] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 72);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // 데스크톱이 아닌 화면에서 검색창 sticky 오프셋에 쓸 실측 높이를 CSS 변수로 노출 (M8)
  useEffect(() => {
    const node = headerRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const update = () => {
      root.style.setProperty('--mobile-topbar-height', `${node.offsetHeight}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--mobile-topbar-height');
    };
  }, []);

  return (
    <header ref={headerRef} className={`glass-panel mobile-topbar ${compact ? 'is-compact' : ''}`}>
      <div className="mobile-topbar-row">
        <div className="brand-cluster">
          <YunyunHubLogo isDark={isDark} />
          <a
            href="/"
            className="brand-lockup"
            onClick={(e) => {
              e.preventDefault();
              onResetAll();
            }}
          >
            <span className="brand-icon-box">
              <FeedLogMark />
            </span>
            <div className="brand-text">
              <div className="brand-name">FeedLog</div>
              <div className="brand-handle">@yunyun</div>
              <div className="brand-tagline">Note + News 아카이브</div>
            </div>
            <span className="sr-only"> 홈으로 이동</span>
          </a>
        </div>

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
            aria-label={isDark ? '라이트 테마로 전환' : '다크 테마로 전환'}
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

      <div className="segment-tabs" role="group" aria-label="콘텐츠 종류">
        <button
          type="button"
          aria-current={activeTab === 'all' ? 'true' : undefined}
          className={`segment-tab-btn ${activeTab === 'all' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('all')}
        >
          전부 ({stats.totalCount})
        </button>
        <button
          type="button"
          aria-current={activeTab === 'note' ? 'true' : undefined}
          className={`segment-tab-btn ${activeTab === 'note' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('note')}
        >
          Note ({stats.noteCount})
        </button>
        <button
          type="button"
          aria-current={activeTab === 'news' ? 'true' : undefined}
          className={`segment-tab-btn ${activeTab === 'news' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('news')}
        >
          News ({stats.newsCount})
        </button>
        <button
          type="button"
          aria-current={activeTab === 'bookmarks' ? 'true' : undefined}
          className={`segment-tab-btn ${activeTab === 'bookmarks' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('bookmarks')}
          aria-label={`저장함 (${bookmarkCount}개)`}
        >
          <BookmarkIcon filled={activeTab === 'bookmarks'} width={14} height={14} />
          {bookmarkCount}
        </button>
      </div>

      {tags.length > 0 && (
        <div className="mobile-tag-strip" aria-label="태그 필터" role="group">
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
    </header>
  );
}
