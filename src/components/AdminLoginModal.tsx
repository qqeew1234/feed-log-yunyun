import { useEffect, useState } from 'react';
import { useModal } from '../hooks/useModal.ts';
import { loginAdmin } from '../services/api.ts';
import { CloseIcon, LockIcon } from './Icons.tsx';

interface AdminLoginModalProps {
  onSuccess: () => void;
  onClose: () => void;
}

export function AdminLoginModal({ onSuccess, onClose }: AdminLoginModalProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const panelRef = useModal<HTMLFormElement>(true);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await loginAdmin(password);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : '로그인에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="어드민 로그인"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        className="glass-panel-strong modal-panel modal-panel--narrow"
        onSubmit={handleSubmit}
        ref={panelRef}
        tabIndex={-1}
      >
        <div className="modal-header">
          <div className="modal-title-row">
            <LockIcon />
            <h2 className="modal-title">어드민 인증</h2>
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

        <p className="modal-text">
          글 작성·수정·삭제와 이미지 업로드는 어드민 인증 후 이용할 수 있습니다.
        </p>

        <label className="sr-only" htmlFor="admin-password">
          어드민 비밀번호
        </label>
        <input
          id="admin-password"
          type="password"
          className="glass-field"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="어드민 비밀번호 입력"
          autoComplete="current-password"
          autoFocus
        />

        {error && <div className="composer-field-error">{error}</div>}

        <div className="modal-actions">
          <button type="button" className="glass-btn" onClick={onClose}>
            취소
          </button>
          <button type="submit" className="glass-btn-primary" disabled={submitting || !password.trim()}>
            {submitting ? '확인 중...' : '로그인'}
          </button>
        </div>
      </form>
    </div>
  );
}
