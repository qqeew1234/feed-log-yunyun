import { describe, expect, it } from 'vitest';
import { generateRssXml } from '../worker/lib/rss.ts';
import type { PostItem } from '../shared/types.ts';

function makePost(overrides: Partial<PostItem> = {}): PostItem {
  return {
    id: 'abc123',
    type: 'news',
    title: null,
    body: '본문 내용',
    linkUrl: 'https://example.com/article',
    linkTitle: 'Example <Title> & "Quotes"',
    linkDescription: null,
    linkImage: null,
    linkDomain: 'example.com',
    isPinned: false,
    viewCount: 0,
    createdAt: '2026-11-25T00:00:00.000Z',
    updatedAt: '2026-11-25T00:00:00.000Z',
    tags: [{ id: 1, name: 'AI <Infra>', slug: 'ai' }],
    media: [],
    ...overrides,
  };
}

describe('generateRssXml', () => {
  it('escapes XML special chars in titles, descriptions, and categories', () => {
    const xml = generateRssXml([makePost()], 'https://feedlog.yunyun.page/');
    expect(xml).toContain('[News] Example &lt;Title&gt; &amp; &quot;Quotes&quot;');
    expect(xml).not.toContain('Example <Title>');
    expect(xml).toContain('<category>AI &lt;Infra&gt;</category>');
    expect(xml).toContain('<link>https://feedlog.yunyun.page/p/abc123</link>');
    expect(xml).toContain('<guid isPermaLink="true">https://feedlog.yunyun.page/p/abc123</guid>');
  });

  it('prefers an explicit post title and falls back to first body line', () => {
    const titled = generateRssXml([makePost({ title: '명시된 제목' })], 'https://feedlog.yunyun.page');
    expect(titled).toContain('<title>명시된 제목</title>');

    const longLine = '가'.repeat(120);
    const untitled = generateRssXml(
      [makePost({ title: null, linkTitle: null, linkUrl: null, body: `${longLine}\n둘째 줄` })],
      'https://feedlog.yunyun.page'
    );
    expect(untitled).toContain(`${'가'.repeat(77)}...`);
  });

  it('renders a valid channel even with zero posts', () => {
    const xml = generateRssXml([], 'https://feedlog.yunyun.page');
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain('<title>FeedLog (@yunyun)</title>');
    expect(xml).not.toContain('<item>');
  });
});
