import { useEscape } from '../hooks/useEscape.ts';
import { useModal } from '../hooks/useModal.ts';
import { CloseIcon } from './Icons.tsx';

interface DeleteConfirmModalProps {
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmModal({ deleting, onClose, onConfirm }: DeleteConfirmModalProps) {
  const panelRef = useModal<HTMLDivElement>(true);
  useEscape(true, onClose);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="포스트 삭제 확인"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
    >
      <div className="glass-panel-strong modal-panel modal-panel--narrow" ref={panelRef} tabIndex={-1}>
        <div className="modal-header">
          <h2 className="modal-title">포스트 삭제</h2>
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={onClose}
            aria-label="닫기"
            disabled={deleting}
          >
            <CloseIcon />
          </button>
        </div>
        <p className="modal-text">이 포스트와 첨부 이미지를 영구 삭제할까요? 삭제하면 되돌릴 수 없습니다.</p>
        <div className="modal-actions">
          <button type="button" className="glass-btn" onClick={onClose} disabled={deleting}>
            취소
          </button>
          <button type="button" className="glass-btn btn-danger" onClick={onConfirm} disabled={deleting}>
            {deleting ? '삭제 중...' : '삭제'}
          </button>
        </div>
      </div>
    </div>
  );
}
