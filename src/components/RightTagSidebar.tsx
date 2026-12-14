import { useMemo, useState } from 'react';
import type { TagSummary } from '../../shared/types.ts';
import { FlameIcon, SparkleIcon } from './Icons.tsx';

interface RightTagSidebarProps {
  tags: TagSummary[];
  selectedTag: string | null;
  onSelectTag: (slug: string | null) => void;
}

/**
 * 우측 태그 허브. 등록된 태그가 있을 때만 렌더링한다 —
 * 빈 안내 박스를 남기지 않고, 태그가 없으면 레이아웃 자체가 2단으로 접힌다.
 * (전체 통계 ARCHIVE 카드는 좌측 레일 카운트와 중복되어 제거했다.)
 */
export function RightTagSidebar({ tags, selectedTag, onSelectTag }: RightTagSidebarProps) {
  const [tagFilter, setTagFilter] = useState('');

  const hotRanks = useMemo(() => {
    const map = new Map<number, number>();
    let rank = 0;
    for (const tag of tags) {
      if (tag.isHot) {
        rank += 1;
        map.set(tag.id, rank);
      }
    }
    return map;
  }, [tags]);

  const visibleTags = useMemo(() => {
    const keyword = tagFilter.trim().toLowerCase();
    if (!keyword) return tags;
    return tags.filter((tag) => tag.name.toLowerCase().includes(keyword));
  }, [tags, tagFilter]);

  if (tags.length === 0) return null;

  return (
    <aside className="right-sidebar-col" aria-label="태그 허브">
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

        <input
          type="search"
          className="tag-hub-search-input"
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          placeholder="태그 검색"
          aria-label="태그 검색"
        />

        {visibleTags.length === 0 ? (
          <p className="modal-text">일치하는 태그가 없습니다.</p>
        ) : (
          <div className="tag-hub-list">
            {visibleTags.map((tag) => {
              const isActive = selectedTag === tag.slug;
              const rank = hotRanks.get(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  className={`tag-hub-item ${isActive ? 'is-active' : ''}`}
                  onClick={() => onSelectTag(isActive ? null : tag.slug)}
                  aria-pressed={isActive}
                  title={`#${tag.name} · 포스트 ${tag.postCount}건 · 누적 조회 ${tag.totalViews}`}
                >
                  <span className="tag-hub-left">
                    {rank && <span className="tag-rank">{rank}</span>}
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
    </aside>
  );
}
