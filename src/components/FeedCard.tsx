import { Suspense, lazy, memo, type ReactNode } from 'react';
import { buildMediaUrl } from '../../shared/media.ts';
import type { PostItem, PostMedia } from '../../shared/types.ts';
import {
  estimateReadingMinutes,
  formatCompactCount,
  formatDotDate,
  formatFullDateTime,
} from '../utils/format.ts';

// react-markdown/remark-gfm은 무거운 파서라 초기 번들에서 분리한다.
// 청크가 도착하기 전에는 본문을 평문으로 먼저 보여주고 도착 즉시 마크다운으로 교체한다.
const MarkdownBody = lazy(() =>
  import('./MarkdownBody.tsx').then((m) => ({ default: m.MarkdownBody }))
);
import {
  ChevronRightIcon,
  EditIcon,
  ExternalLinkIcon,
  PinIcon,
  TrashIcon,
} from './Icons.tsx';
import { MaterialIcon } from './MaterialIcon.tsx';

interface FeedCardProps {
  post: PostItem;
  /** 목록 첫 카드 — Stitch featured hero 카드로 크게 렌더링 */
  featured?: boolean;
  mediaOrigin: string;
  selectedTag: string | null;
  query?: string;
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

function HighlightedText({ text, query }: { text: string; query?: string }) {
  const keyword = (query ?? '').trim();
  if (!keyword) return <>{text}</>;

  const lower = text.toLowerCase();
  const target = keyword.toLowerCase();
  const parts: ReactNode[] = [];
  let from = 0;
  let index = lower.indexOf(target);

  while (index !== -1) {
    if (index > from) parts.push(text.slice(from, index));
    parts.push(<mark key={`mark-${index}`}>{text.slice(index, index + keyword.length)}</mark>);
    from = index + keyword.length;
    index = lower.indexOf(target, from);
  }
  if (from < text.length) parts.push(text.slice(from));

  return <>{parts}</>;
}

function FeedCardBase({
  post,
  featured = false,
  mediaOrigin,
  selectedTag,
  query,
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

  const featuredMetaIsDomain = post.type === 'news' && Boolean(post.linkDomain || post.linkUrl);
  const featuredMeta = featuredMetaIsDomain
    ? post.linkDomain || post.linkUrl
    : `yunyun.page · ${estimateReadingMinutes(post.body)}분 읽기`;

  return (
    <article className={`glass-card feed-card feed-card--${post.type}${featured ? ' feed-card--featured' : ''}`}>
      <div className="feed-card-header">
        <div className="feed-card-meta">
          <span className={`type-pill ${post.type === 'note' ? 'type-pill--note' : 'type-pill--news'}`}>
            {post.type === 'note' ? 'Note' : 'News'}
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
            {formatDotDate(post.createdAt)}
          </time>

          {/* Stitch featured 카드 헤더 인라인 태그 (데스크톱) */}
          {featured &&
            post.tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                className="feed-inline-tag"
                onClick={() => onSelectTag(tag.slug)}
                aria-label={`태그: ${tag.name}`}
              >
                #{tag.name}
              </button>
            ))}
        </div>

        <span className="feed-meta-views" title={`조회수 ${post.viewCount}`}>
          <MaterialIcon name="visibility" size={16} />
          <span>{formatCompactCount(post.viewCount)}</span>
        </span>
      </div>

      {post.title && (
        <h2 className="feed-card-title">
          <button
            type="button"
            className="feed-card-title-btn"
            onClick={() => onOpenDetail(post)}
          >
            <HighlightedText text={post.title} query={query} />
          </button>
        </h2>
      )}

      {post.body && (
        <Suspense
          fallback={
            <div className={`feed-card-body markdown-prose ${isLongNote ? 'is-clamped' : ''}`}>{post.body}</div>
          }
        >
          <MarkdownBody className={`feed-card-body markdown-prose ${isLongNote ? 'is-clamped' : ''}`}>
            {post.body}
          </MarkdownBody>
        </Suspense>
      )}

      {isLongNote && (
        <button
          type="button"
          className="read-more-btn"
          onClick={() => onOpenDetail(post)}
        >
          <span>{isLongNote ? '전문 읽기' : '상세 보기'}</span>
          <ChevronRightIcon />
        </button>
      )}

      {/* News는 OG 썸네일·제목·도메인 프리뷰 카드로, Note의 참고 링크는 가벼운 한 줄 참조로 차별화한다. */}
      {post.type === 'news' && post.linkUrl && (
        <a
          href={post.linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`link-preview-card link-preview-card--news ${
            post.linkImage ? 'link-preview-card--wide' : 'link-preview-card--compact'
          }`}
          onClick={() => onTrackView(post.id)}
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
            <span className="link-preview-title">
              <HighlightedText text={post.linkTitle || post.linkUrl} query={query} />
            </span>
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
          onClick={() => onTrackView(post.id)}
        >
          <span className="link-ref-icon" aria-hidden="true">
            <ExternalLinkIcon />
          </span>
          <span className="link-ref-main">
            <span className="link-ref-domain">{post.linkDomain || post.linkUrl}</span>
            <span className="link-ref-title">
              <HighlightedText text={post.linkTitle || post.linkUrl} query={query} />
            </span>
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
        <div className="feed-footer-left">
          {/* Stitch 카드 푸터 좌측: featured=도메인·읽기시간(모바일은 태그), News=도메인, Note=태그 */}
          {featured ? (
            <>
              <span
                className={`feed-card-footer-meta feed-meta-desktop${featuredMetaIsDomain ? ' feed-card-footer-meta--news' : ''}`}
              >
                {featuredMeta}
              </span>
              <span className="feed-footer-tags feed-meta-mobile">
                {post.tags.length > 0
                  ? post.tags.map((tag) => (
                      <button
                        key={tag.id}
                        type="button"
                        className={`feed-footer-tag${selectedTag === tag.slug ? ' is-active' : ''}`}
                        onClick={() => onSelectTag(tag.slug)}
                      >
                        #{tag.name}
                      </button>
                    ))
                  : featuredMeta}
              </span>
            </>
          ) : post.type === 'news' ? (
            (post.linkDomain || post.linkUrl) && (
              <span className="feed-card-footer-meta feed-card-footer-meta--news">
                {post.linkDomain || post.linkUrl}
              </span>
            )
          ) : (
            <span className="feed-footer-tags">
              {post.tags.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  className={`feed-footer-tag${selectedTag === tag.slug ? ' is-active' : ''}`}
                  onClick={() => onSelectTag(tag.slug)}
                >
                  #{tag.name}
                </button>
              ))}
            </span>
          )}
        </div>

        <div className="feed-footer-right">
          <button
            type="button"
            className="card-action-btn"
            onClick={() => onShare(post)}
            title="퍼머링크 복사"
          >
            <MaterialIcon name="share" size={16} />
            <span>공유</span>
          </button>
          <button
            type="button"
            className={`card-action-btn ${isBookmarked ? 'is-bookmarked' : ''}`}
            onClick={() => onToggleBookmark(post.id)}
            aria-pressed={isBookmarked}
          >
            <MaterialIcon name={isBookmarked ? 'bookmark' : 'bookmark_border'} size={16} filled={isBookmarked} />
            <span>{isBookmarked ? '저장됨' : '저장'}</span>
          </button>
          {isAdmin && (
            <>
            <button
              type="button"
              className="card-action-btn"
              onClick={() => onTogglePin?.(post)}
              title={post.isPinned ? '고정 해제' : '상단 고정'}
              aria-label={post.isPinned ? '상단 고정 해제' : '상단에 고정'}
              aria-pressed={post.isPinned}
            >
              <PinIcon />
            </button>
            <button
              type="button"
              className="card-action-btn"
              onClick={() => onEdit?.(post)}
              title="수정"
              aria-label="포스트 수정"
            >
              <EditIcon />
            </button>
            <button
              type="button"
              className="card-action-btn is-danger"
              onClick={() => onDelete?.(post)}
              title="삭제"
              aria-label="포스트 삭제"
            >
              <TrashIcon />
            </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

/** 검색어 입력 등 부모 리렌더 시 본문/이미지를 재파싱하지 않도록 메모이제이션한다. */
export const FeedCard = memo(FeedCardBase);
