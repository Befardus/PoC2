export const CRAFT_OF_EXILE_POE2_BASE_URL = 'https://beta.craftofexile.com/?game=poe2';

const MAX_CRAFT_OF_EXILE_URL_LENGTH = 3500;

/**
 * Normalizes PoE2 item text for Craft of Exile import and removes Trade2 `Note:` price blocks
 * (e.g. `Note: ~b/o 28 divine`) so the emulator parser sees clean item data.
 */
export function prepareCraftOfExileItemText(rawText: string): string {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return '';

  const blocks = normalized
    .split(/\n-{4,}\n/)
    .map((block) => block.trim())
    .filter((block) => {
      const nonEmptyLines = block
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      if (nonEmptyLines.length === 0) return false;
      return !nonEmptyLines.every((line) => line.startsWith('Note:'));
    });

  return blocks.join('\n--------\n');
}

export function buildCraftOfExileUrl(rawText: string): {
  url: string;
  importText: string;
  truncated: boolean;
} {
  const importText = prepareCraftOfExileItemText(rawText);
  if (!importText) {
    return {
      url: CRAFT_OF_EXILE_POE2_BASE_URL,
      importText: '',
      truncated: false,
    };
  }

  const candidate = `${CRAFT_OF_EXILE_POE2_BASE_URL}&eimport=${encodeURIComponent(importText)}`;
  if (candidate.length > MAX_CRAFT_OF_EXILE_URL_LENGTH) {
    return {
      url: CRAFT_OF_EXILE_POE2_BASE_URL,
      importText,
      truncated: true,
    };
  }

  return {
    url: candidate,
    importText,
    truncated: false,
  };
}
