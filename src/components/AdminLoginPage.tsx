import { useState } from 'react';
import { useEscape } from '../hooks/useEscape.ts';
import { loginAdmin } from '../services/api.ts';
import { FeedLogLogo } from './FeedLogLogo.tsx';
import { MaterialIcon } from './MaterialIcon.tsx';

interface AdminLoginPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onSuccess: () => void;
  onClose: () => void;
}

/**
 * Stitch Admin Login 전용 페이지 (/admin).
 * 미니멀 상단 바(돌아가기 · 테마) + 중앙 카드.
 * 백엔드 인증은 비밀번호 전용이라 이메일 입력은 제공하지 않는다.
 */
export function AdminLoginPage({ isDark, onToggleTheme, onSuccess, onClose }: AdminLoginPageProps) {
  // 목업 규격의 이메일 표시 필드 — 인증은 비밀번호 전용이라 제출값으로 보내지 않는다
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEscape(true, onClose);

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
    <div className="login-page">
      <header className="login-page-header">
        <div className="login-page-header-inner">
          <button type="button" className="back-link" onClick={onClose}>
            <MaterialIcon name="arrow_back" size={18} />
            <span className="back-label back-label--long">피드로 돌아가기</span>
            <span className="back-label back-label--short">피드</span>
          </button>
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={onToggleTheme}
            title={isDark ? '라이트 테마로 전환' : '다크 테마로 전환'}
            aria-label={isDark ? '라이트 테마로 전환' : '다크 테마로 전환'}
          >
            <MaterialIcon name={isDark ? 'light_mode' : 'dark_mode'} size={18} />
          </button>
        </div>
      </header>

      <main className="login-page-main">
        <section className="glass-panel login-card" aria-label="어드민 로그인">
          <header className="login-card-head">
            <div className="login-brand-row">
              <FeedLogLogo />
              <span className="brand-yunyun-chip">@yunyun</span>
            </div>
            <h1 className="login-title">어드민 로그인</h1>
            <p className="login-desc">Note와 News를 작성하고 아카이브를 관리합니다.</p>
          </header>

          <form className="login-form" onSubmit={handleSubmit}>
            <div>
              <label className="composer-field-label" htmlFor="admin-email">
                이메일
              </label>
              <input
                id="admin-email"
                type="email"
                required
                className="glass-field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@yunyun.page"
                autoComplete="username"
              />
            </div>

            <div>
              <label className="composer-field-label" htmlFor="admin-password">
                비밀번호
              </label>
              <div className="password-field-wrap">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  className="glass-field"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="비밀번호 입력"
                  autoComplete="current-password"
                  autoFocus
                />
                <button
                  type="button"
                  className="glass-btn icon-square-btn password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 표시'}
                  aria-pressed={showPassword}
                >
                  <MaterialIcon name={showPassword ? 'visibility_off' : 'visibility'} size={18} />
                </button>
              </div>
            </div>

            {error && (
              <div className="composer-field-error" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="glass-btn-primary login-submit"
              disabled={submitting || !password.trim()}
            >
              {submitting ? '확인 중...' : '로그인'}
            </button>
          </form>

          <footer className="login-card-footer">
            <span className="login-card-domain">yunyun.page · Admin</span>
            <button type="button" className="sidebar-reset-link" onClick={onClose}>
              공개 아카이브 보기
            </button>
          </footer>
        </section>
      </main>
    </div>
  );
}
