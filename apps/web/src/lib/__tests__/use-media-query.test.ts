import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useMediaQuery } from '../use-media-query.js';

function fakeMediaList(initial: boolean) {
  const listeners = new Set<() => void>();
  const list = {
    matches: initial,
    addEventListener: vi.fn((_: string, listener: () => void) => listeners.add(listener)),
    removeEventListener: vi.fn((_: string, listener: () => void) => listeners.delete(listener)),
  };
  const change = (matches: boolean) => {
    list.matches = matches;
    for (const listener of listeners) listener();
  };
  return { list, change, listeners };
}

const originalMatchMedia = window.matchMedia;

function useFakeMatchMedia(initial: boolean) {
  const fake = fakeMediaList(initial);
  window.matchMedia = vi.fn(() => fake.list as unknown as MediaQueryList);
  return fake;
}

afterEach(() => {
  window.matchMedia = originalMatchMedia;
});

describe('useMediaQuery', () => {
  it('reads whether the query matches on the first render', () => {
    useFakeMatchMedia(true);
    const { result } = renderHook(() => useMediaQuery('(max-height: 860px)'));
    expect(result.current).toBe(true);
  });

  it('follows the viewport when it starts or stops matching', () => {
    const fake = useFakeMatchMedia(false);
    const { result } = renderHook(() => useMediaQuery('(max-height: 860px)'));
    act(() => fake.change(true));
    expect(result.current).toBe(true);
    act(() => fake.change(false));
    expect(result.current).toBe(false);
  });

  it('stops listening once unmounted', () => {
    const fake = useFakeMatchMedia(false);
    const { unmount } = renderHook(() => useMediaQuery('(max-height: 860px)'));
    unmount();
    expect(fake.listeners.size).toBe(0);
  });
});
