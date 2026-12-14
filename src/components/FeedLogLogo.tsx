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
      <rect width="32" height="32" rx="8" fill={`url(#${gradientId})`} />
      <rect x="8" y="8.5" width="16" height="3.2" rx="1.6" fill="#ffffff" />
      <rect x="8" y="14.5" width="11" height="3.2" rx="1.6" fill="#ffffff" fillOpacity="0.9" />
      <rect x="8" y="20.5" width="6.5" height="3.2" rx="1.6" fill="#ffffff" fillOpacity="0.8" />
      <circle cx="20.5" cy="22.1" r="2.1" fill="#ffffff" />
      <text x="41" y="22" className="feedlog-logo-text">
        FeedLog
      </text>
    </svg>
  );
}
