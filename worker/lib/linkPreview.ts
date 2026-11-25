import type { LinkPreview } from '../../shared/types.ts';

const MAX_HTML_BYTES = 512 * 1024;
const MAX_REDIRECTS = 3;

function isPrivateIpv4(host: string): boolean {
  const parts = host.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

export function validateExternalUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('올바른 URL 형식이 아닙니다.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('http 또는 https URL만 허용됩니다.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('인증 정보가 포함된 URL은 허용되지 않습니다.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.arpa') ||
    host.startsWith('[') ||
    host.includes(':') ||
    isPrivateIpv4(host)
  ) {
    throw new Error('내부 또는 비공개 네트워크 주소는 가져올 수 없습니다.');
  }

  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/\s+/g, ' ')
    .trim();
}

function parseMetaAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z0-9:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(tag)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[key] = val;
  }
  return attrs;
}

export function extractMetadataFromHtml(html: string, baseUrl: URL): LinkPreview {
  const metaMap = new Map<string, string>();
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];

  for (const tag of metaTags) {
    const attrs = parseMetaAttributes(tag);
    const key = (attrs.property || attrs.name || '').toLowerCase().trim();
    const content = attrs.content;
    if (key && content && !metaMap.has(key)) {
      metaMap.set(key, decodeHtmlEntities(content));
    }
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const docTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]) : '';

  const title =
    metaMap.get('og:title') ||
    metaMap.get('twitter:title') ||
    docTitle ||
    baseUrl.hostname.replace(/^www\./, '');

  const description =
    metaMap.get('og:description') ||
    metaMap.get('twitter:description') ||
    metaMap.get('description') ||
    '';

  const rawImage = metaMap.get('og:image') || metaMap.get('twitter:image') || '';
  let image = '';
  if (rawImage) {
    try {
      const resolved = new URL(rawImage, baseUrl);
      validateExternalUrl(resolved.toString());
      image = resolved.toString();
    } catch {
      image = '';
    }
  }

  return {
    url: baseUrl.toString(),
    title: title.slice(0, 220),
    description: description.slice(0, 320),
    image,
    domain: baseUrl.hostname.replace(/^www\./, ''),
  };
}

async function readLimitedText(response: Response): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      const remaining = MAX_HTML_BYTES - total;
      if (remaining <= 0) break;
      const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
      chunks.push(slice);
      total += slice.byteLength;
      if (total >= MAX_HTML_BYTES) {
        await reader.cancel();
        break;
      }
    }
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8').decode(merged);
}

export async function fetchLinkPreview(rawUrl: string): Promise<LinkPreview> {
  let currentUrl = validateExternalUrl(rawUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
      headers: {
        'User-Agent': 'FeedLogBot/1.0 (+https://feedlog.yunyun.page)',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location || hop === MAX_REDIRECTS) {
        break;
      }
      currentUrl = validateExternalUrl(new URL(location, currentUrl).toString());
      continue;
    }

    if (!res.ok) {
      return {
        url: currentUrl.toString(),
        title: currentUrl.hostname.replace(/^www\./, ''),
        description: '',
        image: '',
        domain: currentUrl.hostname.replace(/^www\./, ''),
      };
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
      return {
        url: currentUrl.toString(),
        title: currentUrl.hostname.replace(/^www\./, ''),
        description: '',
        image: '',
        domain: currentUrl.hostname.replace(/^www\./, ''),
      };
    }

    const html = await readLimitedText(res);
    return extractMetadataFromHtml(html, currentUrl);
  }

  return {
    url: currentUrl.toString(),
    title: currentUrl.hostname.replace(/^www\./, ''),
    description: '',
    image: '',
    domain: currentUrl.hostname.replace(/^www\./, ''),
  };
}
