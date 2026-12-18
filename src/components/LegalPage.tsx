import { useEffect } from 'react';
import { useEscape } from '../hooks/useEscape.ts';
import type { LegalPageKind } from '../utils/router.ts';
import { MaterialIcon } from './MaterialIcon.tsx';

interface LegalPageProps {
  kind: LegalPageKind;
  isDark: boolean;
  onToggleTheme: () => void;
  onClose: () => void;
  onNavigate: (kind: LegalPageKind) => void;
}

const EFFECTIVE_DATE = '2026-12-18';

function PrivacyContent() {
  return (
    <>
      <h2>1. 개요</h2>
      <p>
        FeedLog(이하 "서비스")는 Note·News 아카이브를 공개 제공하는 사이트로 회원가입이 없습니다. 본
        방침은 서비스가 처리하는 정보의 항목, 목적, 보관 기간을 설명합니다.
      </p>

      <h2>2. 처리하는 정보</h2>
      <ul>
        <li>
          <strong>접속 로그:</strong> Cloudflare 인프라를 통해 접속 IP, 브라우저/기기 정보(User-Agent),
          요청 시각·경로가 운영·보안·장애 대응 목적으로 처리됩니다.
        </li>
        <li>
          <strong>어드민 세션 쿠키:</strong> 운영자 로그인 시 <code>feedlog_session</code> 쿠키(HttpOnly,
          SameSite=Lax, 최대 7일)를 발급합니다. 서명된 토큰만 저장하며 로그아웃 또는 만료 시 삭제됩니다.
        </li>
        <li>
          <strong>조회수 중복 방지 쿠키:</strong> 같은 요청자의 반복 조회를 중복 집계하지 않기 위해{' '}
          <code>feedlog_viewed</code> 쿠키(서명된 최근 열람 게시물 ID 목록, HttpOnly, 최대 6시간)를
          사용합니다. IP·이름 등 개인 식별 정보는 저장하지 않습니다.
        </li>
        <li>
          <strong>조회수 카운트:</strong> 게시물별 조회 횟수(정수)만 저장되며 특정 개인과 연결되지
          않습니다.
        </li>
        <li>
          <strong>브라우저 로컬 저장(localStorage):</strong> 테마, 저장함(북마크), 최근 검색어는 사용자의
          브라우저에만 저장되고 서버로 전송되지 않습니다. 저장 공간 삭제 시 함께 삭제됩니다.
        </li>
      </ul>

      <h2>3. 제3자 서비스</h2>
      <ul>
        <li>
          <strong>Cloudflare:</strong> 호스팅, CDN, 데이터베이스(D1), 미디어 저장(R2), 집계 분석(쿠키를
          사용하지 않는 Cloudflare Web Analytics).
        </li>
        <li>
          <strong>Google Fonts / jsDelivr:</strong> 웹폰트·아이콘 로드를 위해 접속 시 해당 CDN으로 요청이
          전송되며 이때 IP가 전달될 수 있습니다.
        </li>
      </ul>

      <h2>4. 보관 및 파기</h2>
      <ul>
        <li>세션 쿠키: 최대 7일 또는 로그아웃 시</li>
        <li>조회수 중복 방지 쿠키: 최대 6시간</li>
        <li>접속 로그: Cloudflare의 보관 정책에 따름</li>
        <li>게시물 데이터: 운영자가 삭제할 때까지</li>
      </ul>

      <h2>5. 이용자의 권리</h2>
      <p>
        브라우저 설정에서 쿠키와 로컬 저장을 삭제·차단할 수 있습니다. 다만 어드민 로그인, 테마 저장 등
        일부 기능이 제한될 수 있습니다. 개인정보 관련 문의는 <strong>@yunyun</strong>(yunyun.page)으로
        연락해 주세요.
      </p>

      <h2>6. 아동</h2>
      <p>서비스는 만 14세 미만을 대상으로 하지 않습니다.</p>

      <h2>7. 변경</h2>
      <p>본 방침이 변경되면 이 페이지에 시행일과 함께 게시합니다.</p>
    </>
  );
}

function TermsContent() {
  return (
    <>
      <h2>1. 목적</h2>
      <p>본 약관은 FeedLog(yunyun.page)가 공개 아카이브를 제공함에 있어 이용 조건을 정합니다.</p>

      <h2>2. 콘텐츠</h2>
      <p>
        피드의 Note·News는 운영자가 작성하며, 인용된 외부 콘텐츠의 권리는 원저자에게 있습니다. 각
        게시물의 출처 링크를 통해 원문을 확인할 수 있습니다.
      </p>

      <h2>3. 허용 및 금지 행위</h2>
      <ul>
        <li>개인적 열람, 인용(출처 표시), RSS 구독은 허용됩니다.</li>
        <li>자동화된 대량 수집·복제·재배포, 서비스 운영 방해, 무단 침입 행위는 금지됩니다.</li>
      </ul>

      <h2>4. 외부 링크</h2>
      <p>외부 사이트의 콘텐츠와 서비스에 대해서는 해당 사이트의 약관이 적용되며 운영자는 책임지지 않습니다.</p>

      <h2>5. 면책</h2>
      <p>
        게시된 정보는 정확성을 보증하지 않으며 투자·법률 조언이 아닙니다. 서비스는 사전 고지 없이
        변경·중단될 수 있습니다.
      </p>

      <h2>6. 약관 변경</h2>
      <p>약관이 변경되면 이 페이지에 게시합니다.</p>

      <h2>7. 문의</h2>
      <p>
        문의: <strong>@yunyun</strong> (yunyun.page)
      </p>
    </>
  );
}

/** /privacy · /terms 법적 고지 전용 페이지 (상세 페이지와 같은 전체 화면 레이아웃). */
export function LegalPage({ kind, isDark, onToggleTheme, onClose, onNavigate }: LegalPageProps) {
  const isPrivacy = kind === 'privacy';
  useEscape(true, onClose);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    document.title = `${isPrivacy ? '개인정보처리방침' : '이용약관'} — FeedLog (@yunyun)`;
  }, [isPrivacy]);

  return (
    <div className="detail-page legal-page">
      <header className="detail-page-header">
        <div className="detail-page-header-inner">
          <button type="button" className="back-link" onClick={onClose}>
            <MaterialIcon name="arrow_back" size={18} />
            <span className="back-label back-label--long">피드로 돌아가기</span>
            <span className="back-label back-label--short">피드</span>
          </button>
          <span className="header-divider detail-header-divider" aria-hidden="true" />
          <span className="detail-brand">
            <span className="detail-brand-name">FeedLog</span>
            <span className="detail-brand-handle">@yunyun</span>
          </span>

          <div className="detail-page-head-actions">
            <button
              type="button"
              className="glass-btn icon-square-btn detail-theme-btn"
              onClick={onToggleTheme}
              title={isDark ? '라이트 테마로 전환' : '다크 테마로 전환'}
              aria-label={isDark ? '라이트 테마로 전환' : '다크 테마로 전환'}
            >
              <MaterialIcon name={isDark ? 'light_mode' : 'dark_mode'} size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="detail-article-wrap">
        <article className="detail-article legal-article">
          <h1 className="detail-title">{isPrivacy ? '개인정보처리방침' : '이용약관'}</h1>
          <p className="legal-effective">시행일: {EFFECTIVE_DATE}</p>
          <div className="markdown-prose detail-body legal-body">
            {isPrivacy ? <PrivacyContent /> : <TermsContent />}
          </div>

          <nav className="legal-footer-links" aria-label="법적 고지 문서">
            <button
              type="button"
              className="legal-footer-link"
              aria-current={isPrivacy ? 'page' : undefined}
              onClick={() => onNavigate('privacy')}
            >
              개인정보처리방침
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className="legal-footer-link"
              aria-current={!isPrivacy ? 'page' : undefined}
              onClick={() => onNavigate('terms')}
            >
              이용약관
            </button>
          </nav>
        </article>
      </main>
    </div>
  );
}
