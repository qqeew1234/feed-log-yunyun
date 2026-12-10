import { Component, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/** 렌더링 오류 시 백지 화면 대신 복구 안내를 표시한다. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error(error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="glass-panel state-card" role="alert" style={{ margin: '15vh auto', maxWidth: 420 }}>
          <div className="state-title">화면을 표시하지 못했습니다</div>
          <div className="state-desc">일시적인 오류가 발생했습니다. 다시 시도해 주세요.</div>
          <button type="button" className="glass-btn-primary" onClick={() => window.location.reload()}>
            새로고침
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}
