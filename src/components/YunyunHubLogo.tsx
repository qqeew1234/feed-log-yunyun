interface YunyunHubLogoProps {
  isDark: boolean;
}

/** 헤더 브랜드 왼쪽의 윤윤 허브 이중 로고 (구분자 포함). 다크 테마는 logo-mark, 라이트는 favicon을 쓴다. */
export function YunyunHubLogo({ isDark }: YunyunHubLogoProps) {
  return (
    <>
      <a
        href="https://yunyun.page"
        className="yunyun-hub-link"
        aria-label="윤윤 서비스 허브로 이동"
        title="윤윤 서비스 허브"
        draggable={false}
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
      <span className="yunyun-hub-separator" aria-hidden="true" />
    </>
  );
}
