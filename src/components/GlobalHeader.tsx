import { useEffect, useRef } from 'react';
import { FeedLogLogo } from './FeedLogLogo.tsx';
import { EditIcon } from './Icons.tsx';
import { MaterialIcon } from './MaterialIcon.tsx';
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
 * 좌측 브랜드 락업: [허브 로고] CSS 디바이더 [서비스 워드마크 SVG] (Standard 32px / 모바일 Compact 28px).
 * 우측은 관리자·RSS·테마 액션. 헤더 자체의 레이아웃·높이·여백·배경은 기존 스타일 유지.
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
          <span className="brand-divider" aria-hidden="true" />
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
            <MaterialIcon name={isAdmin ? 'lock_open' : 'lock'} size={16} />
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
            <MaterialIcon name="rss_feed" size={18} />
          </a>
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={onToggleTheme}
            title={isDark ? '라이트 테마로 전환' : '다크 테마로 전환'}
            aria-label={isDark ? '라이트 테마로 전환' : '다크 테마로 전환'}
          >
            <MaterialIcon name={isDark ? 'light_mode' : 'dark_mode'} size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}
