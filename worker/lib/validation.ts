import type { PostType } from '../../shared/types.ts';

export interface ParsedSaveData {
  type: PostType;
  title: string | null;
  body: string;
  linkUrl: string | null;
  linkTitle: string | null;
  linkDescription: string | null;
  linkImage: string | null;
  linkDomain: string | null;
  isPinned: boolean;
  tags: string[];
  media: { id: string; alt?: string }[];
}

export type ParseSaveResult =
  | { ok: true; data: ParsedSaveData }
  | { ok: false; error: string };

const MAX_BODY_CHARS = 50_000;
const MAX_TITLE_CHARS = 200;
const MAX_INPUT_TAGS = 50;
const MAX_LINK_TITLE_CHARS = 500;
const MAX_LINK_DESCRIPTION_CHARS = 2_000;
const MAX_URL_CHARS = 2_000;

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function parseSavePayload(raw: unknown): ParseSaveResult {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: '잘못된 요청 본문입니다.' };
  }
  const obj = raw as Record<string, unknown>;
  const type = obj.type === 'note' || obj.type === 'news' ? obj.type : null;
  if (!type) {
    return { ok: false, error: 'type은 note 또는 news여야 합니다.' };
  }

  const body = typeof obj.body === 'string' ? obj.body.trim() : '';
  if (body.length > MAX_BODY_CHARS) {
    return { ok: false, error: `본문은 ${MAX_BODY_CHARS.toLocaleString()}자 이하여야 합니다.` };
  }

  const linkUrl = typeof obj.linkUrl === 'string' && obj.linkUrl.trim() ? obj.linkUrl.trim() : null;
  if (linkUrl && (linkUrl.length > MAX_URL_CHARS || !isHttpUrl(linkUrl))) {
    return { ok: false, error: '링크 URL은 http/https 주소만 허용됩니다.' };
  }
  if (!body && !linkUrl) {
    return { ok: false, error: '본문 또는 링크 URL 중 하나는 반드시 입력해야 합니다.' };
  }

  const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : null;
  if (title && title.length > MAX_TITLE_CHARS) {
    return { ok: false, error: `제목은 ${MAX_TITLE_CHARS}자 이하여야 합니다.` };
  }
  if (type === 'note' && !title && !body) {
    return { ok: false, error: 'Note 제목 또는 본문을 입력해 주세요.' };
  }

  const linkTitle = typeof obj.linkTitle === 'string' ? obj.linkTitle : null;
  if (linkTitle && linkTitle.length > MAX_LINK_TITLE_CHARS) {
    return { ok: false, error: '링크 제목이 너무 깁니다.' };
  }
  const linkDescription = typeof obj.linkDescription === 'string' ? obj.linkDescription : null;
  if (linkDescription && linkDescription.length > MAX_LINK_DESCRIPTION_CHARS) {
    return { ok: false, error: '링크 설명이 너무 깁니다.' };
  }
  const linkImage = typeof obj.linkImage === 'string' && obj.linkImage.trim() ? obj.linkImage.trim() : null;
  if (linkImage && (linkImage.length > MAX_URL_CHARS || !isHttpUrl(linkImage))) {
    return { ok: false, error: '링크 이미지는 http/https 주소만 허용됩니다.' };
  }

  const tags = Array.isArray(obj.tags)
    ? obj.tags.filter((t): t is string => typeof t === 'string').slice(0, MAX_INPUT_TAGS)
    : [];

  const seenMediaIds = new Set<string>();
  const media = Array.isArray(obj.media)
    ? obj.media
        .filter((m): m is { id: string; alt?: unknown } => {
          if (!m || typeof m !== 'object') return false;
          const id = (m as { id?: unknown }).id;
          if (typeof id !== 'string' || !id || seenMediaIds.has(id)) return false;
          seenMediaIds.add(id);
          return true;
        })
        .slice(0, 4)
        .map((m) => ({
          id: m.id,
          alt: typeof m.alt === 'string' ? m.alt.slice(0, 180) : undefined,
        }))
    : [];

  // linkDomain은 클라이언트 값을 신뢰하지 않고 linkUrl에서 서버가 직접 도출한다 (표시 위조 방지).
  let linkDomain: string | null = null;
  if (linkUrl) {
    try {
      linkDomain = new URL(linkUrl).hostname.replace(/^www\./, '') || null;
    } catch {
      linkDomain = null;
    }
  }

  return {
    ok: true,
    data: {
      type,
      title,
      body: body || linkUrl || '',
      linkUrl,
      linkTitle,
      linkDescription,
      linkImage,
      linkDomain,
      isPinned: Boolean(obj.isPinned),
      tags,
      media,
    },
  };
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

/** 업로드 바이트의 매직 시그니처로 실제 이미지 MIME을 판정한다 (클라이언트 선언값 위조 방지). */
export function detectImageMime(bytes: ArrayBuffer): string | null {
  const b = new Uint8Array(bytes);
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (
    b.length >= 8 &&
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'image/webp';
  if (b.length >= 6 && (ascii(b, 0, 6) === 'GIF87a' || ascii(b, 0, 6) === 'GIF89a')) return 'image/gif';
  if (b.length >= 16 && ascii(b, 4, 4) === 'ftyp') {
    const brand = ascii(b, 8, 4);
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
  }
  return null;
}
