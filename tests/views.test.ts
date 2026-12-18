import { describe, expect, it } from 'vitest';
import {
  appendViewedId,
  buildViewedCookie,
  MAX_VIEWED_POSTS,
  readViewedIds,
  VIEW_TTL_MS,
} from '../worker/lib/views.ts';

const SECRET = 'test-secret-0123456789';

describe('viewed cookie (조회수 중복 방지)', () => {
  it('round-trips a viewed post id', async () => {
    const token = await appendViewedId(undefined, 'post1', SECRET);
    expect(await readViewedIds(token, SECRET)).toEqual(['post1']);
  });

  it('dedupes ids and keeps only the most recent entries', async () => {
    let token: string | undefined;
    for (let i = 0; i < MAX_VIEWED_POSTS + 3; i++) {
      token = await appendViewedId(token, `post${i}`, SECRET);
    }
    const ids = await readViewedIds(token!, SECRET);
    expect(ids).toHaveLength(MAX_VIEWED_POSTS);
    expect(ids[0]).toBe('post3');

    token = await appendViewedId(token, 'post5', SECRET);
    const deduped = await readViewedIds(token, SECRET);
    expect(deduped.filter((id) => id === 'post5')).toHaveLength(1);
    expect(deduped.at(-1)).toBe('post5');
  });

  it('rejects a tampered payload, signature, or wrong secret', async () => {
    const token = await appendViewedId(undefined, 'post1', SECRET);
    const [payload, sig] = token.split('.');
    const tamperedPayload = (payload[0] === 'e' ? 'f' : 'e') + payload.slice(1);
    const tamperedSig = (sig[0] === 'A' ? 'B' : 'A') + sig.slice(1);

    expect(await readViewedIds(`${tamperedPayload}.${sig}`, SECRET)).toEqual([]);
    expect(await readViewedIds(`${payload}.${tamperedSig}`, SECRET)).toEqual([]);
    expect(await readViewedIds(token, 'other-secret')).toEqual([]);
    expect(await readViewedIds('not-a-token', SECRET)).toEqual([]);
  });

  it('drops expired entries', async () => {
    const oldNow = Date.now() - VIEW_TTL_MS - 1000;
    const token = await appendViewedId(undefined, 'post1', SECRET, oldNow);
    expect(await readViewedIds(token, SECRET)).toEqual([]);
  });

  it('sets cookie attributes and Secure only on https', () => {
    const https = buildViewedCookie('tok', 'https://feedlog.yunyun.page/api/posts/x/view');
    expect(https).toContain('feedlog_viewed=tok');
    expect(https).toContain('HttpOnly');
    expect(https).toContain('SameSite=Lax');
    expect(https).toContain(`Max-Age=${VIEW_TTL_MS / 1000}`);
    expect(https).toContain('Secure');
    expect(buildViewedCookie('tok', 'http://localhost:5173/api/posts/x/view')).not.toContain('Secure');
  });
});
