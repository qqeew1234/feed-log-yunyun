import type { ArchiveStats, TagSummary } from '../../shared/types.ts';
import { formatCompactCount } from '../utils/format.ts';
import { FlameIcon, SparkleIcon } from './Icons.tsx';

interface RightTagSidebarProps {
  tags: TagSummary[];
  stats: ArchiveStats;
  selectedTag: string | null;
  onSelectTag: (slug: string | null) => void;
}

export function RightTagSidebar({
  tags,
  stats,
  selectedTag,
  onSelectTag,
}: RightTagSidebarProps) {
  return (
    <aside className="right-sidebar-col" aria-label="태그 허브 및 아카이브 요약">
      <section className="glass-rail rail-card">
        <div className="sidebar-section-header">
          <h2 className="sidebar-section-title">TAGS</h2>
          {selectedTag && (
            <button
              type="button"
              className="sidebar-reset-link"
              onClick={() => onSelectTag(null)}
            >
              선택 해제
            </button>
          )}
        </div>

        {tags.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-hint)' }}>
            포스트에 태그를 달면 이곳에 자동으로 연동됩니다.
          </p>
        ) : (
          <div className="tag-hub-list">
            {tags.map((tag) => {
              const isActive = selectedTag === tag.slug;
              return (
                <button
                  key={tag.id}
                  type="button"
                  className={`tag-hub-item ${isActive ? 'is-active' : ''}`}
                  onClick={() => onSelectTag(isActive ? null : tag.slug)}
                  title={`#${tag.name} · 포스트 ${tag.postCount}건 · 누적 조회 ${tag.totalViews}`}
                >
                  <span className="tag-hub-left">
                    <span className="tag-hub-name">#{tag.name}</span>
                    {tag.isHot && (
                      <span className="status-badge status-badge--hot">
                        <FlameIcon />
                        핫
                      </span>
                    )}
                    {tag.isNew && (
                      <span className="status-badge status-badge--new">
                        <SparkleIcon />
                        신규
                      </span>
                    )}
                  </span>
                  <span className="tag-hub-meta">
                    <span>{tag.postCount}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section className="glass-rail rail-card">
        <h2 className="sidebar-section-title">ARCHIVE</h2>
        <div className="stats-grid">
          <div className="stat-tile">
            <span className="stat-tile-value">{formatCompactCount(stats.totalCount)}</span>
            <span className="stat-tile-label">전체 피드</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile-value">{formatCompactCount(stats.totalViews)}</span>
            <span className="stat-tile-label">누적 조회</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile-value">{formatCompactCount(stats.noteCount)}</span>
            <span className="stat-tile-label">Note</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile-value">{formatCompactCount(stats.newsCount)}</span>
            <span className="stat-tile-label">News</span>
          </div>
        </div>
      </section>
    </aside>
  );
}
