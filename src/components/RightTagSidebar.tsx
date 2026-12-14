import type { TagSummary } from '../../shared/types.ts';

interface RightTagSidebarProps {
  tags: TagSummary[];
  selectedTag: string | null;
  onSelectTag: (slug: string | null) => void;
}

/**
 * 우측 태그 목록 — 외곽 박스 없이 배경 위에 `#이름  개수` 텍스트 행으로만 구성한다.
 * 등록된 태그가 있을 때만 렌더링한다 (없으면 레이아웃이 2단으로 접힌다).
 * 태그 검색은 상단 메인 검색바와 중복되어 두지 않는다.
 */
export function RightTagSidebar({ tags, selectedTag, onSelectTag }: RightTagSidebarProps) {
  if (tags.length === 0) return null;

  return (
    <aside className="right-sidebar-col" aria-label="태그 목록">
      <section className="rail-card">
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

        <div className="tag-hub-list">
          {tags.map((tag) => {
            const isActive = selectedTag === tag.slug;
            return (
              <button
                key={tag.id}
                type="button"
                className={`tag-hub-item ${isActive ? 'is-active' : ''}`}
                onClick={() => onSelectTag(isActive ? null : tag.slug)}
                aria-pressed={isActive}
                title={`#${tag.name} · 포스트 ${tag.postCount}건 · 누적 조회 ${tag.totalViews}`}
              >
                <span className="tag-hub-name">#{tag.name}</span>
                <span className="tag-hub-meta">{tag.postCount}</span>
              </button>
            );
          })}
        </div>
      </section>
    </aside>
  );
}
