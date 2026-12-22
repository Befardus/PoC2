// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CurrencyPriceSnapshot } from '../types/poe2';

const fetchPublicCurrencyPricesMock = vi.fn();

vi.mock('../services/publicPricesClient', () => ({
  fetchPublicCurrencyPrices: (...args: unknown[]) => fetchPublicCurrencyPricesMock(...args),
}));

import App from '../App';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function createDeferred<T>() {
  let resolve!: (val: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('App price loading & clipboard error handling', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    fetchPublicCurrencyPricesMock.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('discards stale price responses when the user switches leagues while prices are still loading', async () => {
    const staleDeferred = createDeferred<CurrencyPriceSnapshot>();
    fetchPublicCurrencyPricesMock.mockReturnValue(staleDeferred.promise);

    act(() => {
      root.render(React.createElement(App));
    });

    const refreshBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Laden',
    );
    expect(refreshBtn).toBeDefined();

    // Start loading prices for default league ("Conquerors of Wraeclast")
    act(() => {
      refreshBtn!.click();
    });
    expect(fetchPublicCurrencyPricesMock).toHaveBeenCalled();

    // Switch league to "Standard" BEFORE the old request resolves
    const leagueSelect = container.querySelector(
      'select[aria-label="PoE2 League für poe.ninja"]',
    ) as HTMLSelectElement | null;
    expect(leagueSelect).not.toBeNull();

    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setter?.call(leagueSelect, 'Standard');
      leagueSelect!.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(leagueSelect!.value).toBe('Standard');

    // Now resolve the stale response from the old league
    await act(async () => {
      staleDeferred.resolve({
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [{ name: 'Stale Old League Orb', chaosEquivalent: 999 }],
      });
      await Promise.resolve();
    });

    // Stale rate must NOT overwrite the new league's empty state
    expect(container.textContent).not.toContain('Stale Old League Orb');
  });

  it('catches clipboard.writeText failures and notifies the user via toast instead of throwing', async () => {
    const writeTextMock = vi.fn().mockRejectedValue(new Error('Clipboard permission denied'));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    act(() => {
      root.render(React.createElement(App));
    });

    // Load sample items so prompt copy buttons become available
    const samplesBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Samples laden'),
    );
    expect(samplesBtn).toBeDefined();
    act(() => {
      samplesBtn!.click();
    });

    const copyBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Prompt für KI kopieren'),
    );
    expect(copyBtn).toBeDefined();

    await act(async () => {
      copyBtn!.click();
      await Promise.resolve();
    });

    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('Zwischenablage');
  });
});
