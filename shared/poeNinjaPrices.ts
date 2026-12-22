export interface PoeNinjaRate {
  name: string;
  chaosEquivalent: number;
  divineEquivalent?: number;
}

export interface CachedPriceResult {
  league: string;
  fetchedAt: number;
  rates: PoeNinjaRate[];
}

export const POE_NINJA_EXCHANGE_OVERVIEW_URL =
  'https://poe.ninja/poe2/api/economy/exchange/current/overview';

export const ALLOWED_POE_NINJA_TYPES = new Set<string>([
  'Currency',
  'Ritual',
  'Abyss',
  'Forgemarks',
  'Verisium',
  'Expedition',
  'Essences',
  'Breach',
  'Delirium',
  'Runes',
  'SoulCores',
  'Idols',
  'Fragments',
]);

export const MAX_UPSTREAM_BYTES = 2 * 1024 * 1024;

const PRIORITY_CURRENCY_ORDER = [
  'Divine Orb',
  'Chaos Orb',
  'Exalted Orb',
  'Orb of Annulment',
  'Orb of Chance',
  'Orb of Alchemy',
  'Regal Orb',
  'Vaal Orb',
  'Greater Exalted Orb',
  'Perfect Exalted Orb',
  'Greater Chaos Orb',
  'Perfect Chaos Orb',
  'Greater Regal Orb',
  'Perfect Regal Orb',
  'Fracturing Orb',
  "Hinekora's Lock",
  'Vaal Catalysing Infuser',
  "Architect's Orb",
];

const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const CONTROL_CHARS_RE = /[\x00-\x1F\x7F]/g;
const BIDI_AND_ZW_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

export function mapLeagueForPoeNinja(league: string): string {
  if (league.trim().toLowerCase() === 'hardcore conquerors of wraeclast') {
    return 'HC Conquerors of Wraeclast';
  }
  return league;
}

export function sanitizeCurrencyName(raw: string): string {
  return raw
    .replace(CONTROL_CHARS_RE, ' ')
    .replace(BIDI_AND_ZW_RE, '')
    .replace(/[`<>"]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

export function roundSmartChaos(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (Math.abs(value) < 0.1) {
    return Math.round(value * 1000) / 1000;
  }
  return Math.round(value * 100) / 100;
}

export async function readResponseTextWithByteLimit(
  response: Response,
  maxBytes = MAX_UPSTREAM_BYTES,
): Promise<string> {
  const contentLength = response.headers.get('content-length');
  if (contentLength !== null) {
    const parsedLen = Number(contentLength);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      throw new Error('Upstream response exceeded size limit.');
    }
  }

  if (!response.body) {
    const text = await response.text();
    const encodedLen = new TextEncoder().encode(text).byteLength;
    if (encodedLen > maxBytes) {
      throw new Error('Upstream response exceeded size limit.');
    }
    return text;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  const parts: string[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel('Upstream response exceeded size limit.');
          throw new Error('Upstream response exceeded size limit.');
        }
        parts.push(decoder.decode(value, { stream: true }));
      }
    }
    parts.push(decoder.decode());
  } finally {
    reader.releaseLock();
  }

  return parts.join('');
}

export function parsePoeNinjaOverviewJson(
  rawText: string,
  league: string,
  rawType = 'Currency',
): CachedPriceResult {
  const json = JSON.parse(rawText, (key, value: unknown) => {
    if (FORBIDDEN_JSON_KEYS.has(key)) return undefined;
    return value;
  }) as {
    core?: {
      primary?: string;
      items?: Array<{ id?: string; name?: string }>;
      rates?: Record<string, number>;
    };
    lines?: Array<{
      id?: string;
      currencyTypeName?: string;
      name?: string;
      chaosEquivalent?: number;
      primaryValue?: number;
    }>;
    items?: Array<{ id?: string; name?: string }>;
  };

  const itemNameById = new Map<string, string>();
  if (Array.isArray(json.items)) {
    for (const it of json.items) {
      if (it?.id && it?.name) itemNameById.set(it.id, it.name);
    }
  }
  if (Array.isArray(json.core?.items)) {
    for (const it of json.core.items) {
      if (it?.id && it?.name) itemNameById.set(it.id, it.name);
    }
  }

  const rawEntries: Array<{
    name: string;
    chaosEquivalent?: number;
    primaryValue?: number;
  }> = [];

  if (Array.isArray(json.lines)) {
    for (const line of json.lines) {
      const rawName =
        line.currencyTypeName ||
        line.name ||
        (typeof line.id === 'string' ? itemNameById.get(line.id) : undefined);
      if (!rawName) continue;
      const cleanName = sanitizeCurrencyName(rawName);
      if (!cleanName) continue;

      rawEntries.push({
        name: cleanName,
        chaosEquivalent:
          typeof line.chaosEquivalent === 'number' && Number.isFinite(line.chaosEquivalent)
            ? line.chaosEquivalent
            : undefined,
        primaryValue:
          typeof line.primaryValue === 'number' && Number.isFinite(line.primaryValue)
            ? line.primaryValue
            : undefined,
      });
    }
  }

  const divineEntry = rawEntries.find((e) => e.name.toLowerCase() === 'divine orb');
  const chaosEntry = rawEntries.find((e) => e.name.toLowerCase() === 'chaos orb');

  const corePrimary = json.core?.primary?.toLowerCase();

  const chaosPrimaryValue =
    chaosEntry?.primaryValue !== undefined && chaosEntry.primaryValue > 0
      ? chaosEntry.primaryValue
      : typeof json.core?.rates?.chaos === 'number' && json.core.rates.chaos > 0
        ? 1 / json.core.rates.chaos
        : corePrimary === 'chaos'
          ? 1
          : undefined;

  const divinePrimaryValue =
    divineEntry?.primaryValue !== undefined && divineEntry.primaryValue > 0
      ? divineEntry.primaryValue
      : typeof json.core?.rates?.divine === 'number' && json.core.rates.divine > 0
        ? 1 / json.core.rates.divine
        : corePrimary === 'divine'
          ? 1
          : undefined;

  const rates: PoeNinjaRate[] = [];
  for (const entry of rawEntries) {
    let chaosVal: number | null = null;
    let divineVal: number | undefined;

    if (entry.chaosEquivalent !== undefined) {
      chaosVal = roundSmartChaos(entry.chaosEquivalent);
      if (divineEntry?.chaosEquivalent && divineEntry.chaosEquivalent > 0) {
        divineVal =
          Math.round((entry.chaosEquivalent / divineEntry.chaosEquivalent) * 10000) / 10000;
      }
    } else if (entry.primaryValue !== undefined) {
      if (chaosPrimaryValue !== undefined && chaosPrimaryValue > 0) {
        chaosVal = roundSmartChaos(entry.primaryValue / chaosPrimaryValue);
        if (divinePrimaryValue !== undefined && divinePrimaryValue > 0) {
          divineVal = Math.round((entry.primaryValue / divinePrimaryValue) * 10000) / 10000;
        }
      }
    }

    if (chaosVal !== null) {
      rates.push({
        name: entry.name,
        chaosEquivalent: chaosVal,
        ...(divineVal !== undefined ? { divineEquivalent: divineVal } : {}),
      });
    }
  }

  const priorityIndex = (name: string): number => {
    const idx = PRIORITY_CURRENCY_ORDER.findIndex(
      (p) => p.toLowerCase() === name.toLowerCase(),
    );
    return idx === -1 ? 999 : idx;
  };

  if (rawType === 'Currency') {
    rates.sort((a, b) => {
      const pa = priorityIndex(a.name);
      const pb = priorityIndex(b.name);
      if (pa !== pb) return pa - pb;
      return b.chaosEquivalent - a.chaosEquivalent;
    });
  } else {
    rates.sort((a, b) => b.chaosEquivalent - a.chaosEquivalent);
  }

  return {
    league,
    fetchedAt: Date.now(),
    rates: rates.slice(0, 150),
  };
}
