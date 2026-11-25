import { useState } from 'react';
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
      <form className="glass-panel-strong modal-panel modal-panel--narrow" onSubmit={handleSubmit}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <LockIcon />
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: 'var(--color-text-strong)' }}>
              어드민 인증
            </h2>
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

        <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-subtle)' }}>
          글 작성·수정·삭제와 이미지 업로드는 어드민 인증 후 이용할 수 있습니다.
        </p>

        <input
          type="password"
          className="glass-field"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="어드민 비밀번호 입력"
          autoFocus
        />

        {error && (
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-danger)' }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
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
