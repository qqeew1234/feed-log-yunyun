import { useEffect } from 'react';
import { buildMediaUrl } from '../../shared/media.ts';
import type { PostMedia } from '../../shared/types.ts';
import { CloseIcon } from './Icons.tsx';

interface ImageLightboxProps {
  mediaList: PostMedia[];
  index: number;
  mediaOrigin: string;
  onChangeIndex: (next: number) => void;
  onClose: () => void;
}

export function ImageLightbox({
  mediaList,
  index,
  mediaOrigin,
  onChangeIndex,
  onClose,
}: ImageLightboxProps) {
  const current = mediaList[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && index < mediaList.length - 1) onChangeIndex(index + 1);
      if (e.key === 'ArrowLeft' && index > 0) onChangeIndex(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, mediaList.length, onChangeIndex, onClose]);

  if (!current) return null;

  return (
    <div
      className="lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="이미지 크게 보기"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button type="button" className="lightbox-close" onClick={onClose} aria-label="닫기">
        <CloseIcon />
      </button>
      <img
        src={buildMediaUrl(current.r2Key, current.mimeType, 'full', mediaOrigin)}
        alt={current.alt || ''}
        className="lightbox-img"
      />
    </div>
  );
}
