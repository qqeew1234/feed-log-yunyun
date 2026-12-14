import { useEffect, useRef } from 'react';
import { FeedLogLogo } from './FeedLogLogo.tsx';
import { EditIcon, LockIcon, MoonIcon, RssIcon, SunIcon, UnlockIcon } from './Icons.tsx';
import { YunyunHubLogo } from './YunyunHubLogo.tsx';

interface GlobalHeaderProps {
  isDark: boolean;
  onToggleTheme: () => void;
  isAdmin: boolean;
  onAdminAction: () => void;
  onResetAll: () => void;
  /** 어드민 로그인 상태에서 새 피드 작성 페이지(/admin/compose)로 이동 */
  onCompose?: () => void;
}

/**
 * yunyun.page 표준 상단 통합 헤더.
 * 좌측 브랜드는 [윤윤 허브 아이콘] | [FeedLog 로고] 1:1 클러스터,
 * 우측은 RSS·테마 아이콘 액션만 둔다 (어드민은 데스크톱 사이드바 하단 텍스트 링크,
 * 모바일에서는 이 헤더의 작은 텍스트 링크로만 노출).
 */
export function GlobalHeader({
  isDark,
  onToggleTheme,
  isAdmin,
  onAdminAction,
  onResetAll,
  onCompose,
}: GlobalHeaderProps) {
  const headerRef = useRef<HTMLElement>(null);

  // sticky 헤더 실측 높이를 CSS 변수로 노출해 사이드바·검색 sticky 오프셋에 쓴다.
  useEffect(() => {
    const node = headerRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const update = () => {
      root.style.setProperty('--global-header-height', `${node.offsetHeight}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--global-header-height');
    };
  }, []);

  return (
    <header ref={headerRef} className="global-header">
      <div className="global-header-inner">
        <div className="brand-cluster">
          <YunyunHubLogo isDark={isDark} />
          <a
            href="/"
            className="brand-lockup"
            draggable={false}
            aria-label="FeedLog 홈으로 이동"
            title="FeedLog 홈"
            onClick={(e) => {
              e.preventDefault();
              onResetAll();
            }}
          >
            <FeedLogLogo />
            <span className="brand-yunyun-chip">@yunyun</span>
          </a>
        </div>

        <div className="topbar-actions">
          {isAdmin && onCompose && (
            <button
              type="button"
              className="glass-btn-primary header-compose-btn"
              onClick={onCompose}
            >
              <EditIcon width={15} height={15} />
              <span>새 피드 작성</span>
            </button>
          )}
          <button
            type="button"
            className="header-admin-link"
            onClick={onAdminAction}
            aria-label={isAdmin ? '어드민 로그아웃' : '어드민 로그인'}
          >
            {isAdmin ? <UnlockIcon width={13} height={13} /> : <LockIcon width={13} height={13} />}
            <span>{isAdmin ? '로그아웃' : '관리자'}</span>
          </button>
          <a
            href="/rss.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="glass-btn icon-square-btn"
            aria-label="RSS 피드"
            title="RSS 2.0 피드"
          >
            <RssIcon />
          </a>
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={onToggleTheme}
            title={isDark ? '라이트 테마로 전환' : '다크 테마로 전환'}
            aria-label={isDark ? '라이트 테마로 전환' : '다크 테마로 전환'}
          >
            {isDark ? <SunIcon /> : <MoonIcon />}
          </button>
        </div>
      </div>
    </header>
  );
}
