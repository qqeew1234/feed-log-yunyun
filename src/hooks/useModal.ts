import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * 모달 접근성 훅
 * - body 스크롤 락 (스크롤바 폭 보정)
 * - Tab/Shift+Tab 포커스 트랩
 * - 열릴 때 첫 포커스, 닫힐 때 이전 포커스 복원
 *   (포인터로 닫은 경우엔 포커스 링을 숨겨 피드에 선이 남지 않게 한다)
 */
export function useModal<T extends HTMLElement = HTMLDivElement>(active = true) {
  const ref = useRef<T>(null);

  useEffect(() => {
    if (!active) return;
    const node = ref.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    // 마지막 입력이 포인터였는지 기억 — 닫힐 때 포커스 링 노출 여부 결정
    let lastInputWasPointer = false;
    const markPointer = () => {
      lastInputWasPointer = true;
    };
    const markKeyboard = () => {
      lastInputWasPointer = false;
    };
    document.addEventListener('pointerdown', markPointer, true);
    document.addEventListener('keydown', markKeyboard, true);

    // 프로그램적 포커스는 :focus-visible로 간주되어 링이 남을 수 있다.
    // 포인터 조작 중에는 잠시 링을 끄고, 다음 blur/키 입력 시 자동 해제한다.
    const quietCleanups = new Set<() => void>();
    const focusQuietly = (el: HTMLElement) => {
      const clearRing = () => {
        el.removeAttribute('data-focus-ring');
        el.removeEventListener('blur', clearRing);
        document.removeEventListener('keydown', clearRing, true);
        quietCleanups.delete(clearRing);
      };
      el.setAttribute('data-focus-ring', 'off');
      el.addEventListener('blur', clearRing, { once: true });
      document.addEventListener('keydown', clearRing, true);
      quietCleanups.add(clearRing);
      el.focus({ preventScroll: true });
    };

    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const getFocusable = (): HTMLElement[] => {
      if (!node) return [];
      return Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement
      );
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = getFocusable();
      if (items.length === 0) {
        event.preventDefault();
        node?.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    const focusTimer = window.setTimeout(() => {
      // autoFocus 등으로 이미 모달 내부에 포커스가 있으면 유지한다.
      if (node && document.activeElement && node.contains(document.activeElement)) {
        if (document.activeElement !== node) return;
      }
      const items = getFocusable();
      if (items.length > 0) {
        if (lastInputWasPointer) focusQuietly(items[0]);
        else items[0].focus();
      } else if (node) {
        if (lastInputWasPointer) focusQuietly(node);
        else node.focus();
      }
    }, 30);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', markPointer, true);
      document.removeEventListener('keydown', markKeyboard, true);
      quietCleanups.forEach((fn) => fn());
      quietCleanups.clear();
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        if (lastInputWasPointer) {
          focusQuietly(previouslyFocused);
        } else {
          previouslyFocused.focus();
        }
      }
    };
  }, [active]);

  return ref;
}
