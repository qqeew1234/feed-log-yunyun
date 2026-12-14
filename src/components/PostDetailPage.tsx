import { useEffect } from 'react';
import { buildMediaUrl } from '../../shared/media.ts';
import type { PostItem, PostMedia } from '../../shared/types.ts';
import { useEscape } from '../hooks/useEscape.ts';
import { MarkdownBody } from './MarkdownBody.tsx';
import {
  estimateReadingMinutes,
  formatCompactCount,
  formatDotDate,
  formatFullDateTime,
} from '../utils/format.ts';
import { ExternalLinkIcon } from './Icons.tsx';
import { MaterialIcon } from './MaterialIcon.tsx';

interface PostDetailPageProps {
  post: PostItem;
  mediaOrigin: string;
  isDark: boolean;
  onToggleTheme: () => void;
  isBookmarked: boolean;
  /** 라이트박스가 떠 있는 동안 Escape로 상세 페이지를 닫지 않는다 */
  suspended?: boolean;
  /** 현재 목록 기준 이전/다음 글 (Stitch detail footer 규약) */
  prevPost?: PostItem | null;
  nextPost?: PostItem | null;
  onClose: () => void;
  onSelectTag: (slug: string) => void;
  onToggleBookmark: (id: string) => void;
  onShare: (post: PostItem) => void;
  onOpenMedia: (post: PostItem, mediaList: PostMedia[], index: number) => void;
  onOpenPost?: (post: PostItem) => void;
}

/**
 * Stitch Post Detail 전용 페이지 (/p/:id).
 * 맥락 헤더(돌아가기 · FeedLog | 저장 · 테마) + max-w-3xl 본문 +
 * 관련 News 카드 + 작성자/공유 푸터 + 이전/다음 글 내비게이션.
 */
export function PostDetailPage({
  post,
  mediaOrigin,
  isDark,
  onToggleTheme,
  isBookmarked,
  suspended = false,
  prevPost = null,
  nextPost = null,
  onClose,
  onSelectTag,
  onToggleBookmark,
  onShare,
  onOpenMedia,
  onOpenPost,
}: PostDetailPageProps) {
  useEscape(!suspended, onClose);

  // 이전/다음 글로 이동하면 페이지 맨 위로 되돌린다
  useEffect(() => {
    window.scrollTo({ top: 0 });
    document.title = `${post.title || '제목 없는 기록'} — FeedLog (@yunyun)`;
  }, [post.id, post.title]);

  return (
    <div className="detail-page">
      <header className="detail-page-header">
        <div className="detail-page-header-inner">
          <button type="button" className="back-link" onClick={onClose}>
            <MaterialIcon name="arrow_back" size={18} />
            <span className="back-label back-label--long">피드로 돌아가기</span>
            <span className="back-label back-label--short">피드</span>
          </button>
          <span className="header-divider detail-header-divider" aria-hidden="true" />
          <span className="detail-brand">
            <span className="detail-brand-name">FeedLog</span>
            <span className="detail-brand-handle">@yunyun</span>
          </span>

          <div className="detail-page-head-actions">
            <button
              type="button"
              className={`detail-save-btn${isBookmarked ? ' is-saved' : ''}`}
              onClick={() => onToggleBookmark(post.id)}
              aria-pressed={isBookmarked}
              aria-label={isBookmarked ? '저장됨' : '저장'}
              title={isBookmarked ? '저장함에서 제거' : '저장함에 추가'}
            >
              <MaterialIcon name={isBookmarked ? 'bookmark' : 'bookmark_border'} size={16} filled={isBookmarked} />
              <span className="detail-save-label">{isBookmarked ? '저장됨' : '저장'}</span>
            </button>
            <button
              type="button"
              className="glass-btn icon-square-btn detail-theme-btn"
              onClick={onToggleTheme}
              title={isDark ? '라이트 테마로 전환' : '다크 테마로 전환'}
              aria-label={isDark ? '라이트 테마로 전환' : '다크 테마로 전환'}
            >
              <MaterialIcon name={isDark ? 'light_mode' : 'dark_mode'} size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="detail-article-wrap">
        <article className="detail-article">
          <header className="detail-article-head">
            <div className="detail-meta-row">
              <div className="feed-card-meta">
                <span className={`type-pill ${post.type === 'note' ? 'type-pill--note' : 'type-pill--news'}`}>
                  {post.type === 'note' ? 'Note' : 'News'}
                </span>
                <time className="feed-time" dateTime={post.createdAt} title={formatFullDateTime(post.createdAt)}>
                  {formatDotDate(post.createdAt)}
                </time>
                <span className="feed-time">· {estimateReadingMinutes(post.body)}분 읽기</span>
              </div>
              <span className="feed-meta-views" title={`조회수 ${post.viewCount}`}>
                <MaterialIcon name="visibility" size={16} />
                <span>{formatCompactCount(post.viewCount)}</span>
              </span>
            </div>

            {post.title && <h1 className="detail-title">{post.title}</h1>}

            {post.tags.length > 0 && (
              <div className="detail-tags-row">
                {post.tags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    className="detail-tag-chip"
                    onClick={() => {
                      onSelectTag(tag.slug);
                      onClose();
                    }}
                  >
                    #{tag.name}
                  </button>
                ))}
              </div>
            )}
          </header>

          <MarkdownBody className="markdown-prose detail-body">{post.body}</MarkdownBody>

          {post.type === 'news' && post.linkUrl && (
            <a
              href={post.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="link-preview-card link-preview-card--news"
            >
              {post.linkImage && (
                <img
                  src={post.linkImage}
                  alt={post.linkTitle || ''}
                  width={1200}
                  height={675}
                  className="link-preview-thumb"
                  loading="lazy"
                  decoding="async"
                  onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
                />
              )}
              <div className="link-preview-body">
                <span className="link-preview-domain">
                  <ExternalLinkIcon />
                  <span>{post.linkDomain || post.linkUrl}</span>
                </span>
                <span className="link-preview-title">{post.linkTitle || post.linkUrl}</span>
                {post.linkDescription && (
                  <span className="link-preview-desc">{post.linkDescription}</span>
                )}
              </div>
            </a>
          )}

          {/* Note 참고 링크 — Stitch 상세 "관련 News" 카드 규격 */}
          {post.type === 'note' && post.linkUrl && (
            <a
              href={post.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="glass-panel detail-ref-card"
            >
              <span className="detail-ref-head">
                <span className="detail-ref-head-left">
                  <span className="type-pill type-pill--news">관련 News</span>
                  <span className="detail-ref-domain">{post.linkDomain || post.linkUrl}</span>
                </span>
                <MaterialIcon name="open_in_new" size={18} />
              </span>
              <span className="detail-ref-title">{post.linkTitle || post.linkUrl}</span>
              {post.linkDescription && <span className="detail-ref-desc">{post.linkDescription}</span>}
            </a>
          )}

          {post.media.length > 0 && (
            <div className={`media-grid media-grid--${Math.min(post.media.length, 4)}`}>
              {post.media.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  className="media-tile-btn"
                  onClick={() => onOpenMedia(post, post.media, idx)}
                  aria-label={m.alt || `첨부 이미지 ${idx + 1} 크게 보기`}
                >
                  <img
                    src={buildMediaUrl(m.r2Key, m.mimeType, 'feed', mediaOrigin)}
                    alt={m.alt || ''}
                    width={960}
                    height={600}
                    loading="lazy"
                    decoding="async"
                    onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
                  />
                </button>
              ))}
            </div>
          )}

          <footer className="detail-footer">
            <div className="detail-footer-row">
              <span className="detail-author">작성자 @yunyun · 공개 아카이브</span>
              <button
                type="button"
                className="glass-btn detail-share-btn"
                onClick={() => onShare(post)}
                title="퍼머링크 복사"
              >
                <MaterialIcon name="share" size={16} />
                <span>링크 공유</span>
              </button>
            </div>

            {(prevPost || nextPost) && onOpenPost && (
              <nav className="post-nav" aria-label="이전 및 다음 글">
                {prevPost ? (
                  <button type="button" className="post-nav-item" onClick={() => onOpenPost(prevPost)}>
                    <span className="post-nav-label">이전 글 · {prevPost.type === 'note' ? 'Note' : 'News'}</span>
                    <span className="post-nav-title">{prevPost.title || '제목 없는 기록'}</span>
                  </button>
                ) : (
                  <span />
                )}
                {nextPost && (
                  <button
                    type="button"
                    className="post-nav-item post-nav-item--next"
                    onClick={() => onOpenPost(nextPost)}
                  >
                    <span className="post-nav-label">다음 글 · {nextPost.type === 'note' ? 'Note' : 'News'}</span>
                    <span className="post-nav-title">{nextPost.title || '제목 없는 기록'}</span>
                  </button>
                )}
              </nav>
            )}
          </footer>
        </article>
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>FeedLog (@yunyun) · Note + News 아카이브</span>
          <span className="footer-domain--long">RSS 2.0 · yunyun.page</span>
          <span className="footer-domain--short">RSS 2.0</span>
        </div>
      </footer>
    </div>
  );
}
