import { describe, expect, it } from 'vitest';
import { buildMediaUrl } from '../shared/media.ts';

describe('buildMediaUrl (Cloudflare Image Transformations free-tier presets)', () => {
  const origin = 'https://feedlog-media.yunyun.page';

  it('uses exactly 2 fixed presets with onerror=redirect for raster images', () => {
    expect(buildMediaUrl('uploads/2026/11/abc.jpg', 'image/jpeg', 'feed', origin)).toBe(
      'https://feedlog-media.yunyun.page/cdn-cgi/image/width=960,fit=scale-down,quality=80,format=auto,onerror=redirect/uploads/2026/11/abc.jpg'
    );
    expect(buildMediaUrl('uploads/2026/11/abc.png', 'image/png', 'full', origin)).toBe(
      'https://feedlog-media.yunyun.page/cdn-cgi/image/width=1600,fit=scale-down,quality=85,format=auto,onerror=redirect/uploads/2026/11/abc.png'
    );
  });

  it('bypasses transformation for GIF to preserve animation and save quota', () => {
    expect(buildMediaUrl('uploads/2026/11/anim.gif', 'image/gif', 'feed', origin)).toBe(
      'https://feedlog-media.yunyun.page/uploads/2026/11/anim.gif'
    );
  });

  it('falls back to /api/media/* when mediaOrigin is empty (local dev)', () => {
    expect(buildMediaUrl('/uploads/2026/11/abc.webp', 'image/webp', 'feed', '')).toBe(
      '/api/media/uploads/2026/11/abc.webp'
    );
  });
});
