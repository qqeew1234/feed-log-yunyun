import { useEffect } from 'react';
import { buildMediaUrl } from '../../shared/media.ts';
import type { PostItem, PostMedia } from '../../shared/types.ts';
import { useEscape } from '../hooks/useEscape.ts';
import { useModal } from '../hooks/useModal.ts';
import { MarkdownBody } from './MarkdownBody.tsx';
import {
  estimateReadingMinutes,
  formatCompactCount,
  formatDotDate,
  formatFullDateTime,
} from '../utils/format.ts';
import {
  BookmarkIcon,
  ChevronRightIcon,
  CloseIcon,
  ExternalLinkIcon,
  EyeIcon,
  FileTextIcon,
  NewspaperIcon,
  ShareIcon,
} from './Icons.tsx';

interface PostDetailModalProps {
  post: PostItem;
  mediaOrigin: string;
  isBookmarked: boolean;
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

export function PostDetailModal({
  post,
  mediaOrigin,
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
}: PostDetailModalProps) {
  const panelRef = useModal<HTMLDivElement>(!suspended);
  useEscape(!suspended, onClose);

  // 이전/다음 글로 이동하면 패널을 맨 위로 되돌린다
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
  }, [post.id, panelRef]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal={suspended ? undefined : true}
      aria-hidden={suspended || undefined}
      aria-label={post.title || '포스트 상세'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-panel-strong modal-panel" ref={panelRef} tabIndex={-1}>
        <div className="modal-header">
          <div className="feed-card-meta">
            <span className={`type-pill ${post.type === 'note' ? 'type-pill--note' : 'type-pill--news'}`}>
              {post.type === 'note' ? <FileTextIcon width={13} height={13} /> : <NewspaperIcon width={13} height={13} />}
              <span>{post.type === 'note' ? 'Note' : 'News'}</span>
            </span>
            <time className="feed-time" dateTime={post.createdAt} title={formatFullDateTime(post.createdAt)}>
              {formatDotDate(post.createdAt)}
            </time>
            <span className="feed-time">· {estimateReadingMinutes(post.body)}분 읽기</span>
            <span className="feed-meta-views">
              <EyeIcon width={14} height={14} />
              <span>{formatCompactCount(post.viewCount)}</span>
            </span>
          </div>

          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={onClose}
            aria-label="닫기"
          >
            <CloseIcon />
          </button>
        </div>

        {post.title && <h2 className="modal-detail-title">{post.title}</h2>}

        {/* Stitch 상세 규약 — 태그는 제목 바로 아래, 본문 위 */}
        {post.tags.length > 0 && (
          <div className="card-tags-row">
            {post.tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                className="card-tag-pill"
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

        <MarkdownBody className="feed-card-body markdown-prose">{post.body}</MarkdownBody>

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

        {post.type === 'note' && post.linkUrl && (
          <a
            href={post.linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="link-preview-card link-preview-card--reference"
          >
            <span className="link-ref-icon" aria-hidden="true">
              <ExternalLinkIcon />
            </span>
            <span className="link-ref-main">
              <span className="link-ref-domain">{post.linkDomain || post.linkUrl}</span>
              <span className="link-ref-title">{post.linkTitle || post.linkUrl}</span>
            </span>
            <ChevronRightIcon />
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

        <div className="feed-card-footer">
          <span className="detail-author">작성자 @yunyun · 공개 아카이브</span>
          <div className="feed-footer-right">
            <button type="button" className="glass-btn" onClick={() => onShare(post)} title="퍼머링크 복사">
              <ShareIcon />
              <span>링크 공유</span>
            </button>
            <button
              type="button"
              className={`glass-btn ${isBookmarked ? 'is-bookmarked' : ''}`}
              onClick={() => onToggleBookmark(post.id)}
              aria-pressed={isBookmarked}
            >
              <BookmarkIcon filled={isBookmarked} />
              <span>{isBookmarked ? '저장됨' : '저장'}</span>
            </button>
          </div>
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
      </div>
    </div>
  );
}
