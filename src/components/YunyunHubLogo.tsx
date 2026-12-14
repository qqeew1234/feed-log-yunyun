interface YunyunHubLogoProps {
  isDark: boolean;
}

/**
 * 브랜드 락업 좌측의 윤윤 허브 로고.
 * 공통 규격: 32×32 (모바일 28×28), 허브 URL로 이동하는 단일 <a>, 드래그 방지.
 * 다크 테마는 logo-mark, 라이트는 favicon을 쓴다.
 */
export function YunyunHubLogo({ isDark }: YunyunHubLogoProps) {
  return (
    <a
      href="https://yunyun.page"
      className="yunyun-hub-link"
      draggable={false}
      aria-label="윤윤 서비스 허브로 이동"
      title="윤윤 서비스 허브"
    >
      <img
        src={isDark ? 'https://yunyun.page/logo-mark.svg' : 'https://yunyun.page/favicon.svg'}
        width={32}
        height={32}
        alt=""
        decoding="async"
        draggable={false}
      />
    </a>
  );
}
