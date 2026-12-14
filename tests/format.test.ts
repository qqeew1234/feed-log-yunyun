import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  estimateReadingMinutes,
  formatCompactCount,
  formatDotDate,
  formatFullDateTime,
  formatRelativeTime,
} from '../src/utils/format.ts';

const NOW = Date.parse('2026-11-25T12:00:00.000Z');

afterEach(() => {
  vi.restoreAllMocks();
});

describe('formatRelativeTime', () => {
  it('renders relative labels by age', () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    const ago = (ms: number) => new Date(NOW - ms).toISOString();
    expect(formatRelativeTime(ago(10_000))).toBe('방금 전');
    expect(formatRelativeTime(ago(5 * 60_000))).toBe('5분 전');
    expect(formatRelativeTime(ago(3 * 3_600_000))).toBe('3시간 전');
    expect(formatRelativeTime(ago(2 * 86_400_000))).toBe('2일 전');
    expect(formatRelativeTime(ago(30 * 86_400_000))).toBe('2026.10.26');
    expect(formatRelativeTime('not-a-date')).toBe('');
  });
});

describe('formatCompactCount', () => {
  it('compacts thousands and ten-thousands', () => {
    expect(formatCompactCount(0)).toBe('0');
    expect(formatCompactCount(999)).toBe('999');
    expect(formatCompactCount(1000)).toBe('1K');
    expect(formatCompactCount(1500)).toBe('1.5K');
    expect(formatCompactCount(10000)).toBe('1만');
    expect(formatCompactCount(12345)).toBe('1.2만');
  });
});

describe('formatDotDate / estimateReadingMinutes', () => {
  it('renders dot-separated dates and empty string for invalid input', () => {
    expect(formatDotDate('2026-12-14T09:00:00.000Z')).toMatch(/^2026\.12\.(13|14)$/);
    expect(formatDotDate('not-a-date')).toBe('');
  });

  it('estimates at least one minute and scales with body length', () => {
    expect(estimateReadingMinutes('짧은 메모')).toBe(1);
    expect(estimateReadingMinutes('가'.repeat(400))).toBe(1);
    expect(estimateReadingMinutes('가'.repeat(401))).toBe(2);
    expect(estimateReadingMinutes('가 '.repeat(500))).toBe(2);
  });
});

describe('formatFullDateTime', () => {
  it('falls back to raw input for invalid dates', () => {
    expect(formatFullDateTime('invalid')).toBe('invalid');
    expect(formatFullDateTime('2026-11-25T12:00:00.000Z')).toContain('2026');
  });
});
