# Changelog

모든 주요 변경 사항을 기록한다. 형식은 [Keep a Changelog](https://keepachangelog.com/ko/1.1.0/)를 따른다.

## [Unreleased]

### Added
- `/privacy`(개인정보처리방침), `/terms`(이용약관) 페이지와 피드·`/admin` 푸터 링크
- 정적 `404.html` 및 앱 라우트 화이트리스트 (`APP_ROUTE_PATHS`)
- 조회수 서버측 중복 방지 쿠키 (`feedlog_viewed`, HMAC 서명, 6시간 TTL)
- ESLint 설정(`eslint.config.js`)과 CI lint 단계
- `README.md`, `CHANGELOG.md`, `docs/release-runbook.md`

### Changed
- CSP: Google Fonts(`fonts.googleapis.com`, `fonts.gstatic.com`)와 Cloudflare Web Analytics(`static.cloudflareinsights.com`) 허용
- 자산 `not_found_handling`을 `404-page`로 전환해 미존재 경로가 200 SPA 대신 404 반환
- 터치 타겟: `.feed-tab` 44px, 태그 칩·검색 입력 최소 24px
- 어드민 로그인: 미사용 이메일 필드 제거, 오류 메시지 `aria-describedby`/`aria-invalid` 연결
- HSTS 기준값(1년) 주석 명시

## [1.0.0] - 2026-11-25

### Added
- 초기 공개: Note/News 피드, 검색·태그 필터, 상세 페이지, RSS·사이트맵
- 어드민 인증 기반 작성·수정·삭제·고정 및 R2 이미지 업로드
- D1 스키마(`migrations/0001_init.sql`), Cloudflare Workers 배포 파이프라인
