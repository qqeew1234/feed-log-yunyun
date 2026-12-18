# FeedLog (`feedlog.yunyun.page`)

Note(심층 노트)와 News(업계 소식)를 X 스타일 타임라인으로 쌓는 퍼블릭 지식 아카이브.
단일 Cloudflare Worker(React 19 + Vite + Hono)로 프론트엔드와 API를 함께 배포한다.

## 스택

| 영역 | 사용 기술 |
| :--- | :--- |
| 프론트엔드 | React 19, Vite 8, TypeScript, 자체 CSS 디자인 토큰(`src/styles`) |
| 백엔드 | Hono (`worker/index.ts`, Cloudflare Workers) |
| 데이터 | Cloudflare D1 (`feedlog-db`), R2 (`feedlog-media`) |
| 배포 | Cloudflare Workers (`feedlog.yunyun.page`), GitHub Actions |

## 구조

```
src/                React 앱 (App.tsx, components/, hooks/, services/, styles/, utils/)
worker/             Hono 워커 (index.ts, lib/: auth·posts·tags·rss·sitemap·validation·linkPreview·views)
shared/             프론트·워커 공용 타입과 미디어 URL 유틸
migrations/         D1 마이그레이션 SQL
tests/              Vitest 단위·통합 테스트
public/             정적 자산 (_headers, robots.txt, 404.html, 아이콘)
docs/               설계 문서와 릴리즈 런북
reports/            단계별 검수 리포트
```

## 스크립트

| 명령 | 설명 |
| :--- | :--- |
| `npm run dev` | Vite + Cloudflare 플러그인 로컬 개발 서버 |
| `npm run lint` | ESLint 검사 |
| `npm run typecheck` | TypeScript 빌드 검사 (`tsc -b`) |
| `npm test` | Vitest 실행 |
| `npm run build` | 타입 검사 후 프로덕션 빌드 |
| `npm run deploy` | 빌드 후 `wrangler deploy` |
| `npm run deploy:dry-run` | 빌드 후 업로드 시뮬레이션 |
| `npm run db:migrate:local` / `db:migrate:remote` | 로컬/원격 D1 마이그레이션 |

## 환경 변수

로컬 개발은 `.dev.vars.example`을 `.dev.vars`로 복사해 사용한다. `.dev.vars`는 커밋하지 않는다.

| 키 | 용도 |
| :--- | :--- |
| `ADMIN_PASSWORD` | 어드민 로그인 비밀번호 (Worker secret) |
| `SESSION_SECRET` | 세션·조회수 쿠키 서명 키 (Worker secret) |
| `SITE_ORIGIN` | 공개 사이트 오리진 (예: `https://feedlog.yunyun.page`) |
| `MEDIA_PUBLIC_ORIGIN` | 미디어 공개 오리진 (비우면 로컬 `/api/media/*` 프록시) |

## 배포

`master` push 시 `.github/workflows/deploy.yml`이 lint·typecheck·test·build 후 D1 마이그레이션과 Worker 배포를 수행한다.
배포 전 백업, 롤백, 사후 점검 절차는 [docs/release-runbook.md](docs/release-runbook.md)를 참고한다.

## 문서

- 설계: `docs/superpowers/specs/`
- 릴리즈/롤백 런북: `docs/release-runbook.md`
- 변경 이력: `CHANGELOG.md`
- 단계별 검수 리포트: `reports/`
