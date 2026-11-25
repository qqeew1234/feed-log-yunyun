import type { PostItem } from '../../shared/types.ts';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildItemTitle(post: PostItem): string {
  if (post.title) return post.title;
  if (post.linkTitle) return `[News] ${post.linkTitle}`;
  const firstLine = post.body.split('\n')[0]?.trim() ?? 'FeedLog Entry';
  return firstLine.length > 80 ? `${firstLine.slice(0, 77)}...` : firstLine;
}

function buildItemDescription(post: PostItem): string {
  const parts: string[] = [post.body];
  if (post.linkTitle || post.linkUrl) {
    parts.push(`\n출처: ${post.linkTitle ?? post.linkDomain ?? ''} (${post.linkUrl ?? ''})`);
  }
  return parts.join('\n').trim();
}

export function generateRssXml(posts: PostItem[], siteOrigin: string): string {
  const cleanOrigin = siteOrigin.replace(/\/+$/, '');
  const nowRfc822 = new Date().toUTCString();

  const itemsXml = posts
    .map((post) => {
      const link = `${cleanOrigin}/p/${post.id}`;
      const pubDate = new Date(post.createdAt).toUTCString();
      const categories = post.tags
        .map((t) => `<category>${escapeXml(t.name)}</category>`)
        .join('');

      return `    <item>
      <title>${escapeXml(buildItemTitle(post))}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <description>${escapeXml(buildItemDescription(post))}</description>
      ${categories}
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>FeedLog (@yunyun)</title>
    <link>${escapeXml(cleanOrigin)}/</link>
    <description>전문 분야의 분석·기술 노트(Note)와 업계 동향·새 소식(News)을 모으는 X 스타일 타임라인 아카이브</description>
    <language>ko</language>
    <lastBuildDate>${escapeXml(nowRfc822)}</lastBuildDate>
    <atom:link href="${escapeXml(cleanOrigin)}/rss.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;
}
