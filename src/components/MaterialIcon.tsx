interface MaterialIconProps {
  /** Material Symbols 리거처 이름 (예: arrow_back, bookmark) */
  name: string;
  size?: number;
  /** FILL 가변축을 1로 켠 채움 아이콘 (저장됨 상태 등) */
  filled?: boolean;
  className?: string;
}

/** Stitch 목업 규격 아이콘 — Material Symbols Outlined 글리프 */
export function MaterialIcon({ name, size = 18, filled = false, className }: MaterialIconProps) {
  return (
    <span
      className={`material-symbols-outlined${className ? ` ${className}` : ''}`}
      style={{
        fontSize: size,
        ...(filled ? { fontVariationSettings: "'FILL' 1" } : undefined),
      }}
      aria-hidden="true"
    >
      {name}
    </span>
  );
}
