import { describe, expect, it } from 'vitest';
import { detectImageMime, parseSavePayload } from '../worker/lib/validation.ts';

describe('parseSavePayload', () => {
  it('accepts a minimal valid news payload', () => {
    const result = parseSavePayload({ type: 'news', body: 'hello', tags: ['a', 1, 'b'] });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.type).toBe('news');
      expect(result.data.tags).toEqual(['a', 'b']);
      expect(result.data.isPinned).toBe(false);
    }
  });

  it('rejects invalid type and empty body+link', () => {
    expect(parseSavePayload(null).ok).toBe(false);
    expect(parseSavePayload({ type: 'diary', body: 'x' })).toMatchObject({ ok: false });
    expect(parseSavePayload({ type: 'news', body: '  ' })).toMatchObject({ ok: false });
    expect(parseSavePayload({ type: 'note', body: '', linkUrl: 'https://example.com' })).toMatchObject({
      ok: false,
    });
  });

  it('rejects non-http(s) link URLs', () => {
    expect(parseSavePayload({ type: 'news', body: '', linkUrl: 'javascript:alert(1)' }).ok).toBe(false);
    expect(parseSavePayload({ type: 'news', body: 'x', linkUrl: 'ftp://example.com/f' }).ok).toBe(false);
    expect(
      parseSavePayload({ type: 'news', body: 'x', linkUrl: 'https://example.com/a', linkImage: 'data:text/html;base64,x' }).ok
    ).toBe(false);
  });

  it('rejects oversized title', () => {
    expect(parseSavePayload({ type: 'note', title: '제'.repeat(201), body: 'x' })).toMatchObject({ ok: false });
    expect(parseSavePayload({ type: 'note', title: '제'.repeat(200), body: 'x' }).ok).toBe(true);
  });

  it('derives linkDomain from linkUrl and ignores client-supplied value', () => {
    const result = parseSavePayload({
      type: 'news',
      body: 'x',
      linkUrl: 'https://www.example.com/news/1',
      linkDomain: 'evil.example',
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.linkDomain).toBe('example.com');

    const noLink = parseSavePayload({ type: 'news', body: 'x', linkDomain: 'evil.example' });
    expect(noLink.ok).toBe(true);
    if (noLink.ok) expect(noLink.data.linkDomain).toBeNull();
  });

  it('sanitizes media alt to strings and dedupes media ids', () => {
    const result = parseSavePayload({
      type: 'news',
      body: 'x',
      media: [
        { id: 'm1', alt: 42 },
        { id: 'm1', alt: '중복' },
        { id: 'm2', alt: '가'.repeat(300) },
        { id: 7 },
      ],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.media).toHaveLength(2);
      expect(result.data.media[0]).toEqual({ id: 'm1', alt: undefined });
      expect(result.data.media[1].alt).toHaveLength(180);
    }
  });

  it('caps oversized tag input arrays', () => {
    const result = parseSavePayload({
      type: 'news',
      body: 'x',
      tags: Array.from({ length: 80 }, (_, i) => `t${i}`),
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.tags).toHaveLength(50);
  });

  it('rejects oversized body and caps media at 4', () => {
    expect(parseSavePayload({ type: 'note', title: 't', body: '가'.repeat(50_001) }).ok).toBe(false);
    const many = Array.from({ length: 6 }, (_, i) => ({ id: `m${i}` }));
    const result = parseSavePayload({ type: 'news', body: 'x', media: many });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.media).toHaveLength(4);
  });
});

describe('detectImageMime', () => {
  const buf = (bytes: number[]) => new Uint8Array(bytes).buffer;

  it('detects jpeg/png/webp/gif/avif signatures', () => {
    expect(detectImageMime(buf([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(detectImageMime(buf([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    const webp = [...'RIFF', 0, 0, 0, 0, ...'WEBP'].map((c) => (typeof c === 'string' ? c.charCodeAt(0) : c));
    expect(detectImageMime(buf(webp))).toBe('image/webp');
    expect(detectImageMime(buf([...'GIF89a'].map((c) => c.charCodeAt(0))))).toBe('image/gif');
    const avif = [0, 0, 0, 24, ...'ftyp', ...'avif', ...'mif1'].map((c) =>
      typeof c === 'string' ? c.charCodeAt(0) : c
    );
    expect(detectImageMime(buf(avif))).toBe('image/avif');
  });

  it('returns null for non-image bytes', () => {
    expect(detectImageMime(buf([0x3c, 0x68, 0x74, 0x6d, 0x6c, 0x3e]))).toBeNull();
    expect(detectImageMime(new ArrayBuffer(0))).toBeNull();
  });
});
