# FeedLog 디자인 개선 계획

> 작성일: 2026-12-04
> 대상: `feedlog.yunyun.page` (React 19 + Cloudflare Workers)
> 범위: UI/UX 비주얼 개선 (기능/백엔드 변경 최소화)
> 원칙: **기존 "Clear Glass" 정체성을 유지하면서 읽기 경험·일관성·성능을 끌어올린다.**

---

## 0. 한눈에 보기

| 구분 | 내용 | 우선순위 |
| --- | --- | --- |
| **가독성** | 유리 표면 불투명도 계층화, 텍스트 대비(WCAG AA) 확보 | P0 |
| **일관성** | 하드코딩 인라인 스타일 → 디자인 토큰/클래스로 통일 | P0 |
| **정보 위계** | 피드 카드의 제목·본문·메타·태그·액션 위계 재정리 | P0 |
| **상태 설계** | 로딩 스켈레톤, 빈 상태, 에러 상태 디자인 | P1 |
| **성능/모션** | 앰비언트 오브·backdrop-filter 비용 절감, reduced-motion 대응 | P1 |
| **브랜드** | 로고/파비콘/OG를 테마·브랜드 컬러로 통일, PNG OG 제작 | P1 |
| **모바일** | 컴팩트 헤더, 태그 스트립 affordance, 안전영역 | P1 |
| **고도화** | 마이크로 인터랙션, 라이트박스/모달 완성도 | P2 |

**권장 진행:** Phase 1(기반) → Phase 2(컴포넌트) → Phase 3(모션·브랜드·고도화).  
각 Phase는 독립 배포 가능하도록 설계한다.

---

## 1. 현재 상태 진단

### 1.1 잘 된 점 (유지)
- `Clear Glass` + 앰비언트 메쉬 오브라는 명확한 시각 정체성.
- 라이트(오렌지) / 다크(인디고) 듀얼 테마, Pretendard 타이포그래피, `word-break: keep-all` 한국어 최적화.
- 데스크톱 3컬럼 / 모바일 상단 세그먼트 전환이라는 명확한 레이아웃 전략.
- Note(파랑) / News(오렌지) 타입 구분, `핫`/`신규` 태그 배지 등 정보 설계가 이미 존재.
- 키보드 단축키(`/`, `Cmd/Ctrl+K`), aria-label, 포커스 링 등 기본 접근성 요소 일부 구현.

### 1.2 개선 필요 (근거 포함)

| # | 문제 | 근거 파일 | 영향 |
| --- | --- | --- | --- |
| 1 | **유리 표면이 너무 투명해 텍스트 대비가 낮음.** `--glass-bg`가 0.34, 힌트 텍스트 `#64748b`가 오브 위에서 AA 미달 가능 | `src/styles/tokens.css:22-34, 17`, `src/styles/base.css:102-118` | 가독성/접근성 |
| 2 | **모든 카드가 동일한 유리 레이어** → 위계(elevation) 없음. 레일/카드/모달이 비슷하게 보임 | `base.css`의 `glass-panel/rail/card/strong` | 시각 위계 |
| 3 | **인라인 스타일 남용** — 색·폰트·간격이 컴포넌트에 하드코딩 | `src/App.tsx:381-397,483`, `ComposerCard.tsx` 다수, `PostDetailModal.tsx:84` | 일관성/유지보수 |
| 4 | **간격·라운드·타입 스케일 토큰 부재** — `gap:14px`, `font-size` 직접 지정 반복 | `layout.css` 전반, `tokens.css` | 리듬/확장성 |
| 5 | **로딩이 스피너 하나**, 빈/에러 상태도 평문 인라인 스타일 | `App.tsx:378-404`, `layout.css:1022-1040` | 체감 품질 |
| 6 | **앰비언트 오브 4개가 상시 애니메이션 + blur 76px** — 모바일 GPU/배터리 부담 | `base.css:57-99,261-268` | 성능/모션 |
| 7 | **backdrop-filter가 거의 모든 카드에 적용** — 스크롤 시 페인트 비용 | `base.css:102-158` | 성능 |
| 8 | **피드 카드 메타가 과밀** (타입·고정·시간·조회수·태그·액션)하고 제목/본문 위계가 약함 | `FeedCard.tsx:56-232`, `layout.css:679-1015` | 가독성/스캔성 |
| 9 | **브랜드 불일치**: 로고/파비콘은 파란색(#2563EB), 브랜드 그라디언트는 오렌지/인디고. `FeedLogMark` 아이콘은 미사용 | `public/logo.svg`, `public/favicon.svg`, `Icons.tsx:5-14`, `LeftFloatingRail.tsx:50-52` | 브랜드 일관성 |
| 10 | **OG 이미지가 SVG** — 다수 SNS/메신저가 렌더링하지 않음 | `index.html:21`, `public/og-default.svg` | 공유 품질 |
| 11 | **모달 열 때 body 스크롤 락/포커스 트랩 없음** | `PostDetailModal.tsx`, `App.tsx:471-511` | 접근성/UX |
| 12 | **라이트박스에 이전/다음 버튼·카운터·캡션 없음**, 터치 스와이프 미지원 | `ImageLightbox.tsx:35-54` | UX |
| 13 | **모바일 태그 스트립이 그냥 가로 스크롤** — 스크롤 가능 신호(edge fade) 없음 | `MobileTopBar.tsx:132-158`, `layout.css:137-172` | 발견성 |
| 14 | **브레이크포인트가 1080px 하나뿐** — 태블릿(768~1079)에서 모바일 UI 강제 | `layout.css:1134-1169` | 반응형 |
| 15 | **카드 hover 시 `translateY(-1px)`가 모든 카드에 적용** — 모션 민감 사용자/모바일에서 불필요 | `base.css:144-149` | 모션 |
| 16 | **`prefers-reduced-motion` / `prefers-reduced-transparency` 대응 없음** | 전체 CSS | 접근성 |
| 17 | **검색 결과 하이라이트·최근 검색·필터 요약 부재** | `SearchHeader.tsx:37-84` | 검색 UX |
| 18 | **에러 상태/재시도 UI 부재** — 토스트로만 안내 | `App.tsx:149-151` | 복원력 |

---

## 2. 디자인 방향 결정

세 가지 방향을 제안하며 **A안을 권장**한다.

### A. Refined Clear Glass (권장)
유리 질감은 유지하되 **"장식 프레임"과 "읽는 표면"을 분리**한다.
- 프레임/레일: 지금처럼 투명하게(장식).
- 텍스트가 많은 카드/모달: 불투명도 0.7~0.85로 올려 가독성 확보.
- 표면 계층을 3단계로 명확화(아래 §3.2).
- 장점: 기존 정체성 유지, 리스크 낮음, 즉시 체감 개선.

### B. Editorial Knowledge Archive
잡지/아카이브 느낌. 세리프 디스플레이 타이포 + 큰 여백 + 이미지 중심.
- 장점: "퍼블릭 지식 아카이브" 정체성 강화. 단점: 기존 유리 UI와 톤 충돌, 작업량 큼.

### C. Bold Neo-Glass
강한 그라디언트 테두리, 큰 라운드, 고채도 액센트.
- 장점: 임팩트. 단점: 장시간 읽기 피로, 트렌디 편향.

> **결론:** A안으로 진행하되, B안의 "에디토리얼 타이포"(제목 위계, 여백) 요소를 부분 차용한다.

---

## 3. Phase 1 — 디자인 시스템 기반 정비 (P0)

### 3.1 토큰 확장 (`src/styles/tokens.css`)
기존 색/글라스 토큰은 유지하고, **간격·라운드·타입·모션·표면** 스케일을 추가한다.

```css
:root {
  /* Spacing (4px base) */
  --space-1: 4px;  --space-2: 8px;  --space-3: 12px;
  --space-4: 16px; --space-5: 20px; --space-6: 24px;
  --space-7: 32px; --space-8: 48px;

  /* Radius */
  --radius-sm: 10px; --radius-md: 14px; --radius-lg: 20px;
  --radius-xl: 26px; --radius-pill: 9999px;

  /* Type scale */
  --text-xs: 12px;  --text-sm: 13px; --text-base: 15px;
  --text-md: 17px;  --text-lg: 20px; --text-xl: 26px;
  --text-display: 32px;
  --leading-tight: 1.25; --leading-normal: 1.55; --leading-relaxed: 1.7;

  /* Motion */
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --dur-fast: 120ms; --dur-base: 200ms; --dur-slow: 320ms;
}
```

- 기존 `--radius-card/panel/control`은 신규 스케일의 alias로 유지(하위 호환).
- `letter-spacing`: 제목 `-0.03em`, 본문 `-0.012em`을 클래스 토큰화.

### 3.2 유리 표면 3계층 (핵심)
| 토큰 | 용도 | 라이트 | 다크 |
| --- | --- | --- | --- |
| `--surface-frame` | 레일·장식 프레임 | `rgba(255,255,255,.30)` | `rgba(15,23,42,.26)` |
| `--surface-content` | 피드 카드·모달 본문 | `rgba(255,255,255,.74)` | `rgba(15,23,42,.80)` |
| `--surface-overlay` | 모달/라이트박스 | `rgba(255,255,255,.88)` | `rgba(15,23,42,.92)` |

- `glass-panel`(현행 0.34)을 **프레임**용으로, 텍스트가 많은 곳은 `--surface-content`로 승격.
- 카드 내부 텍스트 영역에는 필요 시 `background: var(--surface-content)`를 한 겹 더 깔아 대비 확보.
- **노이즈 텍스처**(선택): 저투명 SVG 노이즈를 `background-image`에 얹어 blur 밴딩 완화 + 유리 리얼리즘 향상.

### 3.3 색 대비 (WCAG AA)
- 라이트 `--color-text-hint: #64748b` → **`#475569`로 상향**(유리 위 대비 확보). 보조 `#64748b`는 장식용으로만.
- 본문 텍스트는 항상 `--surface-content` 위에서 **4.5:1 이상** 검증.
- `Note`(파랑)·`News`(오렌지)는 유지하되, **색만으로 구분하지 않도록 아이콘+텍스트 라벨 병행**(이미 됨).
- 다크 모드 배지/테두리 대비 재검증.

### 3.4 타이포그래피
- 위계 표준: 카드 제목 `--text-lg`(20px)/800, 본문 `--text-base`/`--leading-relaxed`, 메타 `--text-sm`/600.
- 본문 최대 줄 길이 `68ch` 제한(중앙 컬럼에서 자동 충족되도록 `max-width`).
- `h2/h3` 마크다운 스타일을 토큰 기반으로 재정의.

### 3.5 모션 기본값
- `@media (prefers-reduced-motion: reduce)`에서 오브 애니메이션·카드 transform·모달 애니메이션 비활성.
- `@media (hover: hover) and (pointer: fine)`에서만 hover transform 적용.
- `@media (prefers-reduced-transparency: reduce)`에서 반투명 → 불투명 폴백.

**Phase 1 완료 기준**
- [ ] 새 토큰이 `tokens.css`에 정의되고 문서화됨
- [ ] 피드 카드/모달이 `--surface-content` 사용
- [ ] 라이트/다크 본문·힌트 텍스트 AA 통과 (대비 검사 도구)
- [ ] reduced-motion / reduced-transparency 폴백 동작
- [ ] 시각 회귀 없이 빌드/타입체크 통과

---

## 4. Phase 2 — 컴포넌트·화면 개선 (P0~P1)

### 4.1 앰비언트 배경 (`AmbientBackground.tsx`, `base.css`)
- 모바일에서는 오브 **2~3개로 축소**, blur 76px → 56~64px.
- `document.visibilityState`가 hidden이면 애니메이션 일시정지(`animation-play-state: paused`) 또는 클래스 토글.
- reduced-motion 시 정적 그라디언트로 대체.
- 오브 색은 유지하되 채도/불투명도를 소폭 낮춰 텍스트 영역과 경쟁하지 않게.

### 4.2 좌측 레일 & 브랜드 (`LeftFloatingRail.tsx`)
- 브랜드 박스를 테마 그라디언트 기반 `FeedLogMark`로 통일(정적 파란 로고 제거 또는 테마 대응 SVG로 교체).
- `@yunyun` 핸들 아래에 한 줄 소개(예: "Note + News 아카이브") 추가로 정체성 보강.
- 네비 활성 상태: 그라디언트 유지하되 아이콘/카운트 대비 확인.
- 관리자 로그인 버튼을 하단 고정 영역으로 분리해 시선 흐름 정리.
- 레일 하단에 작은 "RSS · 테마" 유틸 그룹 유지.

### 4.3 검색 헤더 (`SearchHeader.tsx`)
- 검색창에 **포커스 시 확장**되는 필터 칩 영역(전체/Note/News/저장함) 또는 현재 필터 요약.
- 최근 검색어(로컬 저장) 드롭다운, `Esc`로 닫기.
- 검색어 하이라이트: 결과 카드에서 매칭 텍스트 `<mark>` 강조(간단한 래퍼).
- 검색 결과 없음 상태 문구/아이콘 개선.

### 4.4 피드 카드 (`FeedCard.tsx`, `layout.css`)
- **정보 위계 재정리**
  1. 상단: 타입 pill + 고정 + 상대시간(조회수는 우측으로 분리, 톤 다운)
  2. 제목: `20px/800`, 클릭 영역 명확
  3. 본문: 가독성 우선, clamp 시 페이드 그라디언트
  4. 링크/미디어
  5. 태그(칩) → 액션 푸터
- 메타 노이즈 감소: 조회수 아이콘/숫자 톤 다운, 푸터 액션은 hover 시 강조.
- 카드 padding을 반응형으로(`20px` → 모바일 `16px`), 카드 간 gap `--space-4`.
- "전문 읽기" 버튼을 텍스트 링크 톤으로 정돈.
- 태그가 많을 때 `+N` 축약 또는 한 줄 넘김 처리.

### 4.5 링크 프리뷰 & 미디어 (`layout.css`)
- 링크 카드를 **컴팩트(썸네일 좌측) / 와이드(상단)** 두 변형으로 정리, News 카드에서 우선 사용.
- 미디어 그리드: 3장일 때 "큰 1 + 작은 2" 레이아웃, 4장은 2×2 유지. 자연 비율 고려.
- 이미지 로딩 시 **블러 placeholder/skeleton**.
- 라이트박스: 이전/다음 버튼, `n/total` 카운터, 캡션(alt), 터치 스와이프, 배경 스크롤 락.

### 4.6 우측 태그 허브 (`RightTagSidebar.tsx`)
- `핫` 태그에 순위 번호(1~3)를 시각적으로 부여.
- 태그가 많을 때 허브 내 검색/스크롤 페이드.
- 활성 태그 상태를 더 명확히(체크/좌측 액센트 바).
- 아카이브 통계 타일은 숫자 위계 강화(값 크게, 라벨 작게) + 구분선.

### 4.7 컴포저 (`ComposerCard.tsx`) — 관리자 전용, P1
- textarea **자동 높이 조절**, 글자 수/가이드.
- 드래그 앤 드롭 시 전체 오버레이("여기에 놓아 업로드").
- 업로드 썸네일 진행 상태, 실패 재시도.
- 타입 전환 시 필드 노출을 부드럽게(불필요 필드 숨김).
- 검증 메시지를 필드 인라인으로.
- 하단 액션을 sticky footer로(긴 글 작성 시).

### 4.8 모달·토스트 (`PostDetailModal.tsx`, `App.tsx`)
- **body 스크롤 락 + 포커스 트랩 + 초기 포커스** 구현(공통 `useModal` 훅).
- 모달 헤더 sticky, 닫기 버튼 상단 고정.
- 상세 본문 타이포를 읽기 최적화(최대 폭, 문단 간격).
- 토스트: 성공/에러/정보 variant 색·아이콘, 액션(실행 취소) 지원 여지.

### 4.9 모바일 (`MobileTopBar.tsx`)
- 스크롤 시 **컴팩트 헤더**로 축소(브랜드/세그먼트 유지).
- 태그 스트립 좌우 **edge fade mask** + `scroll-snap`으로 스크롤 가능 신호.
- 검색창을 상단 sticky로.
- 관리자에게 **플로팅 작성 버튼(FAB)**.
- `env(safe-area-inset-bottom)` 반영, 터치 타깃 최소 44px 유지.

**Phase 2 완료 기준**
- [ ] 인라인 스타일 대부분이 클래스/토큰으로 이전
- [ ] 피드 카드 위계 개선 및 모바일 카드 최적화
- [ ] 로딩 스켈레톤 + 빈/에러 상태 디자인 적용
- [ ] 라이트박스/모달 접근성(스크롤 락·포커스 트랩) 완료
- [ ] 360 / 768 / 1080 / 1440 뷰포트에서 레이아웃 검증

---

## 5. 반응형·레이아웃

- 브레이크포인트 제안: `360(기본) / 640 / 900 / 1080 / 1320`.
- 1080px 단일 전환을 **900px 중간 레이아웃**으로 보완:
  - 900~1079: 좌측 레일은 유지하되 아이콘 중심 컴팩트, 우측 태그 허브는 접기/드로어.
  - 1080+: 현행 3컬럼. 컬럼 폭을 유동적으로(`minmax`) 조정.
- 중앙 컬럼 `max-width`를 읽기 폭 기준으로 재산정(현 680 → 640~700 범위에서 콘텐츠에 맞게).
- 데스크톱 sticky 레일의 `top`과 `max-height`를 뷰포트 기준으로 보정.

---

## 6. 접근성 체크리스트

- [ ] 본문/힌트 텍스트 WCAG AA(4.5:1) / 대형 텍스트 3:1
- [ ] 모든 인터랙션 키보드 접근 + 가시적 포커스
- [ ] 모달/라이트박스: `role=dialog`, `aria-modal`, 포커스 트랩, `Esc`, 열기 전 포커스 복원
- [ ] 모달 오픈 시 body 스크롤 락
- [ ] 아이콘 버튼 `aria-label`, 상태 토글 `aria-pressed`
- [ ] 색만으로 의미 전달 금지(타입/배지 아이콘 병행)
- [ ] `prefers-reduced-motion` / `prefers-reduced-transparency`
- [ ] 스킵 링크("본문으로 건너뛰기")
- [ ] 이미지 alt 누락 점검, 링크 프리뷰 외부 링크 표시
- [ ] 200% 확대에서 레이아웃 깨짐 없음

---

## 7. 성능 개선

- 오브 애니메이션: 모바일 개수/blur 축소, 비활성 탭 일시정지, `will-change` 최소화.
- `backdrop-filter` 적용 범위 축소: 장식 프레임 위주, 콘텐츠 카드는 불투명 표면 사용.
- 피드 리스트에 `content-visibility: auto` + `contain-intrinsic-size`로 오프스크린 렌더 비용 절감.
- 이미지 `loading="lazy"` 유지 + `decoding="async"`, 썸네일 `srcset` 여지.
- 폰트: Pretendard dynamic subset 유지, `font-display: swap` 확인.
- 애니메이션은 `transform/opacity` 위주(레이아웃 유발 속성 회피).
- 목표: Lighthouse Performance 90+ (모바일), CLS < 0.1, LCP < 2.5s.

---

## 8. 브랜드·메타

- 로고/파비콘을 **브랜드 그라디언트(오렌지/인디고)** 기반으로 재제작하고 테마 대응(라이트/다크).
- `FeedLogMark` 아이콘을 실제 브랜드 마크로 승격(일관 사용).
- OG 이미지 **1200×630 PNG** 제작(현 SVG → PNG/JPG), `og:image:width/height` 추가.
- `apple-touch-icon`, `manifest`(선택), 테마 컬러 유지.
- 파비콘 다중 해상도(16/32/180) 준비.

---

## 9. 우선순위 로드맵

### Phase 1 — 기반 (약 0.5~1일)
1. 토큰 확장(간격/라운드/타입/모션/표면)
2. 유리 3계층 적용 + 대비 상향
3. reduced-motion/transparency 폴백
4. 인라인 스타일 1차 정리

### Phase 2 — 핵심 컴포넌트 (약 2~3일)
1. 피드 카드 위계/패딩/태그/액션
2. 검색 헤더(필터·최근검색·하이라이트)
3. 로딩 스켈레톤·빈/에러 상태
4. 모달/라이트박스 접근성 완성
5. 모바일 헤더·태그 스트립·FAB
6. 중간 브레이크포인트(900px)

### Phase 3 — 고도화 (약 1~2일)
1. 마이크로 인터랙션(북마크/고정/복사 피드백, stagger reveal)
2. 링크 프리뷰 변형·미디어 그리드 개선
3. 컴포저 UX 개선
4. 브랜드/OG/파비콘
5. 성능 튜닝 및 최종 QA

### P2 (선택)
- 태그 허브 검색/정렬 옵션
- 테마 "시스템 따르기" 옵션
- 인쇄/리더 모드, 공유 카드 미리보기

---

## 10. 검증·QA

**자동**
- `npm run typecheck`, `npm run test`, `npm run build`
- (선택) axe / Lighthouse CI

**수동 시나리오**
- 뷰포트: 360 / 390 / 768 / 1024 / 1280 / 1440
- 테마: 라이트 / 다크 / 시스템
- 상태: 로딩 / 빈 피드 / 검색 결과 없음 / 에러 / 긴 Note / 이미지 4장 / 링크 프리뷰
- 인터랙션: 검색 단축키, 태그 필터, 북마크, 모달/라이트박스 키보드, 모바일 스크롤
- 접근성: 키보드만으로 전체 플로우, 스크린리더 라벨, 200% 확대
- 성능: 모바일 Lighthouse, 스크롤 FPS, 배터리/발열 체감

**시각 회귀**
- 주요 화면 스크린샷을 라이트/다크 × 데스크톱/모바일로 비교.

---

## 11. 파일 영향 범위

| 영역 | 파일 |
| --- | --- |
| 토큰/표면/모션 | `src/styles/tokens.css`, `src/styles/base.css` |
| 레이아웃/컴포넌트 스타일 | `src/styles/layout.css` |
| 피드/카드 | `src/components/FeedCard.tsx`, `PostDetailModal.tsx` |
| 레일/사이드바 | `src/components/LeftFloatingRail.tsx`, `RightTagSidebar.tsx` |
| 검색 | `src/components/SearchHeader.tsx` |
| 모바일 | `src/components/MobileTopBar.tsx` |
| 컴포저 | `src/components/ComposerCard.tsx` |
| 미디어/모달 | `src/components/ImageLightbox.tsx`, `src/components/AdminLoginModal.tsx` |
| 상태/레이아웃 | `src/App.tsx` |
| 공통 훅 | `src/hooks/useTheme.ts` + 신규 `useModal`(스크롤 락/포커스 트랩) 권장 |
| 브랜드/메타 | `public/logo.svg`, `public/favicon.svg`, `public/og-default.svg` → PNG, `index.html` |

---

## 12. 다음 단계

1. 방향(A안) 확정 및 Phase 1 범위 승인.
2. Phase 1 구현 → 스크린샷/대비 검사로 리뷰.
3. Phase 2를 화면 단위로 PR 분리(피드 → 검색/상태 → 모달 → 모바일).
4. Phase 3에서 브랜드/OG/성능 마무리 후 배포.

> 이 문서는 계획이며, 실제 구현은 Phase 단위로 나눠 진행하는 것을 권장한다.
