import { escapeXml } from './escape.ts';

export interface SitemapPostRef {
  id: string;
  updatedAt: string;
}

export function generateSitemapXml(posts: SitemapPostRef[], siteOrigin: string): string {
  const cleanOrigin = siteOrigin.replace(/\/+$/, '');
  const urls: string[] = [];

  const latest = posts.reduce<string | null>((max, post) => {
    return !max || post.updatedAt > max ? post.updatedAt : max;
  }, null);
  const homeLastmod = latest ? `<lastmod>${escapeXml(latest.slice(0, 10))}</lastmod>` : '';
  urls.push(`  <url><loc>${escapeXml(cleanOrigin)}/</loc>${homeLastmod}</url>`);

  for (const post of posts) {
    const lastmod = post.updatedAt ? `<lastmod>${escapeXml(post.updatedAt.slice(0, 10))}</lastmod>` : '';
    urls.push(`  <url><loc>${escapeXml(`${cleanOrigin}/p/${post.id}`)}</loc>${lastmod}</url>`);
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
