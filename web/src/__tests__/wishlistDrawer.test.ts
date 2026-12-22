// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WishlistDrawer } from '../components/WishlistDrawer';
import { PRESET_WISHLIST_MARKET, createEmptySlotsRecord } from '../data/presets';
import { filterSuggestions, SLOT_BASE_SUGGESTIONS } from '../data/wishlistSuggestions';
import type { BuildWishlist } from '../types/poe2';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function setInputValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  if (!setter) throw new Error('Missing HTMLInputElement value setter');
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function makeCustomWishlist(id: string, name: string): BuildWishlist {
  return {
    id,
    name,
    archetype: 'Witch3',
    isPreset: false,
    slots: createEmptySlotsRecord(),
    chanceBases: [],
  };
}

function findButtonByText(container: HTMLElement, text: string): HTMLButtonElement {
  const btn = Array.from(container.querySelectorAll('button')).find(
    (b) => b.textContent?.trim() === text,
  );
  if (!btn) {
    throw new Error(`Button with exact text "${text}" not found`);
  }
  return btn;
}

describe('WishlistDrawer with Search & Autocomplete', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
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

  it('finds typo-tolerant base matches (e.g. "Witered" -> "Withered Wand") and adds chips on click', () => {
    const direct = filterSuggestions(SLOT_BASE_SUGGESTIONS.weapon1, 'Witered', []);
    expect(direct[0]?.value).toBe('Withered Wand');

    const custom = makeCustomWishlist('wl-1', 'ED Lich');
    const onSaveWishlist = vi.fn();

    act(() => {
      root.render(
        React.createElement(WishlistDrawer, {
          open: true,
          wishlist: custom,
          wishlists: [PRESET_WISHLIST_MARKET, custom],
          onClose: vi.fn(),
          onSelectWishlist: vi.fn(),
          onSaveWishlist,
          onDeleteWishlist: vi.fn(),
          onAddImportedWishlist: vi.fn(),
        }),
      );
    });

    const targetBases = container.querySelector('#wishlist-target-bases') as HTMLInputElement;
    act(() => {
      targetBases.focus();
      setInputValue(targetBases, 'Witered');
    });

    const option = Array.from(container.querySelectorAll('[role="option"]')).find((el) =>
      el.textContent?.includes('Withered Wand'),
    ) as HTMLButtonElement | undefined;
    expect(option).toBeDefined();

    act(() => {
      option!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });
    expect(targetBases.value).toBe('');
    const witheredChipBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.getAttribute('aria-label') === 'Entfernen: Withered Wand',
    );
    expect(witheredChipBtn).toBeDefined();
    expect(
      Boolean(targetBases.compareDocumentPosition(witheredChipBtn!) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);

    act(() => {
      findButtonByText(container, 'Wishlist speichern').click();
    });
    const saved = onSaveWishlist.mock.calls[0]![0] as BuildWishlist;
    expect(saved.slots.weapon1.targetBases).toEqual(['Withered Wand']);
  });

  it('surfaces "more Spell Damage" for "increased spell damage" alias and warns on manual outdated EA entry', () => {
    const custom = makeCustomWishlist('wl-1', 'ED Lich');
    const onSaveWishlist = vi.fn();

    act(() => {
      root.render(
        React.createElement(WishlistDrawer, {
          open: true,
          wishlist: custom,
          wishlists: [PRESET_WISHLIST_MARKET, custom],
          onClose: vi.fn(),
          onSelectWishlist: vi.fn(),
          onSaveWishlist,
          onDeleteWishlist: vi.fn(),
          onAddImportedWishlist: vi.fn(),
        }),
      );
    });

    const mustHave = container.querySelector('#wishlist-must-have') as HTMLInputElement;
    act(() => {
      mustHave.focus();
      setInputValue(mustHave, 'increased spell damage');
    });

    const moreSpellOption = Array.from(container.querySelectorAll('[role="option"]')).find((el) =>
      el.textContent?.includes('more Spell Damage'),
    ) as HTMLButtonElement | undefined;
    expect(moreSpellOption).toBeDefined();
    expect(moreSpellOption!.textContent).toContain('% more');

    // Manually commit "increased spell damage" via Enter -> must show PoE2 1.0 warning
    act(() => {
      mustHave.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(container.textContent).toContain('"% more Damage"');

    // Remove the outdated chip and pick the verified 1.0 option
    const removeOld = Array.from(container.querySelectorAll('button')).find(
      (b) => b.getAttribute('aria-label') === 'Entfernen: increased spell damage',
    ) as HTMLButtonElement;
    act(() => {
      removeOld.click();
    });
    expect(container.textContent).not.toContain('"% more Damage"');

    act(() => {
      mustHave.focus();
      setInputValue(mustHave, 'increased spell damage');
    });
    const pickMore = Array.from(container.querySelectorAll('[role="option"]')).find((el) =>
      el.textContent?.includes('more Spell Damage'),
    ) as HTMLButtonElement;
    act(() => {
      pickMore.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });
    act(() => {
      findButtonByText(container, 'Wishlist speichern').click();
    });
    const saved = onSaveWishlist.mock.calls[0]![0] as BuildWishlist;
    expect(saved.slots.weapon1.mustHaveMods).toEqual(['more Spell Damage']);
  });

  it('preserves trailing spaces, splits on comma into chips, and removes chips cleanly', () => {
    const custom = makeCustomWishlist('wl-1', 'ED Lich');
    const onSaveWishlist = vi.fn();

    act(() => {
      root.render(
        React.createElement(WishlistDrawer, {
          open: true,
          wishlist: custom,
          wishlists: [PRESET_WISHLIST_MARKET, custom],
          onClose: vi.fn(),
          onSelectWishlist: vi.fn(),
          onSaveWishlist,
          onDeleteWishlist: vi.fn(),
          onAddImportedWishlist: vi.fn(),
        }),
      );
    });

    const targetBases = container.querySelector('#wishlist-target-bases') as HTMLInputElement;

    act(() => {
      setInputValue(targetBases, 'Reaping ');
    });
    expect(targetBases.value).toBe('Reaping ');

    // Pasting/typing comma-separated pair commits first part as chip and keeps trailing item in search box
    act(() => {
      setInputValue(targetBases, 'Reaping Staff, Withered Wand');
    });
    expect(
      Array.from(container.querySelectorAll('button')).some(
        (b) => b.getAttribute('aria-label') === 'Entfernen: Reaping Staff',
      ),
    ).toBe(true);
    expect(targetBases.value).toBe('Withered Wand');

    act(() => {
      findButtonByText(container, 'Wishlist speichern').click();
    });
    const saved = onSaveWishlist.mock.calls[0]![0] as BuildWishlist;
    expect(saved.slots.weapon1.targetBases).toEqual(['Reaping Staff', 'Withered Wand']);
  });

  it('flushes pending slot queries when switching slots and restores chips cleanly', () => {
    const custom = makeCustomWishlist('wl-1', 'ED Lich');

    act(() => {
      root.render(
        React.createElement(WishlistDrawer, {
          open: true,
          wishlist: custom,
          wishlists: [PRESET_WISHLIST_MARKET, custom],
          onClose: vi.fn(),
          onSelectWishlist: vi.fn(),
          onSaveWishlist: vi.fn(),
          onDeleteWishlist: vi.fn(),
          onAddImportedWishlist: vi.fn(),
        }),
      );
    });

    const targetBases = container.querySelector('#wishlist-target-bases') as HTMLInputElement;
    act(() => {
      setInputValue(targetBases, 'Druidic Focus, Crystal Focus');
    });

    const offhandBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Offhand (Focus'),
    );
    const weapon1Btn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Weapon 1'),
    );
    expect(offhandBtn).toBeDefined();
    expect(weapon1Btn).toBeDefined();

    act(() => {
      offhandBtn!.click();
    });
    expect(
      Array.from(container.querySelectorAll('button')).some(
        (b) => b.getAttribute('aria-label') === 'Entfernen: Druidic Focus',
      ),
    ).toBe(false);

    act(() => {
      weapon1Btn!.click();
    });
    expect(
      Array.from(container.querySelectorAll('button')).some(
        (b) => b.getAttribute('aria-label') === 'Entfernen: Druidic Focus',
      ),
    ).toBe(true);
    expect(
      Array.from(container.querySelectorAll('button')).some(
        (b) => b.getAttribute('aria-label') === 'Entfernen: Crystal Focus',
      ),
    ).toBe(true);
  });

  it('supports renaming custom wishlists and 2-click deletion while protecting presets', () => {
    const dupName = 'EARLY ENDGAME - [1.0] ED Contagion Lich';
    const w1 = makeCustomWishlist('wl-old', dupName);
    const w2 = makeCustomWishlist('wl-new', dupName);
    const onSaveWishlist = vi.fn();
    const onDeleteWishlist = vi.fn();

    act(() => {
      root.render(
        React.createElement(WishlistDrawer, {
          open: true,
          wishlist: w2,
          wishlists: [PRESET_WISHLIST_MARKET, w1, w2],
          onClose: vi.fn(),
          onSelectWishlist: vi.fn(),
          onSaveWishlist,
          onDeleteWishlist,
          onAddImportedWishlist: vi.fn(),
        }),
      );
    });

    expect(
      Array.from(container.querySelectorAll('button')).some(
        (b) => b.getAttribute('aria-label') === `Wishlist ${PRESET_WISHLIST_MARKET.name} löschen`,
      ),
    ).toBe(false);

    const deleteButtons = Array.from(container.querySelectorAll('button')).filter(
      (b) => b.getAttribute('aria-label') === `Wishlist ${dupName} löschen`,
    ) as HTMLButtonElement[];
    expect(deleteButtons).toHaveLength(2);

    act(() => {
      deleteButtons[0]!.click();
    });
    expect(onDeleteWishlist).not.toHaveBeenCalled();

    act(() => {
      findButtonByText(container, 'Löschen?').click();
    });
    expect(onDeleteWishlist).toHaveBeenCalledWith('wl-old');

    const nameInput = container.querySelector('#wishlist-name') as HTMLInputElement;
    act(() => {
      setInputValue(nameInput, 'ED Lich v2');
      findButtonByText(container, 'Wishlist speichern').click();
    });
    expect(onSaveWishlist).toHaveBeenCalledTimes(1);
    expect((onSaveWishlist.mock.calls[0]![0] as BuildWishlist).name).toBe('ED Lich v2');
  });

  it('shows an error message when clipboard.writeText fails while copying the guide prompt', async () => {
    const writeTextMock = vi.fn().mockRejectedValue(new Error('Clipboard blocked'));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    const custom = makeCustomWishlist('wl-guide', 'ED Lich');
    act(() => {
      root.render(
        React.createElement(WishlistDrawer, {
          open: true,
          wishlist: custom,
          wishlists: [PRESET_WISHLIST_MARKET, custom],
          onClose: vi.fn(),
          onSelectWishlist: vi.fn(),
          onSaveWishlist: vi.fn(),
          onDeleteWishlist: vi.fn(),
          onAddImportedWishlist: vi.fn(),
        }),
      );
    });

    const guideToggle = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Guide-URL'),
    );
    expect(guideToggle).toBeDefined();
    act(() => {
      guideToggle!.click();
    });

    const copyGuideBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Prompt kopieren'),
    );
    expect(copyGuideBtn).toBeDefined();

    await act(async () => {
      copyGuideBtn!.click();
      await Promise.resolve();
    });

    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('Zwischenablage');
  });
});
