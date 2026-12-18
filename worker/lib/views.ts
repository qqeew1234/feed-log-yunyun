/**
 * 조회수 중복 집계 방지용 서명 쿠키.
 * - 최근 열람한 게시물 ID와 만료 시각만 담는다 (IP·이름 등 개인 식별 정보 없음).
 * - HMAC 서명으로 위조를 막고, TTL(6시간)이 지난 항목은 자동으로 버린다.
 * - 저장소 없이 쿠키만으로 동작하므로 D1/KV 추가 비용이 없다.
 */

export const VIEW_COOKIE_NAME = 'feedlog_viewed';
export const VIEW_TTL_MS = 6 * 60 * 60 * 1000; // 6시간
export const MAX_VIEWED_POSTS = 12;

interface ViewedEntry {
  id: string;
  exp: number;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): Uint8Array | null {
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(`${secret}:feedlog-viewed`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function sign(payload: string, secret: string): Promise<string> {
  const key = await importKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return toBase64Url(new Uint8Array(sig));
}

function parseEntries(payloadB64: string): ViewedEntry[] {
  const bytes = fromBase64Url(payloadB64);
  if (!bytes) return [];
  try {
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as { v?: unknown; ids?: unknown };
    if (parsed.v !== 1 || !Array.isArray(parsed.ids)) return [];
    return parsed.ids.filter(
      (entry): entry is ViewedEntry =>
        Boolean(entry) &&
        typeof entry === 'object' &&
        typeof (entry as ViewedEntry).id === 'string' &&
        Number.isFinite((entry as ViewedEntry).exp)
    );
  } catch {
    return [];
  }
}

async function readEntries(
  cookieValue: string | undefined,
  secret: string,
  nowMs: number
): Promise<ViewedEntry[]> {
  if (!cookieValue || !secret) return [];
  const [payloadB64, sigB64] = cookieValue.split('.');
  if (!payloadB64 || !sigB64) return [];

  const sigBytes = fromBase64Url(sigB64);
  if (!sigBytes) return [];
  const key = await importKey(secret);
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    sigBytes,
    new TextEncoder().encode(payloadB64)
  );
  if (!valid) return [];

  return parseEntries(payloadB64).filter((entry) => entry.exp > nowMs);
}

/** 쿠키에서 아직 유효한 열람 게시물 ID 목록을 돌려준다 (서명 검증·만료 필터 포함). */
export async function readViewedIds(
  cookieValue: string | undefined,
  secret: string,
  nowMs = Date.now()
): Promise<string[]> {
  const entries = await readEntries(cookieValue, secret, nowMs);
  return entries.map((entry) => entry.id);
}

/** 게시물 ID를 열람 목록에 추가하고 다시 서명한 쿠키 값을 반환한다 (오래된 항목은 버림). */
export async function appendViewedId(
  cookieValue: string | undefined,
  postId: string,
  secret: string,
  nowMs = Date.now()
): Promise<string> {
  const existing = await readEntries(cookieValue, secret, nowMs);
  const next = [
    ...existing.filter((entry) => entry.id !== postId),
    { id: postId, exp: nowMs + VIEW_TTL_MS },
  ].slice(-MAX_VIEWED_POSTS);
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify({ v: 1, ids: next })));
  return `${payload}.${await sign(payload, secret)}`;
}

/** Set-Cookie 헤더 문자열 생성 (HTTPS에서만 Secure). */
export function buildViewedCookie(token: string, requestUrl: string): string {
  const isHttps = new URL(requestUrl).protocol === 'https:';
  const parts = [
    `${VIEW_COOKIE_NAME}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(VIEW_TTL_MS / 1000)}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}
