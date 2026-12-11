import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 정적 자산(public/_headers)과 워커(index.ts)가 동일한 CSP를 적용하고,
// index.html 인라인 테마 스크립트 해시가 양쪽에 동기화됐는지 보장한다.
// 어느 한쪽만 변경되면 프로덕션에서 인라인 스크립트 또는 외부 스크립트가 CSP에 걸려 조용히 깨진다.
describe('CSP / 보안 헤더 동기화', () => {
  const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const headersFile = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
  const workerSource = readFileSync(new URL('../worker/index.ts', import.meta.url), 'utf8');

  function extractWorkerCsp(): string {
    const start = workerSource.indexOf('const CONTENT_SECURITY_POLICY = [');
    const end = workerSource.indexOf("].join('; ')", start);
    if (start === -1 || end === -1) throw new Error('CONTENT_SECURITY_POLICY not found');
    const block = workerSource.slice(start, end);
    const directives = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    return directives.join('; ');
  }

  function extractHeadersCsp(): string {
    const line = headersFile.split('\n').find((l) => l.includes('Content-Security-Policy:'));
    if (!line) throw new Error('_headers CSP not found');
    return line.split('Content-Security-Policy:')[1].trim();
  }

  it('worker CSP와 _headers CSP가 완전히 일치한다', () => {
    expect(extractHeadersCsp()).toBe(extractWorkerCsp());
  });

  it('인라인 테마 스크립트의 SHA-256 해시가 양쪽 CSP에 포함된다', () => {
    const match = indexHtml.match(/<script>([\s\S]*?)<\/script>/);
    expect(match).not.toBeNull();
    const hash = `sha256-${createHash('sha256').update(match![1], 'utf8').digest('base64')}`;
    expect(extractHeadersCsp()).toContain(`'${hash}'`);
    expect(extractWorkerCsp()).toContain(`'${hash}'`);
  });

  it('yunyun.page 플로팅 허브 스크립트와 외부 script/connect 허용이 남아 있지 않다', () => {
    expect(indexHtml).not.toContain('https://yunyun.page/nav.js');
    expect(extractWorkerCsp()).not.toContain('https://yunyun.page');
    expect(extractHeadersCsp()).not.toContain('https://yunyun.page');
    expect(extractWorkerCsp()).toContain("connect-src 'self'");
  });

  it('핵심 보안 헤더가 _headers와 워커 양쪽에 존재한다', () => {
    for (const header of [
      'X-Content-Type-Options',
      'X-Frame-Options',
      'Referrer-Policy',
      'Permissions-Policy',
      'Strict-Transport-Security',
    ]) {
      expect(headersFile).toContain(header);
      expect(workerSource).toContain(`'${header}'`);
    }
    expect(headersFile).toContain('frame-ancestors \'none\'');
    expect(extractWorkerCsp()).toContain("object-src 'none'");
  });
});

describe('소스맵 비노출 설정', () => {
  it('vite 프로덕션 빌드와 wrangler 업로드 모두 소스맵을 끈다', () => {
    const viteConfig = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8');
    const wrangler = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
    expect(viteConfig).toContain('sourcemap: false');
    expect(wrangler).toContain('"upload_source_maps": false');
  });
});
