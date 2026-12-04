import { useEffect, useRef, useState } from 'react';
import { CloseIcon, SearchIcon } from './Icons.tsx';

interface SearchHeaderProps {
  query: string;
  onChangeQuery: (value: string) => void;
  selectedTagName: string | null;
  onClearTag: () => void;
}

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
            <SearchIcon />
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
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showRecent}
            aria-controls={showRecent ? 'search-recent-list' : undefined}
            autoComplete="off"
          />
        </div>
        {query ? (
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
        ) : (
          <span className="search-kbd" aria-hidden="true">
            /
          </span>
        )}
      </div>

      {showRecent && (
        <div className="glass-panel-strong search-recent" id="search-recent-list" role="listbox">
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
              role="option"
              aria-selected={false}
              className="search-recent-item"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChangeQuery(item);
                commitSearch(item);
                inputRef.current?.focus();
              }}
            >
              <SearchIcon width={14} height={14} />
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
          >
            <span>태그 필터: #{selectedTagName}</span>
            <CloseIcon width={14} height={14} />
          </button>
        </div>
      )}
    </div>
  );
}
