import { useEffect, useRef } from 'react';
import { CloseIcon, SearchIcon } from './Icons.tsx';

interface SearchHeaderProps {
  query: string;
  onChangeQuery: (value: string) => void;
  selectedTagName: string | null;
  onClearTag: () => void;
}

export function SearchHeader({
  query,
  onChangeQuery,
  selectedTagName,
  onClearTag,
}: SearchHeaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="glass-panel search-bar-card">
        <div className="search-input-wrap">
          <span className="search-input-icon">
            <SearchIcon />
          </span>
          <input
            ref={inputRef}
            type="search"
            className="search-input"
            value={query}
            onChange={(e) => onChangeQuery(e.target.value)}
            placeholder="Note, News, 도메인, #태그 검색..."
            aria-label="피드 검색"
          />
        </div>
        {query ? (
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={() => onChangeQuery('')}
            aria-label="검색어 지우기"
            style={{ width: 38, height: 38, minHeight: 38 }}
          >
            <CloseIcon width={16} height={16} />
          </button>
        ) : (
          <span className="search-kbd" aria-hidden="true">
            /
          </span>
        )}
      </div>

      {selectedTagName && (
        <div className="active-filter-row">
          <button
            type="button"
            className="active-filter-chip"
            onClick={onClearTag}
            title="태그 필터 해제"
          >
            <span>태그 필터: #{selectedTagName}</span>
            <CloseIcon width={14} height={14} />
          </button>
        </div>
      )}
    </div>
  );
}
