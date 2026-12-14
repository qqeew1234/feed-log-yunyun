import { useId } from 'react';

/**
 * FeedLog 서비스 로고 SVG — 32px 아이콘 박스(1:1)와 워드마크를 한 덩어리로 그린다.
 * 윤윤 허브 아이콘과 높이를 맞춰 [허브] | [FeedLog] 형태로 배치한다.
 */
export function FeedLogLogo() {
  const gradientId = useId().replace(/:/g, '');
  return (
    <svg
      className="feedlog-logo"
      viewBox="0 0 128 32"
      role="img"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: 'var(--brand-secondary)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--brand-primary-strong)' }} />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${gradientId})`} />
      <rect x="8" y="8" width="16" height="3.4" rx="1.7" fill="#ffffff" />
      <rect x="8" y="14.6" width="11" height="3.4" rx="1.7" fill="#ffffff" fillOpacity="0.92" />
      <rect x="8" y="21.2" width="6.5" height="3.4" rx="1.7" fill="#ffffff" fillOpacity="0.8" />
      <circle cx="20" cy="23.2" r="2.3" fill="#ffffff" />
      <text x="41" y="22" className="feedlog-logo-text">
        FeedLog
      </text>
    </svg>
  );
}
