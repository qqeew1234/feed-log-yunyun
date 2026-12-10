import { describe, expect, it } from 'vitest';
import { buildFtsMatchQuery, decodeCursor, encodeCursor } from '../worker/lib/posts.ts';

describe('cursor codec', () => {
  it('round-trips pinned/createdAt/id', () => {
    const row = { isPinned: 1, createdAt: '2026-11-25T00:00:00.000Z', id: 'abc123' };
    expect(decodeCursor(encodeCursor(row))).toEqual(row);
  });

  it('rejects malformed cursors', () => {
    expect(decodeCursor(undefined)).toBeNull();
    expect(decodeCursor('')).toBeNull();
    expect(decodeCursor('1|only-two')).toBeNull();
    expect(decodeCursor('2|2026-11-25T00:00:00.000Z|abc')).toBeNull();
    expect(decodeCursor('1||abc')).toBeNull();
    expect(decodeCursor('1|2026-11-25T00:00:00.000Z|')).toBeNull();
  });
});

describe('buildFtsMatchQuery', () => {
  it('builds quoted prefix AND query from tokens', () => {
    expect(buildFtsMatchQuery('cloudflare workers')).toBe('"cloudflare"* AND "workers"*');
  });

  it('strips FTS operators and quotes from user input', () => {
    expect(buildFtsMatchQuery('"title" OR body*')).toBe('"title"* AND "OR"* AND "body"*');
    expect(buildFtsMatchQuery('a(b)c^d')).toBe('"abcd"*');
  });

  it('returns null for empty or operator-only input and caps tokens at 6', () => {
    expect(buildFtsMatchQuery('   ')).toBeNull();
    expect(buildFtsMatchQuery('"*^()')).toBeNull();
    const many = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].join(' ');
    expect(buildFtsMatchQuery(many)?.split(' AND ')).toHaveLength(6);
  });
});
