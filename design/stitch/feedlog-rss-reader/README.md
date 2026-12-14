# FeedLog RSS Reader — Stitch 임포트

Stitch 프로젝트 `projects/9642854501548929275` ("FeedLog RSS Reader")에서 가져온 원본과
이 저장소에 적용한 내역을 정리한다.

## 원본 파일

| 파일 | Stitch 화면 |
| --- | --- |
| `screens/main-feed-desktop.html` | FeedLog — Main Feed (Desktop) |
| `screens/main-feed-mobile.html` | FeedLog — Main Feed (Mobile) |
| `screens/post-detail-desktop.html` | FeedLog — Post Detail (Desktop) |
| `screens/post-detail-mobile.html` | FeedLog — Post Detail (Mobile) |
| `screens/admin-compose-desktop.html` | FeedLog — Admin Compose (Desktop) |
| `screens/admin-compose-mobile.html` | FeedLog — Admin Compose (Mobile) |
| `screens/admin-login-desktop.html` | FeedLog — Admin Login (Desktop) |
| `screens/admin-login-mobile.html` | FeedLog — Admin Login (Mobile) |
| `DESIGN.md` | 디자인 시스템 "FeedLog Editorial Paper" 전문 |
| `design-system-manifest.json` | 디자인 시스템 매니페스트(토큰·컴포넌트 스티커 시트) |
| `tailwind.config.js` | Stitch 최신 토큰 설정(화면 원본은 단독 실행을 위해 이 설정을 인라인한 사본 유지) |
| `components/*.html` | 최신 컴포넌트 스티커 시트(button·card·searchbar·tabs·typography) |
| `CREATIVITY.md` | Stitch 프로젝트 크리에이티비티 설정 |

원본 HTML은 Tailwind CDN + 인라인 스크립트가 포함된 Stitch 프로토타입으로, 더미 데이터를
그 자리에서 필터/정렬한다. 그대로 배포하지 않고 아래처럼 React 앱에 이식했다.
2026-12-15 재동기화에서 Stitch MCP `file_get`으로 최신본을 다시 받아 etag·해시가 기존 임포트와
동일함을 확인했고, 앱 셸을 Stitch 단일 프레임(max-w-6xl, 히어로 우측 탭, 검색+정렬 행,
특집+2열 매거진 그리드)으로 전면 교체했다. 좌측 레일·우측 태그 허브는 제거했다.

## React 앱 적용 내역

- **디자인 토큰** (`src/styles/tokens.css`): Editorial Paper 팔레트(따뜻한 종이
  `#FFF8F6`/`#1D100C`, terracotta `#C2410C`, ink navy), 1px hairline 경계, 그림자·블러 없는
  플랫 서피스, 라운드 6/8/12/16 스케일(필터 탭 8px, 배지·태그 6px — 알약형 제거),
  Commissioner/Crimson Pro/Spline Sans Mono 폰트 스택.
  기존 CSS 변수명을 유지해 컴포넌트 변경을 최소화했다.
- **웹폰트** (`index.html`): Crimson Pro · Commissioner · Spline Sans Mono · Noto Serif KR(한글 세리프 폴백) 로드, theme-color 갱신.
- **메인 피드**: 인트로 히어로(eyebrow + "읽고 기록한 것들의 조용한 서랍") 추가, 첫 카드를
  featured 히어로 카드로 렌더링, 데스크톱(`>=1080px`)에서 2열 매거진 그리드, 타입 칩
  (Note=terracotta / News=navy), 날짜·조회수·태그·도메인의 mono 표기, 하단 푸터 바 추가.
- **필터/검색**: 모바일·태블릿 툴바를 Stitch `tabs-with-icon` 규약(아이콘+라벨+모노 카운트, 8px 사각 탭)으로,
  검색바에 실행(→) 버튼과 포커스 시 primary 경계 적용.
- **상세**: 점 날짜(`2026.12.14`) + 읽기 시간(`· N분 읽기`) 메타, "링크 공유" 버튼,
  이전/다음 글 내비게이션(현재 목록 순서 기준) 추가.
- **컴포저**: 제목/본문/원문 URL/태그 필드에 Stitch 규약 라벨(`제목`, `본문 또는 한 줄 요약`,
  `원문 URL`, `태그 (#으로 구분)`) 연결. 제목 필드는 박스 없는 serif 하단 경계 스타일,
  타입 스위치는 아이콘+`Note`/`News` 라벨로 적용.
- **로그인**: 제목을 "어드민 로그인"으로, 비밀번호 표시/숨기기 토글, "공개 아카이브 보기" 링크 추가.
  안내 문구(`Note와 News를 작성하고 아카이브를 관리합니다.`)·플레이스홀더(`비밀번호 입력`)·
  전폭 primary 로그인 버튼·하단 `yunyun.page · Admin` 행으로 Stitch 규격에 맞춤.
- **잔여 알약형 제거**: 라이트박스·미디어 삭제/대체 텍스트·업로드 진행 바·빈 상태 아이콘·
  관리자 플로팅 버튼의 원형/18px 라디우스를 6/8/16px 스케일로 교체(스피너·배경 오브 제외).
- **브랜드**: 로고 SVG 기하를 Stitch 원본(rx 8, 바 3종)으로 맞추고 워드마크를 Crimson Pro로,
  `@yunyun` mono 칩을 헤더에 추가.
- **상세/대표 카드**: 태그를 제목 아래로 이동, 푸터 작성자(`작성자 @yunyun · 공개 아카이브`) 추가,
  대표 카드 푸터에 도메인(News)·읽기 시간(Note) 메타 표시, 빈 상태·저장 토스트 문구를 Stitch 원문으로 통일.

## 유지한 기존 기능 (Stitch 프로토타입에 없는 것)

- 윤윤 허브 로고 클러스터(헤더 브랜드 좌측), 컴포저 인라인 배치, 상세 모달 방식
- 컴포저의 링크 미리보기, 이미지 업로드/드래그 앤 드롭, 마크다운 미리보기, 고정/수정/삭제
- 비밀번호만 사용하는 기존 어드민 인증 방식(이메일 필드·임시저장·발행일 지정은 백엔드 필드가 없어 미적용)
- 상대 시간 표기, 무한 스크롤 대신 커서 페이지네이션("이전 피드 더 보기")
