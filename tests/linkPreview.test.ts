import { describe, expect, it } from 'vitest';
import { extractMetadataFromHtml, validateExternalUrl } from '../worker/lib/linkPreview.ts';

describe('validateExternalUrl', () => {
  it('accepts valid public https URLs', () => {
    const parsed = validateExternalUrl('https://developers.cloudflare.com/workers/');
    expect(parsed.hostname).toBe('developers.cloudflare.com');
  });

  it('blocks localhost, private IPs, and non-http protocols', () => {
    expect(() => validateExternalUrl('http://localhost:8787/test')).toThrow();
    expect(() => validateExternalUrl('http://127.0.0.1/secret')).toThrow();
    expect(() => validateExternalUrl('http://169.254.169.254/latest/meta-data/')).toThrow();
    expect(() => validateExternalUrl('http://192.168.1.1/')).toThrow();
    expect(() => validateExternalUrl('file:///etc/passwd')).toThrow();
  });
});

describe('extractMetadataFromHtml', () => {
  it('extracts OG tags and resolves relative image URLs', () => {
    const html = `
      <html><head>
        <title>Fallback Title</title>
        <meta property="og:title" content="Cloudflare &amp; D1" />
        <meta name="description" content="Edge SQLite guide" />
        <meta property="og:image" content="/images/cover.png" />
      </head></html>
    `;
    const preview = extractMetadataFromHtml(html, new URL('https://example.com/posts/1'));
    expect(preview).toEqual({
      url: 'https://example.com/posts/1',
      title: 'Cloudflare & D1',
      description: 'Edge SQLite guide',
      image: 'https://example.com/images/cover.png',
      domain: 'example.com',
    });
  });
});
