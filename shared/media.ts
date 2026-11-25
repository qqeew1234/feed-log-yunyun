import type { MediaPreset } from './types.ts';

const PRESET_PARAMS: Record<MediaPreset, string> = {
  feed: 'width=960,fit=scale-down,quality=80,format=auto,onerror=redirect',
  full: 'width=1600,fit=scale-down,quality=85,format=auto,onerror=redirect',
};

const PASSTHROUGH_MIME_TYPES = new Set(['image/gif', 'image/svg+xml']);

/**
 * Builds an image delivery URL.
 * - Production (`mediaOrigin` configured): serves through R2 custom domain + Cloudflare Image Transformations
 *   with strictly 2 fixed presets (`feed`, `full`) and GIF passthrough to stay within the $0/month 5,000-transformation limit.
 * - Local dev (`mediaOrigin` empty): falls back to the Worker `/api/media/*` proxy reading local Miniflare R2.
 */
export function buildMediaUrl(
  r2Key: string,
  mimeType: string,
  preset: MediaPreset,
  mediaOrigin?: string
): string {
  const cleanKey = r2Key.replace(/^\/+/, '');
  const cleanOrigin = (mediaOrigin ?? '').trim().replace(/\/+$/, '');

  if (!cleanOrigin) {
    return `/api/media/${cleanKey}`;
  }

  if (PASSTHROUGH_MIME_TYPES.has(mimeType.toLowerCase())) {
    return `${cleanOrigin}/${cleanKey}`;
  }

  return `${cleanOrigin}/cdn-cgi/image/${PRESET_PARAMS[preset]}/${cleanKey}`;
}
