import { useEffect } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { buildMediaUrl } from '../../shared/media.ts';
import type { PostItem, PostMedia } from '../../shared/types.ts';
import { useModal } from '../hooks/useModal.ts';
import { formatCompactCount, formatFullDateTime } from '../utils/format.ts';
import {
  BookmarkIcon,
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
  onClose: () => void;
  onSelectTag: (slug: string) => void;
  onToggleBookmark: (id: string) => void;
  onShare: (post: PostItem) => void;
  onOpenMedia: (post: PostItem, mediaList: PostMedia[], index: number) => void;
}

export function PostDetailModal({
  post,
  mediaOrigin,
  isBookmarked,
  suspended = false,
  onClose,
  onSelectTag,
  onToggleBookmark,
  onShare,
  onOpenMedia,
}: PostDetailModalProps) {
  const panelRef = useModal<HTMLDivElement>(!suspended);

  useEffect(() => {
    if (suspended) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, suspended]);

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
            <span className="feed-time">{formatFullDateTime(post.createdAt)}</span>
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

        <div className="feed-card-body markdown-prose">
          <Markdown remarkPlugins={[remarkGfm]}>{post.body}</Markdown>
        </div>

        {post.linkUrl && (
          <a
            href={post.linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="link-preview-card"
          >
            {post.linkImage && (
              <img
                src={post.linkImage}
                alt={post.linkTitle || ''}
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
                  loading="lazy"
                  decoding="async"
                  onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
                />
              </button>
            ))}
          </div>
        )}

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

        <div className="feed-card-footer">
          <div className="feed-footer-left">
            <button type="button" className="glass-btn" onClick={() => onShare(post)}>
              <ShareIcon />
              <span>퍼머링크 복사</span>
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
      </div>
    </div>
  );
}
