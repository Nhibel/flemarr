import { useState } from 'react';
import type { Delivery } from '@shared/download.js';
import { STORAGE_KEYS } from '@/lib/storage-keys.js';

function load(): Delivery {
  try {
    return localStorage.getItem(STORAGE_KEYS.delivery) === 'files' ? 'files' : 'zip';
  } catch {
    return 'zip';
  }
}

/**
 * How a browser download is saved: the whole lot as one .zip at its end
 * (the default — one save prompt instead of one per file), or each file as
 * soon as it is ready. Remembered in localStorage, like the other display
 * preferences (ARCHITECTURE.md).
 */
export function useDelivery(): [Delivery, (delivery: Delivery) => void] {
  const [delivery, setDelivery] = useState<Delivery>(load);

  function update(next: Delivery) {
    setDelivery(next);
    try {
      localStorage.setItem(STORAGE_KEYS.delivery, next);
    } catch {
      // storage unavailable — the choice just won't survive a reload
    }
  }

  return [delivery, update];
}
