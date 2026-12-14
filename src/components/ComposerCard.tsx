import { useEffect, useId, useRef, useState } from 'react';
import { buildMediaUrl } from '../../shared/media.ts';
import type { PostItem, PostMedia, PostType, TagSummary } from '../../shared/types.ts';
import {
  createPost,
  deleteUploadedMedia,
  fetchLinkPreview,
  updatePost,
  uploadMediaFile,
} from '../services/api.ts';
import {
  AlertIcon,
  CloseIcon,
  ExternalLinkIcon,
  FileTextIcon,
  ImageIcon,
  LinkIcon,
  NewspaperIcon,
  PinIcon,
} from './Icons.tsx';
import { MarkdownBody } from './MarkdownBody.tsx';

interface ComposerCardProps {
  existingTags: TagSummary[];
  mediaOrigin: string;
  initialPost?: PostItem | null;
  onSaved: (item: PostItem, isEdit: boolean) => void;
  onCancel?: () => void;
  onNotify: (msg: string) => void;
}

const SOFT_BODY_LIMIT = 5000;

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
  const [fieldError, setFieldError] = useState<string | null>(null);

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
  const [uploadProgress, setUploadProgress] = useState<{ name: string; percent: number } | null>(null);
  const [failedUploads, setFailedUploads] = useState<File[]>([]);
  const [isPinned, setIsPinned] = useState(initialPost?.isPinned ?? false);
  const [submitting, setSubmitting] = useState(false);
  const [dragging, setDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  // 편집 모달과 인라인 컴포저가 함께 떠 있어도 필드 id가 겹치지 않게 접두사를 둔다
  const uid = useId().replace(/:/g, '');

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

  // textarea 자동 높이 조절
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 460)}px`;
  }, [body, type, notePreview]);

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
    if (list.length === 0 || uploadingMedia) return;

    const remaining = 4 - media.length;
    if (remaining <= 0) {
      onNotify('이미지는 최대 4장까지 첨부할 수 있습니다.');
      return;
    }

    const queue = list.slice(0, remaining);
    if (list.length > remaining) {
      onNotify(`이미지는 최대 4장까지 첨부할 수 있어 ${remaining}장만 업로드합니다.`);
    }

    setFailedUploads([]);
    setUploadingMedia(true);

    const failed: File[] = [];
    for (const file of queue) {
      setUploadProgress({ name: file.name, percent: 0 });
      try {
        const { media: uploaded } = await uploadMediaFile(file, (percent) => {
          setUploadProgress({ name: file.name, percent });
        });
        setMedia((prev) => [...prev, uploaded]);
      } catch {
        failed.push(file);
      }
    }

    setUploadProgress(null);
    setUploadingMedia(false);
    if (failed.length > 0) {
      setFailedUploads(failed);
      onNotify(`${failed.length}개 이미지 업로드에 실패했습니다. 재시도해 주세요.`);
    }
  };

  const retryFailedUploads = () => {
    if (failedUploads.length === 0) return;
    const retryList = failedUploads;
    setFailedUploads([]);
    void handleUploadFiles(retryList);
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
      setFieldError('본문 또는 링크 URL을 입력해 주세요.');
      onNotify('본문 또는 링크 URL을 입력해 주세요.');
      return;
    }
    setFieldError(null);

    setSubmitting(true);
    try {
      const payload = {
        type,
        title: title.trim() || null,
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
        setFieldError(null);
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

  const isOverLimit = body.length > SOFT_BODY_LIMIT;

  return (
    <form
      id={isEdit ? undefined : 'composer'}
      className={isEdit ? 'composer-edit-form' : 'glass-panel composer-card'}
      onSubmit={handleSubmit}
      onDragEnter={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files?.length) {
          void handleUploadFiles(e.dataTransfer.files);
        }
      }}
    >
      {dragging && (
        <div className="composer-drop-overlay">
          <ImageIcon width={20} height={20} />
          <span>여기에 놓아 이미지 업로드</span>
        </div>
      )}

      <div className="composer-top-row">
        <div className="composer-type-switch" role="group" aria-label="포스트 유형">
          <button
            type="button"
            className={`composer-type-btn ${type === 'news' ? 'is-active' : ''}`}
            onClick={() => {
              setType('news');
              setNotePreview(false);
            }}
            aria-pressed={type === 'news'}
            aria-label="News (링크+코멘트)"
          >
            <NewspaperIcon width={15} height={15} />
            <span>News</span>
          </button>
          <button
            type="button"
            className={`composer-type-btn ${type === 'note' ? 'is-active' : ''}`}
            onClick={() => setType('note')}
            aria-pressed={type === 'note'}
            aria-label="Note (심층 정리)"
          >
            <FileTextIcon width={15} height={15} />
            <span>Note</span>
          </button>
        </div>

        <div className="composer-mini-actions">
          {type === 'note' && (
            <button
              type="button"
              className="glass-btn composer-mini-btn"
              onClick={() => setNotePreview((prev) => !prev)}
            >
              {notePreview ? '편집으로' : '마크다운 미리보기'}
            </button>
          )}
          <button
            type="button"
            className={`glass-btn composer-mini-btn ${isPinned ? 'is-active' : ''}`}
            onClick={() => setIsPinned((prev) => !prev)}
            aria-pressed={isPinned}
          >
            <PinIcon />
            <span>{isPinned ? '고정됨' : '상단 고정'}</span>
          </button>
        </div>
      </div>

      {type === 'note' && (
        <>
          <label className="composer-field-label" htmlFor={`${uid}-title`}>
            제목
          </label>
          <input
            id={`${uid}-title`}
            type="text"
            className="composer-title-field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="피드 제목을 입력하세요..."
            maxLength={200}
            aria-label="노트 제목"
          />
        </>
      )}

      <div>
        <label className="composer-field-label" htmlFor={`${uid}-body`}>
          본문 또는 한 줄 요약
        </label>
      {notePreview && type === 'note' ? (
        body.trim() ? (
          <MarkdownBody className="glass-field markdown-prose composer-preview-field">{body}</MarkdownBody>
        ) : (
          <div className="glass-field markdown-prose composer-preview-field">미리볼 내용이 없습니다.</div>
        )
      ) : (
        <>
          <textarea
            id={`${uid}-body`}
            ref={bodyRef}
            className={`glass-field glass-textarea ${type === 'note' ? 'composer-textarea--note' : 'composer-textarea--news'}`}
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              if (fieldError) setFieldError(null);
            }}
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
            aria-label="본문"
            aria-invalid={Boolean(fieldError)}
            aria-describedby={fieldError ? 'composer-body-error' : undefined}
          />
          <div className={`composer-count-row ${isOverLimit ? 'is-over' : ''}`}>
            <span>
              {body.length.toLocaleString('ko-KR')}자
              {isOverLimit && ` · ${SOFT_BODY_LIMIT.toLocaleString('ko-KR')}자 권장`}
            </span>
          </div>
        </>
      )}
      </div>

      <div>
        <label className="composer-field-label" htmlFor={`${uid}-link`}>
          원문 URL
        </label>
      <div className="composer-url-row">
        <div className="composer-url-input">
          <input
            id={`${uid}-link`}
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
            aria-label="참고 링크 URL"
          />
        </div>
        <button
          type="button"
          className="glass-btn composer-preview-btn"
          disabled={!linkUrl.trim() || fetchingPreview}
          onClick={() => void handleLoadPreview()}
        >
          <LinkIcon />
          <span>{fetchingPreview ? '추출 중...' : '미리보기'}</span>
        </button>
      </div>
      </div>

      {linkUrl.trim() && (linkTitle || linkDomain) && (
        <div className="link-preview-card link-preview-card--compact is-static">
          {linkImage && (
            <img src={linkImage} alt="" width={1200} height={675} className="link-preview-thumb" />
          )}
          <div className="link-preview-body">
            <div className="link-preview-head-row">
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
              className="glass-field link-title-input"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="링크 카드 제목"
              aria-label="링크 카드 제목"
            />
          </div>
        </div>
      )}

      <div>
        <label className="composer-field-label" htmlFor={`${uid}-tag`}>
          태그 (#으로 구분)
        </label>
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
            id={`${uid}-tag`}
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
            aria-label="태그 입력"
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
          <div className="tag-suggest-row">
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

      {fieldError && (
        <div className="composer-field-error" id="composer-body-error" role="alert">
          {fieldError}
        </div>
      )}

      {media.length > 0 && (
        <div className="composer-media-grid">
          {media.map((m) => (
            <div key={m.id} className="composer-media-thumb">
              <img
                src={buildMediaUrl(m.r2Key, m.mimeType, 'feed', mediaOrigin)}
                alt={m.alt || '첨부 이미지'}
                width={960}
                height={600}
                loading="lazy"
                decoding="async"
              />
              <button
                type="button"
                className="composer-media-del"
                aria-label="이미지 제거"
                onClick={() => void handleRemoveMedia(m)}
              >
                <CloseIcon width={14} height={14} />
              </button>
              <input
                type="text"
                className="composer-media-alt"
                value={m.alt || ''}
                maxLength={180}
                placeholder="대체 텍스트 (선택)"
                aria-label="이미지 대체 텍스트"
                onChange={(e) =>
                  setMedia((prev) =>
                    prev.map((item) => (item.id === m.id ? { ...item, alt: e.target.value } : item))
                  )
                }
              />
            </div>
          ))}
        </div>
      )}

      {uploadProgress && (
        <div className="composer-upload-status" role="status" aria-live="polite">
          <div className="composer-upload-meta">
            <span className="composer-upload-name">{uploadProgress.name}</span>
            <span>{uploadProgress.percent}%</span>
          </div>
          <div className="composer-upload-track">
            <span
              className="composer-upload-fill"
              style={{ width: `${uploadProgress.percent}%` }}
            />
          </div>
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
          {failedUploads.length > 0 && (
            <button
              type="button"
              className="glass-btn composer-retry-btn"
              disabled={uploadingMedia}
              onClick={retryFailedUploads}
            >
              <AlertIcon width={15} height={15} />
              <span>재시도 ({failedUploads.length})</span>
            </button>
          )}
        </div>

        <div className="composer-submit-row">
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
