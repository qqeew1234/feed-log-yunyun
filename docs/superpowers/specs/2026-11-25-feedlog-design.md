# FeedLog (`feedlog.yunyun.page`) 설계 문서

## 1. 프로젝트 정체성 및 목표
- **서비스명**: **FeedLog (피드로그)**
- **역할**: 단순 개인 일기가 아닌, 전문 분야의 심층 분석·기술 노트·리뷰(**Note**)와 업계 동향·새 소식(**News**)을 X(구 트위터) 스타일의 타임라인 피드로 축적하는 **퍼블릭 지식/정보 아카이브**.
- **접근 제어**: 읽기·검색·태그 필터·퍼머링크 공유(`/p/:id`)·RSS(`/rss.xml`)는 불특정 다수에게 공개하며, 글 작성·수정·삭제·고정(Pin)·이미지 업로드는 어드민 인증(본인) 후에만 수행한다.
- **비목표**: 다중 사용자 회원가입, 공개 댓글/팔로우, 클라이언트/서버 자체 이미지 리인코딩, 유료 Cloudflare Images 저장소 또는 유료 Workers Images 바인딩 의존.

## 2. 아키텍처 (방안 A: 단일 풀스택 Cloudflare Worker)
- **Worker (`feedlog-yunyun`)**: React 19 + Vite 8 + `@cloudflare/vite-plugin` + Hono API를 단일 Worker로 통합 배포하고 `feedlog.yunyun.page` 커스텀 도메인에 연결한다.
- **D1 Database (`feedlog-db`)**: `posts`, `tags`, `post_tags`, `post_media`, `posts_fts` 테이블 저장.
- **R2 Bucket (`feedlog-media`)**: 업로드 원본 이미지 저장. `feedlog-media.yunyun.page` 단일 단계 서브도메인으로 노출하여 Cloudflare 무료 Universal SSL과 호환한다.
- **Cloudflare Image Transformations ($0/month, 월 5,000 고유 변환)**:
  - 백엔드/클라이언트 자체 인코딩 없이 R2에 원본을 불변 키(`uploads/YYYY/MM/<uuid>.<ext>`, `Cache-Control: public, max-age=31536000, immutable`)로 저장한다.
  - 변환 프리셋은 정확히 **2종**으로 고정하여 월 무료 변환 한도 내에서 안전하게 동작한다:
    - `feed`: `/cdn-cgi/image/width=960,fit=scale-down,quality=80,format=auto,onerror=redirect/<r2_key>`
    - `full`: `/cdn-cgi/image/width=1600,fit=scale-down,quality=85,format=auto,onerror=redirect/<r2_key>`
  - 애니메이션 보존과 변환 수 절약을 위해 `image/gif`는 변환 URL을 거치지 않고 R2 원본을 직접 서빙한다.
  - `onerror=redirect`를 통해 무료 변환 한도를 초과해도 깨진 이미지 없이 R2 원본으로 폴백한다.
  - 로컬 개발(`localhost`)에서는 `/api/media/<r2_key>` 경로로 로컬 Miniflare R2에서 서빙한다.

## 3. 태그 연동 및 `핫` / `신규` 배지 규칙
- **실시간 연동**: 피드 작성/수정/삭제 시 입력된 태그를 정규화(`slug` + 표시명)해 D1에 저장하고, 오른쪽 플로팅 태그 허브(`GET /api/tags`)를 즉시 갱신한다. 게시물이 0건인 태그는 목록에서 숨긴다.
- **`신규` 배지**: 태그 최초 생성 후 **최근 72시간 이내**(`now - created_at <= 72h`)이며 활성 포스트가 1건 이상인 태그.
- **`핫` 배지**: 연결된 포스트들의 **총 조회수(`SUM(posts.view_count)`) 기준 상위권** 태그(조회수 > 0인 활성 태그 중 상위 3개, 동률 시 포스트 수·최근 사용일 우선).
- **정렬 우선순위**:
  1. `핫` 태그 (`total_views DESC, post_count DESC, last_used_at DESC`) — `핫`과 `신규`를 동시에 충족하면 두 배지를 모두 표시하고 상단 `핫` 그룹에 배치.
  2. `신규` 태그 (`created_at DESC`).
  3. 일반 태그 (`total_views DESC, post_count DESC, last_used_at DESC`).
- **조회수 집계**: `POST /api/posts/:id/view`를 통해 세션당 1회(`sessionStorage` 중복 방지)만 증가시켜 크롤러·봇의 왜곡을 방지한다. (상세 `/p/:id` 열람, 피드 확장, News 외부 링크 클릭, 라이트박스 오픈 시 호출)

## 4. UI / Clear Glass 디자인 시스템
- `real-derm-finder`의 앰비언트 메쉬 오브 배경, 라이트(오렌지 `#FF8D28`) / 다크(인디고 `#6155F5`) 듀얼 테마, `Pretendard` 타이포그래피(`word-break: keep-all`)를 계승하되, 배경 불투명도를 크게 낮추고 `backdrop-filter: blur(22px) saturate(190%)`와 스페큘러 유리 테두리를 강조한 **Clear Glass** 질감으로 구현한다.
- **데스크톱 3컬럼 레이아웃**: 왼쪽 플로팅 내비게이션 레일(`전부` / `Note` / `News`, 북마크 필터, 테마, RSS, 어드민) · 중앙 X 스타일 타임라인 & 컴포저 · 오른쪽 플로팅 태그 허브(`핫`/`신규` 상단 승격) + 아카이브 요약.
- **모바일/태블릿 (`< 1080px`)**: 상단 플로팅 세그먼트 바(`전부` / `Note` / `News`)와 가로 스크롤 태그 스트립(`핫`/`신규` 앞쪽 배치)으로 자동 전환된다.
