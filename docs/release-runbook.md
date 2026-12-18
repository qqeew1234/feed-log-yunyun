# 릴리즈 런북 (배포 전 점검 · 백업 · 롤백)

대상: `feedlog.yunyun.page` (Cloudflare Worker `feedlog-yunyun`, D1 `feedlog-db`, R2 `feedlog-media`)

## 1. 배포 전 체크리스트

- [ ] `npm run lint && npm run typecheck && npm test && npm run build` 로컬 통과
- [ ] `npm run deploy:dry-run` 통과 (업로드 크기·바인딩 확인)
- [ ] 마이그레이션 추가 시: `migrations/*.sql` 리뷰 (파괴적 변경 여부)
- [ ] 운영 Worker secrets(`ADMIN_PASSWORD`, `SESSION_SECRET`) 유효 기간 확인
- [ ] 아래 D1 백업 완료
- [ ] 온콜 담당자 대기 및 롤백 권한 확인

## 2. D1 백업 (마이그레이션 전 필수)

D1은 Time Travel(최근 30일, 유료 플랜은 30일)로 시점 복구가 가능하다. 배포 직전 북마크를 기록한다.

```bash
# 현재 북마크 확인 및 기록
npx wrangler d1 time-travel info feedlog-db

# (선택) 논리 덤프 백업
npx wrangler d1 export feedlog-db --remote --output backup-$(date +%Y%m%d-%H%M).sql

# (선택) R2 미디어 목록 백업
npx wrangler r2 object list feedlog-media > r2-objects.json
```

북마크/덤프 파일은 저장소에 커밋하지 않는다.

## 3. 배포

`master` push 또는 GitHub Actions 수동 실행(`workflow_dispatch`)으로 진행한다.
`.github/workflows/deploy.yml` 순서: lint → typecheck → test → build → 자격 증명 확인 → D1 마이그레이션 → `wrangler deploy` → (선택) secrets 동기화.

## 4. 롤백

1. **즉시 판단 기준**: 핵심 페이지 5xx/404, 로그인·결제 등 핵심 여정 장애, 에러율 급증 시 롤백한다.
2. **Worker 롤백** (직전 버전으로):
   ```bash
   npx wrangler deployments list
   npx wrangler rollback [--message "rollback: 사유"]
   # 특정 버전 지정 시
   npx wrangler rollback <version-id>
   ```
3. **D1 복구** (마이그레이션으로 데이터가 손상된 경우): Time Travel로 배포 전 시점 복원.
   ```bash
   npx wrangler d1 time-travel restore feedlog-db --bookmark <배포 전 북마크>
   ```
   복원은 파괴적이므로 온콜 담당자 승인 후 실행한다.
4. **R2**: 객체는 삭제 시 복구되지 않으므로 업로드 삭제 전 신중히 판단한다.
5. 롤백 후 `/api/health`, `/`, `/p/:id`, `/rss.xml`을 재확인하고 결과를 기록한다.

## 5. 배포 후 점검 (스모크)

| 항목 | 기대 결과 |
| :--- | :--- |
| `http://feedlog.yunyun.page/` | 301 → https |
| `/`, `/admin`, `/privacy`, `/terms` | 200 |
| `/p/<존재 ID>` | 200 + 올바른 canonical |
| `/p/없는 ID`, `/does-not-exist-xyz` | 404 |
| `/robots.txt`, `/sitemap.xml`, `/rss.xml` | 200 |
| `/api/health` | 200 `{ok:true}` |
| 브라우저 콘솔 | CSP 오류 0건, 아이콘 글리프 정상 |

## 6. 알려진 운영 메모

- Cloudflare 존 HSTS 설정과 코드의 `Strict-Transport-Security` 값(1년)을 일치시킨다.
- `dist/feedlog_yunyun/.dev.vars`는 `vite preview`용으로 플러그인이 생성하는 파일이며, `.gitignore`·Wrangler 기본 무시 규칙으로 배포되지 않는다.
- Workers observability 로그/트레이스는 `wrangler.jsonc`에서 활성화되어 있다. 대시보드 Uptime 알람은 별도 설정한다.
