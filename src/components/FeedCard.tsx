import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { buildMediaUrl } from '../../shared/media.ts';
import type { PostItem, PostMedia } from '../../shared/types.ts';
import { formatCompactCount, formatFullDateTime, formatRelativeTime } from '../utils/format.ts';
import {
  BookmarkIcon,
  ChevronRightIcon,
  EditIcon,
  ExternalLinkIcon,
  EyeIcon,
  FileTextIcon,
  NewspaperIcon,
  PinIcon,
  ShareIcon,
  TrashIcon,
} from './Icons.tsx';

interface FeedCardProps {
  post: PostItem;
  mediaOrigin: string;
  selectedTag: string | null;
  isBookmarked: boolean;
  isAdmin: boolean;
  onOpenDetail: (post: PostItem) => void;
  onSelectTag: (slug: string) => void;
  onToggleBookmark: (id: string) => void;
  onShare: (post: PostItem) => void;
  onOpenMedia: (post: PostItem, mediaList: PostMedia[], index: number) => void;
  onTrackView: (id: string) => void;
  onEdit?: (post: PostItem) => void;
  onTogglePin?: (post: PostItem) => void;
  onDelete?: (post: PostItem) => void;
}

export function FeedCard({
  post,
  mediaOrigin,
  selectedTag,
  isBookmarked,
  isAdmin,
  onOpenDetail,
  onSelectTag,
  onToggleBookmark,
  onShare,
  onOpenMedia,
  onTrackView,
  onEdit,
  onTogglePin,
  onDelete,
}: FeedCardProps) {
  const isLongNote =
    post.type === 'note' && (post.body.length > 320 || post.body.split('\n').length > 6);

  return (
    <article className="glass-card feed-card">
      <div className="feed-card-header">
        <div className="feed-card-meta">
          <span className={`type-pill ${post.type === 'note' ? 'type-pill--note' : 'type-pill--news'}`}>
            {post.type === 'note' ? <FileTextIcon width={13} height={13} /> : <NewspaperIcon width={13} height={13} />}
            <span>{post.type === 'note' ? 'Note' : 'News'}</span>
          </span>

          {post.isPinned && (
            <span className="pin-pill">
              <PinIcon width={12} height={12} />
              고정됨
            </span>
          )}

          <time
            className="feed-time"
            dateTime={post.createdAt}
            title={formatFullDateTime(post.createdAt)}
          >
            {formatRelativeTime(post.createdAt)}
          </time>
        </div>

        <span
          className="feed-time"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
          title={`조회수 ${post.viewCount}`}
        >
          <EyeIcon width={14} height={14} />
          <span>{formatCompactCount(post.viewCount)}</span>
        </span>
      </div>

      {post.title && (
        <h2 className="feed-card-title" onClick={() => onOpenDetail(post)}>
          {post.title}
        </h2>
      )}

      {post.body && (
        <div
          className={`feed-card-body markdown-prose ${isLongNote ? 'is-clamped' : ''}`}
          onClick={post.type === 'note' ? () => onOpenDetail(post) : undefined}
          style={post.type === 'note' ? { cursor: 'pointer' } : undefined}
        >
          <Markdown remarkPlugins={[remarkGfm]}>{post.body}</Markdown>
        </div>
      )}

      {(isLongNote || post.type === 'note') && (
        <button
          type="button"
          className="read-more-btn"
          onClick={() => onOpenDetail(post)}
        >
          <span>{isLongNote ? '전문 읽기' : '상세 보기'}</span>
          <ChevronRightIcon />
        </button>
      )}

      {post.linkUrl && (
        <a
          href={post.linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="link-preview-card"
          onClick={() => onTrackView(post.id)}
        >
          {post.linkImage && (
            <img
              src={post.linkImage}
              alt={post.linkTitle || ''}
              className="link-preview-thumb"
              loading="lazy"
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
              className={`card-tag-pill ${selectedTag === tag.slug ? 'is-active' : ''}`}
              onClick={() => onSelectTag(tag.slug)}
            >
              #{tag.name}
            </button>
          ))}
        </div>
      )}

      <div className="feed-card-footer">
        <div className="feed-footer-left">
          <button
            type="button"
            className="card-action-btn"
            onClick={() => onShare(post)}
            title="퍼머링크 복사"
          >
            <ShareIcon />
            <span>공유</span>
          </button>
          <button
            type="button"
            className={`card-action-btn ${isBookmarked ? 'is-bookmarked' : ''}`}
            onClick={() => onToggleBookmark(post.id)}
            aria-pressed={isBookmarked}
          >
            <BookmarkIcon filled={isBookmarked} />
            <span>{isBookmarked ? '저장됨' : '저장'}</span>
          </button>
        </div>

        {isAdmin && (
          <div className="feed-footer-right">
            <button
              type="button"
              className="card-action-btn"
              onClick={() => onTogglePin?.(post)}
              title={post.isPinned ? '고정 해제' : '상단 고정'}
            >
              <PinIcon />
            </button>
            <button
              type="button"
              className="card-action-btn"
              onClick={() => onEdit?.(post)}
              title="수정"
            >
              <EditIcon />
            </button>
            <button
              type="button"
              className="card-action-btn is-danger"
              onClick={() => onDelete?.(post)}
              title="삭제"
            >
              <TrashIcon />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
