import { useEffect, useRef, useState } from 'react';
import type { FeedSort } from '../../shared/types.ts';
import { CloseIcon } from './Icons.tsx';
import { MaterialIcon } from './MaterialIcon.tsx';

interface SearchHeaderProps {
  query: string;
  onChangeQuery: (value: string) => void;
  selectedTagName: string | null;
  onClearTag: () => void;
  /** 데스크톱에서 검색바 우측에 통합하는 정렬 컨트롤 (모바일은 툴바 정렬 사용) */
  sort?: FeedSort;
  onSelectSort?: (sort: FeedSort) => void;
}

const SORT_OPTIONS: { value: FeedSort; label: string }[] = [
  { value: 'latest', label: '최신순' },
  { value: 'views', label: '조회순' },
];

const RECENT_KEY = 'feedlog_recent_searches';
const MAX_RECENT = 6;

function readRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string').slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

function persistRecentSearches(list: string[]) {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function SearchHeader({
  query,
  onChangeQuery,
  selectedTagName,
  onClearTag,
  sort,
  onSelectSort,
}: SearchHeaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [recent, setRecent] = useState<string[]>(readRecentSearches);
  const [focused, setFocused] = useState(false);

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
      } else if (e.key === 'Escape' && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
        setFocused(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const commitSearch = (value: string) => {
    const clean = value.trim();
    if (!clean) return;
    setRecent((prev) => {
      const next = [clean, ...prev.filter((item) => item !== clean)].slice(0, MAX_RECENT);
      persistRecentSearches(next);
      return next;
    });
  };

  const clearRecent = () => {
    setRecent([]);
    persistRecentSearches([]);
  };

  const showRecent = focused && !query.trim() && recent.length > 0;

  return (
    <div className="search-header">
      <div className="glass-panel search-bar-card">
        <div className="search-input-wrap">
          <span className="search-input-icon">
            <MaterialIcon name="search" size={18} />
          </span>
          <input
            ref={inputRef}
            type="search"
            className="search-input"
            value={query}
            onChange={(e) => onChangeQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => window.setTimeout(() => setFocused(false), 120)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitSearch(query);
            }}
            placeholder="Note, News, 도메인, #태그 검색..."
            aria-label="피드 검색"
            autoComplete="off"
          />
        </div>
        {query && (
          <button
            type="button"
            className="glass-btn icon-square-btn search-clear-btn"
            onClick={() => {
              onChangeQuery('');
              inputRef.current?.focus();
            }}
            aria-label="검색어 지우기"
          >
            <CloseIcon width={16} height={16} />
          </button>
        )}
        <button
          type="button"
          className="sidebar-reset-link search-arrow-btn"
          onClick={() => commitSearch(query)}
          aria-label="검색 실행"
          title="검색 실행"
        >
          <MaterialIcon name="arrow_forward" size={18} />
        </button>
        {sort && onSelectSort && (
          <div className="search-sort-controls" role="group" aria-label="정렬">
            {SORT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`search-sort-btn ${sort === option.value ? 'is-active' : ''}`}
                onClick={() => onSelectSort(option.value)}
                aria-pressed={sort === option.value}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {showRecent && (
        <div className="glass-panel-strong search-recent" role="group" aria-label="최근 검색">
          <div className="search-recent-header">
            <span>최근 검색</span>
            <button type="button" className="sidebar-reset-link" onClick={clearRecent}>
              전체 삭제
            </button>
          </div>
          {recent.map((item) => (
            <button
              key={item}
              type="button"
              className="search-recent-item"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChangeQuery(item);
                commitSearch(item);
                inputRef.current?.focus();
              }}
            >
              <MaterialIcon name="search" size={14} />
              <span>{item}</span>
            </button>
          ))}
        </div>
      )}

      {selectedTagName && (
        <div className="active-filter-row">
          <button
            type="button"
            className="active-filter-chip"
            onClick={onClearTag}
            title="태그 필터 해제"
            aria-label={`태그 필터 해제: #${selectedTagName}`}
          >
            <span>태그 필터: #{selectedTagName}</span>
            <CloseIcon width={14} height={14} />
          </button>
        </div>
      )}
    </div>
  );
}
