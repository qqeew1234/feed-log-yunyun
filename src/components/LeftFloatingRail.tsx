import type { ArchiveStats, PostType } from '../../shared/types.ts';
import { YunyunHubLogo } from './YunyunHubLogo.tsx';
import {
  BookmarkIcon,
  FeedLogMark,
  FileTextIcon,
  LayersIcon,
  LockIcon,
  MoonIcon,
  NewspaperIcon,
  RssIcon,
  SunIcon,
  UnlockIcon,
} from './Icons.tsx';

export type FeedTab = 'all' | PostType | 'bookmarks';

interface LeftFloatingRailProps {
  activeTab: FeedTab;
  onSelectTab: (tab: FeedTab) => void;
  stats: ArchiveStats;
  bookmarkCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
  isAdmin: boolean;
  onAdminAction: () => void;
  onResetAll: () => void;
}

export function LeftFloatingRail({
  activeTab,
  onSelectTab,
  stats,
  bookmarkCount,
  isDark,
  onToggleTheme,
  isAdmin,
  onAdminAction,
  onResetAll,
}: LeftFloatingRailProps) {
  return (
    <aside className="left-rail-col" aria-label="피드 내비게이션">
      <div className="glass-rail rail-card">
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
              <h1 className="brand-name">FeedLog</h1>
              <span className="brand-handle">@yunyun</span>
              <div className="brand-tagline">Note + News 아카이브</div>
            </div>
            <span className="sr-only"> 홈으로 이동</span>
          </a>
        </div>

        <div className="rail-divider" />

        <nav className="rail-nav-list" aria-label="피드 종류">
          <button
            type="button"
            className={`rail-nav-btn ${activeTab === 'all' ? 'is-active' : ''}`}
            onClick={() => onSelectTab('all')}
            aria-current={activeTab === 'all' ? 'page' : undefined}
          >
            <span className="rail-nav-left">
              <LayersIcon />
              <span>전부</span>
            </span>
            <span className="rail-count-pill">{stats.totalCount}</span>
          </button>

          <button
            type="button"
            className={`rail-nav-btn ${activeTab === 'note' ? 'is-active' : ''}`}
            onClick={() => onSelectTab('note')}
            aria-current={activeTab === 'note' ? 'page' : undefined}
          >
            <span className="rail-nav-left">
              <FileTextIcon />
              <span>Note</span>
            </span>
            <span className="rail-count-pill">{stats.noteCount}</span>
          </button>

          <button
            type="button"
            className={`rail-nav-btn ${activeTab === 'news' ? 'is-active' : ''}`}
            onClick={() => onSelectTab('news')}
            aria-current={activeTab === 'news' ? 'page' : undefined}
          >
            <span className="rail-nav-left">
              <NewspaperIcon />
              <span>News</span>
            </span>
            <span className="rail-count-pill">{stats.newsCount}</span>
          </button>

          <button
            type="button"
            className={`rail-nav-btn ${activeTab === 'bookmarks' ? 'is-active' : ''}`}
            onClick={() => onSelectTab('bookmarks')}
            aria-current={activeTab === 'bookmarks' ? 'page' : undefined}
          >
            <span className="rail-nav-left">
              <BookmarkIcon filled={activeTab === 'bookmarks'} />
              <span>저장함</span>
            </span>
            <span className="rail-count-pill">{bookmarkCount}</span>
          </button>
        </nav>

        <div className="rail-divider" />

        <div className="rail-footer-actions">
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={onToggleTheme}
            title={isDark ? '라이트 테마로 전환' : '다크 테마로 전환'}
            aria-label={isDark ? '라이트 테마로 전환' : '다크 테마로 전환'}
          >
            {isDark ? <SunIcon /> : <MoonIcon />}
          </button>

          <a
            href="/rss.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="glass-btn"
            title="RSS 2.0 피드"
          >
            <RssIcon />
            <span>RSS</span>
          </a>
        </div>

        <div className="rail-admin-section">
          <button
            type="button"
            className={isAdmin ? 'glass-btn' : 'glass-btn-primary'}
            onClick={onAdminAction}
          >
            {isAdmin ? <UnlockIcon /> : <LockIcon />}
            <span>{isAdmin ? '어드민 로그아웃' : '어드민 로그인'}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
