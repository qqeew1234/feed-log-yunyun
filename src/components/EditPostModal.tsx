import type { PostItem, TagSummary } from '../../shared/types.ts';
import { useEscape } from '../hooks/useEscape.ts';
import { useModal } from '../hooks/useModal.ts';
import { ComposerCard } from './ComposerCard.tsx';
import { CloseIcon } from './Icons.tsx';

interface EditPostModalProps {
  post: PostItem;
  existingTags: TagSummary[];
  mediaOrigin: string;
  onClose: () => void;
  onNotify: (msg: string) => void;
  onSaved: (updated: PostItem) => void;
}

export function EditPostModal({
  post,
  existingTags,
  mediaOrigin,
  onClose,
  onNotify,
  onSaved,
}: EditPostModalProps) {
  const panelRef = useModal<HTMLDivElement>(true);
  useEscape(true, onClose);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="포스트 수정"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-panel-strong modal-panel" ref={panelRef} tabIndex={-1}>
        <div className="modal-header">
          <h2 className="modal-title">포스트 수정</h2>
          <button type="button" className="glass-btn icon-square-btn" onClick={onClose} aria-label="닫기">
            <CloseIcon />
          </button>
        </div>
        <ComposerCard
          existingTags={existingTags}
          mediaOrigin={mediaOrigin}
          initialPost={post}
          onNotify={onNotify}
          onCancel={onClose}
          onSaved={(updated) => onSaved(updated)}
        />
      </div>
    </div>
  );
}
