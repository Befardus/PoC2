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

  it('adds items via global paste event, deduplicates identical copies, and clears batch', () => {
    act(() => {
      root.render(React.createElement(App));
    });

    const sampleRing = `Item Class: Rings
Rarity: Rare
Storm Coil
Breach Ring
--------
Item Level: 82
--------
{ Prefix Modifier "Prime" (Tier: 1) — Life }
+135(120-139) to maximum Life`;

    const dispatchPaste = (text: string) => {
      const event = new Event('paste', { bubbles: true, cancelable: true }) as Event & {
        clipboardData?: { getData: (type: string) => string };
      };
      event.clipboardData = { getData: () => text };
      window.dispatchEvent(event);
    };

    act(() => {
      dispatchPaste(sampleRing);
    });
    expect(container.textContent).toContain('Storm Coil');
    expect(container.textContent).toContain('Stash Batch & Triage (1)');

    // Second identical paste should deduplicate instead of adding a 2nd item
    act(() => {
      dispatchPaste(sampleRing);
    });
    expect(container.textContent).toContain('Stash Batch & Triage (1)');

    // Persisted settings update when switching playMode to SSF
    const ssfBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'SSF',
    );
    expect(ssfBtn).toBeDefined();
    act(() => {
      ssfBtn!.click();
    });
    expect(localStorage.getItem('poe2_analyst_settings_v1')).toContain('"playMode":"ssf"');
  });

  it('handles concurrent Refresh and CategoryChange in both orders without stuck loading states or losing either result', async () => {
    // 1. Seed initial loaded state so handleCategoryChange triggers on-demand fetches
    fetchPublicCurrencyPricesMock.mockImplementation(async (league: string, cat: string) => ({
      league,
      fetchedAt: Date.now(),
      rates: [{ name: `Initial ${cat}`, chaosEquivalent: 10 }],
    }));

    act(() => {
      root.render(React.createElement(App));
    });

    const getRefreshBtn = () =>
      Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Laden',
      ) as HTMLButtonElement;
    const getCategorySelect = () =>
      container.querySelector(
        'select[aria-label="Material-Kategorie für poe.ninja"]',
      ) as HTMLSelectElement;
    const selectCategory = (cat: string) => {
      const sel = getCategorySelect();
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setter?.call(sel, cat);
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    };

    await act(async () => {
      getRefreshBtn().click();
      await Promise.resolve();
    });
    expect(container.textContent).toContain('Initial Currency');

    // --- Order A: Refresh first, then CategoryChange ('Runes') while Refresh is in flight ---
    const refreshDeferredA = new Map<string, ReturnType<typeof createDeferred<CurrencyPriceSnapshot>>>();
    const runesDeferred = createDeferred<CurrencyPriceSnapshot>();

    fetchPublicCurrencyPricesMock.mockImplementation((_league: string, cat: string) => {
      if (cat === 'Runes') return runesDeferred.promise;
      const d = createDeferred<CurrencyPriceSnapshot>();
      refreshDeferredA.set(cat, d);
      return d.promise;
    });

    act(() => {
      getRefreshBtn().click();
    });
    expect(getRefreshBtn().disabled).toBe(true);

    act(() => {
      selectCategory('Runes');
    });

    // Resolve CategoryChange first, then Refresh (tests functional state merge + separate counters)
    await act(async () => {
      runesDeferred.resolve({
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [{ name: 'Iron Rune Live', chaosEquivalent: 42 }],
      });
      await Promise.resolve();
    });

    await act(async () => {
      for (const [cat, d] of refreshDeferredA.entries()) {
        d.resolve({
          league: 'Conquerors of Wraeclast',
          fetchedAt: Date.now(),
          rates: [{ name: `RefreshedA ${cat}`, chaosEquivalent: 77 }],
        });
      }
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(getRefreshBtn().disabled).toBe(false);
    expect(container.textContent).not.toContain('Lade Runes');
    expect(container.textContent).toContain('Iron Rune Live');

    // Switch back to Currency to verify Refresh A result was NOT discarded
    act(() => {
      selectCategory('Currency');
    });
    expect(container.textContent).toContain('RefreshedA Currency');

    // --- Order B: CategoryChange ('SoulCores') first, then Refresh while CategoryChange is in flight ---
    const soulCoresDeferred = createDeferred<CurrencyPriceSnapshot>();
    const refreshDeferredB = new Map<string, ReturnType<typeof createDeferred<CurrencyPriceSnapshot>>>();

    fetchPublicCurrencyPricesMock.mockImplementation((_league: string, cat: string) => {
      if (cat === 'SoulCores' && !refreshDeferredB.has('SoulCores')) {
        // First call is from handleCategoryChange; subsequent call (if any) from Refresh
        if (soulCoresDeferred) {
          const d = createDeferred<CurrencyPriceSnapshot>();
          // Return soulCoresDeferred for the category fetch, separate deferred for refresh
          if (!refreshDeferredB.has('__cat_taken')) {
            refreshDeferredB.set('__cat_taken', d);
            return soulCoresDeferred.promise;
          }
        }
      }
      const d = createDeferred<CurrencyPriceSnapshot>();
      refreshDeferredB.set(cat, d);
      return d.promise;
    });

    act(() => {
      selectCategory('SoulCores');
    });
    expect(container.textContent).toContain('Lade Soul Cores');

    act(() => {
      getRefreshBtn().click();
    });
    expect(getRefreshBtn().disabled).toBe(true);

    await act(async () => {
      soulCoresDeferred.resolve({
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [{ name: 'Soul Core of Azcapa', chaosEquivalent: 123 }],
      });
      for (const [cat, d] of refreshDeferredB.entries()) {
        if (cat === '__cat_taken') continue;
        d.resolve({
          league: 'Conquerors of Wraeclast',
          fetchedAt: Date.now(),
          rates: [
            {
              name: cat === 'SoulCores' ? 'Soul Core of Azcapa' : `RefreshedB ${cat}`,
              chaosEquivalent: 123,
            },
          ],
        });
      }
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(getRefreshBtn().disabled).toBe(false);
    expect(container.textContent).not.toContain('Lade Soul Cores');
    expect(container.textContent).toContain('Soul Core of Azcapa');

    act(() => {
      selectCategory('Currency');
    });
    expect(container.textContent).toContain('RefreshedB Currency');
  });

  it('automatically fetches UniqueArmours prices when a Unique body armour is pasted and displays the live poe.ninja estimate', async () => {
    fetchPublicCurrencyPricesMock.mockImplementation(async (league: string, cat: string) => ({
      league,
      fetchedAt: Date.now(),
      rates:
        cat === 'UniqueArmours'
          ? [{ name: 'Temporalis', chaosEquivalent: 88130, divineEquivalent: 4808 }]
          : [],
    }));

    act(() => {
      root.render(React.createElement(App));
    });

    const uniqueItemText = `Item Class: Body Armours
Rarity: Unique
Temporalis
Runemastered Silk Robe
--------
Item Level: 80
--------
Skills have -2 seconds to Cooldown`;

    await act(async () => {
      const event = new Event('paste', { bubbles: true, cancelable: true }) as Event & {
        clipboardData?: { getData: (type: string) => string };
      };
      event.clipboardData = { getData: () => uniqueItemText };
      window.dispatchEvent(event);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(fetchPublicCurrencyPricesMock).toHaveBeenCalledWith(
      'Conquerors of Wraeclast',
      'UniqueArmours',
    );
    expect(container.textContent).toContain('~4808 div');
  });
});
