import { describe, it, expect, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { STORAGE_KEYS } from '@/lib/storage-keys.js';
import { useDelivery } from '../use-delivery.js';

beforeEach(() => localStorage.clear());

describe('useDelivery', () => {
  it('saves the lot as one .zip unless told otherwise', () => {
    const { result } = renderHook(() => useDelivery());
    expect(result.current[0]).toBe('zip');
  });

  it('remembers the choice for the next visit', () => {
    const first = renderHook(() => useDelivery());
    act(() => first.result.current[1]('files'));
    expect(localStorage.getItem(STORAGE_KEYS.delivery)).toBe('files');

    const next = renderHook(() => useDelivery());
    expect(next.result.current[0]).toBe('files');
  });
});
