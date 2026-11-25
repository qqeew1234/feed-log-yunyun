import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { buildMediaUrl } from '../../shared/media.ts';
import type { PostItem, PostMedia, PostType, TagSummary } from '../../shared/types.ts';
import {
  createPost,
  deleteUploadedMedia,
  fetchLinkPreview,
  updatePost,
  uploadMediaFile,
} from '../services/api.ts';
import { CloseIcon, ExternalLinkIcon, ImageIcon, LinkIcon, PinIcon } from './Icons.tsx';

interface ComposerCardProps {
  existingTags: TagSummary[];
  mediaOrigin: string;
  initialPost?: PostItem | null;
  onSaved: (item: PostItem, isEdit: boolean) => void;
  onCancel?: () => void;
  onNotify: (msg: string) => void;
}

export function ComposerCard({
  existingTags,
  mediaOrigin,
  initialPost = null,
  onSaved,
  onCancel,
  onNotify,
}: ComposerCardProps) {
  const isEdit = Boolean(initialPost);

  const [type, setType] = useState<PostType>(initialPost?.type ?? 'news');
  const [title, setTitle] = useState(initialPost?.title ?? '');
  const [body, setBody] = useState(initialPost?.body ?? '');
  const [notePreview, setNotePreview] = useState(false);

  const [linkUrl, setLinkUrl] = useState(initialPost?.linkUrl ?? '');
  const [linkTitle, setLinkTitle] = useState(initialPost?.linkTitle ?? '');
  const [linkDescription, setLinkDescription] = useState(initialPost?.linkDescription ?? '');
  const [linkImage, setLinkImage] = useState(initialPost?.linkImage ?? '');
  const [linkDomain, setLinkDomain] = useState(initialPost?.linkDomain ?? '');
  const [fetchingPreview, setFetchingPreview] = useState(false);

  const [tags, setTags] = useState<string[]>(initialPost?.tags.map((t) => t.name) ?? []);
  const [tagInput, setTagInput] = useState('');
  const [media, setMedia] = useState<PostMedia[]>(initialPost?.media ?? []);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [isPinned, setIsPinned] = useState(initialPost?.isPinned ?? false);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!initialPost) return;
    setType(initialPost.type);
    setTitle(initialPost.title ?? '');
    setBody(initialPost.body);
    setLinkUrl(initialPost.linkUrl ?? '');
    setLinkTitle(initialPost.linkTitle ?? '');
    setLinkDescription(initialPost.linkDescription ?? '');
    setLinkImage(initialPost.linkImage ?? '');
    setLinkDomain(initialPost.linkDomain ?? '');
    setTags(initialPost.tags.map((t) => t.name));
    setMedia(initialPost.media);
    setIsPinned(initialPost.isPinned);
  }, [initialPost]);

  const handleLoadPreview = async (targetUrl?: string) => {
    const raw = (targetUrl ?? linkUrl).trim();
    if (!raw) return;
    setFetchingPreview(true);
    try {
      const { preview } = await fetchLinkPreview(raw);
      setLinkUrl(preview.url);
      setLinkTitle(preview.title);
      setLinkDescription(preview.description);
      setLinkImage(preview.image);
      setLinkDomain(preview.domain);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '링크 미리보기를 가져오지 못했습니다.');
    } finally {
      setFetchingPreview(false);
    }
  };

  const addTag = (raw: string) => {
    const clean = raw.replace(/^#+/, '').trim();
    if (!clean) return;
    if (tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setTagInput('');
      return;
    }
    if (tags.length >= 10) {
      onNotify('태그는 최대 10개까지 추가할 수 있습니다.');
      return;
    }
    setTags((prev) => [...prev, clean.slice(0, 32)]);
    setTagInput('');
  };

  const handleUploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    const remaining = 4 - media.length;
    if (remaining <= 0) {
      onNotify('이미지는 최대 4장까지 첨부할 수 있습니다.');
      return;
    }

    setUploadingMedia(true);
    try {
      for (const file of list.slice(0, remaining)) {
        const { media: uploaded } = await uploadMediaFile(file);
        setMedia((prev) => [...prev, uploaded]);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '이미지 업로드에 실패했습니다.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleRemoveMedia = async (item: PostMedia) => {
    setMedia((prev) => prev.filter((m) => m.id !== item.id));
    if (!isEdit) {
      try {
        await deleteUploadedMedia(item.id);
      } catch {
        // ignore cleanup error
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pendingTag = tagInput.replace(/^#+/, '').trim();
    const finalTags = pendingTag && !tags.some((t) => t.toLowerCase() === pendingTag.toLowerCase())
      ? [...tags, pendingTag.slice(0, 32)]
      : tags;

    if (!body.trim() && !linkUrl.trim()) {
      onNotify('본문 또는 링크 URL을 입력해 주세요.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        type,
        title: type === 'note' ? title.trim() || null : title.trim() || null,
        body: body.trim(),
        linkUrl: linkUrl.trim() || null,
        linkTitle: linkTitle.trim() || null,
        linkDescription: linkDescription.trim() || null,
        linkImage: linkImage.trim() || null,
        linkDomain: linkDomain.trim() || null,
        isPinned,
        tags: finalTags,
        media: media.map((m) => ({ id: m.id, alt: m.alt })),
      };

      const { item } = isEdit && initialPost
        ? await updatePost(initialPost.id, payload)
        : await createPost(payload);

      if (!isEdit) {
        setTitle('');
        setBody('');
        setLinkUrl('');
        setLinkTitle('');
        setLinkDescription('');
        setLinkImage('');
        setLinkDomain('');
        setTags([]);
        setTagInput('');
        setMedia([]);
        setIsPinned(false);
        setNotePreview(false);
      }
      onSaved(item, isEdit);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '저장에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const suggestedTags = existingTags
    .filter((et) => !tags.some((t) => t.toLowerCase() === et.name.toLowerCase()))
    .slice(0, 8);

  return (
    <form
      className={isEdit ? '' : 'glass-panel composer-card'}
      style={isEdit ? { display: 'flex', flexDirection: 'column', gap: 12 } : undefined}
      onSubmit={handleSubmit}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files?.length) {
          void handleUploadFiles(e.dataTransfer.files);
        }
      }}
    >
      <div className="composer-top-row">
        <div className="composer-type-switch" role="group" aria-label="포스트 유형">
          <button
            type="button"
            className={`composer-type-btn ${type === 'news' ? 'is-active' : ''}`}
            onClick={() => {
              setType('news');
              setNotePreview(false);
            }}
          >
            News (링크+코멘트)
          </button>
          <button
            type="button"
            className={`composer-type-btn ${type === 'note' ? 'is-active' : ''}`}
            onClick={() => setType('note')}
          >
            Note (심층 정리)
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {type === 'note' && (
            <button
              type="button"
              className="glass-btn"
              style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }}
              onClick={() => setNotePreview((prev) => !prev)}
            >
              {notePreview ? '편집으로' : '마크다운 미리보기'}
            </button>
          )}
          <button
            type="button"
            className={`glass-btn ${isPinned ? 'is-active' : ''}`}
            style={{
              minHeight: 36,
              padding: '0 11px',
              fontSize: 13,
              borderColor: isPinned ? 'var(--brand-primary)' : undefined,
              color: isPinned ? 'var(--brand-primary)' : undefined,
            }}
            onClick={() => setIsPinned((prev) => !prev)}
          >
            <PinIcon />
            <span>{isPinned ? '고정됨' : '상단 고정'}</span>
          </button>
        </div>
      </div>

      {type === 'note' && (
        <input
          type="text"
          className="glass-field"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="노트 제목 (선택 사항이지만 Note에서는 권장)"
          maxLength={200}
        />
      )}

      {notePreview && type === 'note' ? (
        <div
          className="glass-field markdown-prose"
          style={{ minHeight: 140, overflowY: 'auto' }}
        >
          {body.trim() ? <Markdown remarkPlugins={[remarkGfm]}>{body}</Markdown> : '미리볼 내용이 없습니다.'}
        </div>
      ) : (
        <textarea
          className="glass-field glass-textarea"
          style={{ minHeight: type === 'note' ? 150 : 90 }}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onPaste={(e) => {
            const files = e.clipboardData?.files;
            if (files && files.length > 0) {
              e.preventDefault();
              void handleUploadFiles(files);
            }
          }}
          placeholder={
            type === 'news'
              ? '업계 소식이나 링크에 대한 코멘트를 X처럼 짧고 명쾌하게 적어보세요... (이미지 붙여넣기 가능)'
              : '마크다운으로 기술 분석, 인사이트, 리뷰를 기록하세요... (코드블록/리스트/표 지원)'
          }
        />
      )}

      <div className="composer-url-row">
        <div style={{ position: 'relative', flex: 1 }}>
          <input
            type="url"
            className="glass-field"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text').trim();
              if (pasted.startsWith('http://') || pasted.startsWith('https://')) {
                setTimeout(() => void handleLoadPreview(pasted), 30);
              }
            }}
            placeholder={
              type === 'news'
                ? 'https:// 외부 기사·발표 URL 붙여넣기 (OG 자동 추출)'
                : '참고 링크 URL (선택 사항)'
            }
          />
        </div>
        <button
          type="button"
          className="glass-btn"
          disabled={!linkUrl.trim() || fetchingPreview}
          onClick={() => void handleLoadPreview()}
          style={{ flexShrink: 0 }}
        >
          <LinkIcon />
          <span>{fetchingPreview ? '추출 중...' : '미리보기'}</span>
        </button>
      </div>

      {linkUrl.trim() && (linkTitle || linkDomain) && (
        <div className="link-preview-card" style={{ cursor: 'default' }}>
          {linkImage && (
            <img src={linkImage} alt="" className="link-preview-thumb" style={{ maxHeight: 160 }} />
          )}
          <div className="link-preview-body">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span className="link-preview-domain">
                <ExternalLinkIcon />
                {linkDomain || linkUrl}
              </span>
              <button
                type="button"
                className="sidebar-reset-link"
                onClick={() => {
                  setLinkUrl('');
                  setLinkTitle('');
                  setLinkDescription('');
                  setLinkImage('');
                  setLinkDomain('');
                }}
              >
                제거
              </button>
            </div>
            <input
              type="text"
              className="glass-field"
              style={{ padding: '6px 10px', fontSize: 14, fontWeight: 700 }}
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="링크 카드 제목"
            />
          </div>
        </div>
      )}

      <div>
        <div className="composer-tag-box">
          {tags.map((tag) => (
            <span key={tag} className="composer-tag-chip">
              #{tag}
              <button
                type="button"
                className="composer-tag-remove"
                aria-label={`${tag} 태그 삭제`}
                onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
              >
                ×
              </button>
            </span>
          ))}
          <input
            type="text"
            className="composer-tag-input"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                addTag(tagInput);
              } else if (e.key === 'Backspace' && !tagInput && tags.length > 0) {
                setTags((prev) => prev.slice(0, -1));
              }
            }}
            placeholder="#태그 입력 후 Enter (오른쪽 태그와 실시간 연동)"
          />
          {tagInput.trim() && (
            <button
              type="button"
              className="sidebar-reset-link"
              onClick={() => addTag(tagInput)}
            >
              추가
            </button>
          )}
        </div>

        {suggestedTags.length > 0 && (
          <div className="tag-suggest-row" style={{ marginTop: 6 }}>
            {suggestedTags.map((t) => (
              <button
                key={t.id}
                type="button"
                className="tag-suggest-btn"
                onClick={() => addTag(t.name)}
              >
                + #{t.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {media.length > 0 && (
        <div className="composer-media-grid">
          {media.map((m) => (
            <div key={m.id} className="composer-media-thumb">
              <img
                src={buildMediaUrl(m.r2Key, m.mimeType, 'feed', mediaOrigin)}
                alt={m.alt || '첨부 이미지'}
              />
              <button
                type="button"
                className="composer-media-del"
                aria-label="이미지 제거"
                onClick={() => void handleRemoveMedia(m)}
              >
                <CloseIcon width={14} height={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="composer-footer">
        <div className="composer-tools">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files?.length) {
                void handleUploadFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            className="glass-btn"
            disabled={uploadingMedia || media.length >= 4}
            onClick={() => fileInputRef.current?.click()}
          >
            <ImageIcon />
            <span>{uploadingMedia ? 'R2 업로드 중...' : `이미지 (${media.length}/4)`}</span>
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {onCancel && (
            <button type="button" className="glass-btn" onClick={onCancel}>
              취소
            </button>
          )}
          <button
            type="submit"
            className="glass-btn-primary"
            disabled={submitting || uploadingMedia}
          >
            {submitting ? '게시 중...' : isEdit ? '수정 저장' : '피드 게시'}
          </button>
        </div>
      </div>
    </form>
  );
}
