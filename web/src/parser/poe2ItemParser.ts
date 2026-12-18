import type { ItemRarity, ModKind, ParsedItem, ParsedModifier } from '../types/poe2';

const HEADER_REGEX =
  /^\{\s*(Prefix|Suffix|Unique|Implicit|Enchant|Rune)\s+Modifier(?:\s+"([^"]+)")?(?:\s+\(([^)]+)\))?(?:\s*[—–-]\s*(.+?))?\s*\}$/i;

const SHORT_HEADER_REGEX = /^\{\s*(Unique|Implicit|Enchant|Rune)\s+Modifier\s*\}$/i;

const VALUE_WITH_RANGE_RE = /([+-]?\d+(?:\.\d+)?)\((\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)\)/g;
const PLAIN_NUMBER_RE = /[+-]?\d+(?:\.\d+)?/g;

function normalizeRarity(raw: string): ItemRarity {
  const lower = raw.trim().toLowerCase();
  if (lower === 'normal') return 'Normal';
  if (lower === 'magic') return 'Magic';
  if (lower === 'rare') return 'Rare';
  if (lower === 'unique') return 'Unique';
  if (lower === 'currency') return 'Currency';
  return 'Unknown';
}

function normalizeText(raw: string): string {
  return raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
}

export function computeFingerprint(rawText: string): string {
  const norm = normalizeText(rawText);
  let hash = 2166136261;
  for (let i = 0; i < norm.length; i++) {
    hash ^= norm.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fp_${(hash >>> 0).toString(16)}`;
}

function extractNumbersAndRanges(line: string): {
  values: number[];
  ranges: Array<[number, number]>;
} {
  const values: number[] = [];
  const ranges: Array<[number, number]> = [];
  let stripped = line;

  for (const match of line.matchAll(VALUE_WITH_RANGE_RE)) {
    const val = Number(match[1]);
    const min = Number(match[2]);
    const max = Number(match[3]);
    if (!Number.isNaN(val)) values.push(val);
    if (!Number.isNaN(min) && !Number.isNaN(max)) ranges.push([min, max]);
    stripped = stripped.replace(match[0], ' ');
  }

  for (const match of stripped.matchAll(PLAIN_NUMBER_RE)) {
    const val = Number(match[0]);
    if (!Number.isNaN(val)) values.push(val);
  }

  return { values, ranges };
}

function cleanModLine(line: string): string {
  return line
    .replace(/\((implicit|crafted|fractured|desecrated|enchant|rune|unrevealed)\)/gi, '')
    .replace(/(\d+(?:\.\d+)?)\((\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

interface PendingHeader {
  kind: ModKind;
  modName: string | null;
  tier: number | null;
  tags: string[];
  crafted: boolean;
  desecrated: boolean;
  fractured: boolean;
}

function parseModHeader(line: string): PendingHeader | null {
  const shortMatch = line.match(SHORT_HEADER_REGEX);
  if (shortMatch) {
    const kindStr = (shortMatch[1] ?? '').toLowerCase() as ModKind;
    return {
      kind: kindStr,
      modName: null,
      tier: null,
      tags: [],
      crafted: false,
      desecrated: false,
      fractured: false,
    };
  }

  const m = line.match(HEADER_REGEX);
  if (!m) return null;

  const kindStr = (m[1] ?? 'unknown').toLowerCase() as ModKind;
  const modName = m[2]?.trim() || null;
  const metaPart = m[3] ?? '';
  const tagsPart = m[4] ?? '';

  let tier: number | null = null;
  const tierMatch = metaPart.match(/Tier:\s*(\d+)/i);
  if (tierMatch?.[1]) {
    tier = Number(tierMatch[1]);
  }

  const tags = tagsPart
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const lowerLine = line.toLowerCase();
  return {
    kind: kindStr,
    modName,
    tier,
    tags,
    crafted: lowerLine.includes('crafted'),
    desecrated: lowerLine.includes('desecrated'),
    fractured: lowerLine.includes('fractured'),
  };
}

function isMetadataLine(line: string): boolean {
  return (
    line.startsWith('Item Class:') ||
    line.startsWith('Rarity:') ||
    line.startsWith('Quality:') ||
    line.startsWith('Sockets:') ||
    line.startsWith('Item Level:') ||
    line.startsWith('Requires:') ||
    line === 'Requirements:' ||
    line.startsWith('Level:') ||
    line.startsWith('Str:') ||
    line.startsWith('Dex:') ||
    line.startsWith('Int:') ||
    line.startsWith('Armour:') ||
    line.startsWith('Evasion Rating:') ||
    line.startsWith('Energy Shield:') ||
    line.startsWith('Spirit:') ||
    line.startsWith('Block Chance:') ||
    line.startsWith('Physical Damage:') ||
    line.startsWith('Elemental Damage:') ||
    line.startsWith('Fire Damage:') ||
    line.startsWith('Cold Damage:') ||
    line.startsWith('Lightning Damage:') ||
    line.startsWith('Chaos Damage:') ||
    line.startsWith('Critical Hit Chance:') ||
    line.startsWith('Attacks per Second:') ||
    line.startsWith('Reload Time:') ||
    line.startsWith('Weapon Range:') ||
    line.startsWith('Radius:') ||
    line.startsWith('Charm Slots:') ||
    line.startsWith('Waystone Tier:') ||
    line.startsWith('Waystone Drop Chance:') ||
    line.startsWith('Uses Remaining:') ||
    line.startsWith('Number of Uses:') ||
    line.startsWith('Monster Level:') ||
    line.startsWith('Monster Rarity:') ||
    line.startsWith('Monster Effectiveness:') ||
    line.startsWith('Monster Pack Size:') ||
    line.startsWith('Item Quantity:') ||
    line.startsWith('Item Rarity:') ||
    line.startsWith('Revives Available:') ||
    line.startsWith('Can be used in a ') ||
    line.startsWith('Used automatically when') ||
    line.startsWith('Can only hold charges') ||
    line.startsWith('Refill at Wells') ||
    /^Lasts \d+(?:\.\d+)? Seconds?\b/i.test(line) ||
    /^Consumes \d+ of \d+ Charges on use\b/i.test(line) ||
    /^Currently has \d+ Charges\b/i.test(line) ||
    /^Recovers \d+/i.test(line) ||
    line.startsWith('Area Level:') ||
    line.startsWith('Stack Size:') ||
    line.startsWith('Limited to:') ||
    line.startsWith('Place into') ||
    line.startsWith('Right click') ||
    line.startsWith('Shift click') ||
    line.startsWith('Grants Skill:') ||
    line.startsWith('Note:') ||
    line === 'Corrupted' ||
    line === 'Mirrored' ||
    line === 'Unidentified' ||
    line === 'Split'
  );
}

export function parsePoe2Item(
  rawInput: string,
  source: 'paste' | 'companion' | 'sample' = 'paste',
): ParsedItem {
  const rawText = normalizeText(rawInput);
  const blocks = rawText
    .split(/\n-{4,}\n/)
    .map((b) => b.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((b) => b.length > 0);

  let itemClass = 'Unknown';
  let rarity: ItemRarity = 'Unknown';
  let name = '';
  let baseType = '';
  let itemLevel: number | null = null;
  let stackSize: number | undefined;
  let waystoneTier: number | undefined;
  let usesRemaining: number | undefined;
  let quality = 0;
  let sockets = 0;
  const grantedSkills: string[] = [];
  const defences: ParsedItem['defences'] = {};
  const reqLines: string[] = [];
  let corrupted = false;
  let mirrored = false;
  let unidentified = false;
  let hasAdvancedCopy = false;

  const implicits: ParsedModifier[] = [];
  const enchants: ParsedModifier[] = [];
  const runes: ParsedModifier[] = [];
  const explicits: ParsedModifier[] = [];
  const parseWarnings: string[] = [];

  if (blocks[0]) {
    const headerLines = blocks[0];
    const nameLines: string[] = [];
    for (const line of headerLines) {
      if (line.startsWith('Item Class:')) {
        itemClass = line.slice('Item Class:'.length).trim();
      } else if (line.startsWith('Rarity:')) {
        rarity = normalizeRarity(line.slice('Rarity:'.length));
      } else {
        nameLines.push(line);
      }
    }
    if (nameLines.length === 1) {
      name = nameLines[0]!;
      baseType = nameLines[0]!;
    } else if (nameLines.length >= 2) {
      name = nameLines[0]!;
      baseType = nameLines[nameLines.length - 1]!;
    }
  }

  for (let bIdx = 1; bIdx < blocks.length; bIdx++) {
    const lines = blocks[bIdx]!;
    let pendingHeader: PendingHeader | null = null;
    let blockAllMeta = true;

    for (const line of lines) {
      const header = parseModHeader(line);
      if (header) {
        hasAdvancedCopy = true;
        pendingHeader = header;
        blockAllMeta = false;
        continue;
      }

      if (isMetadataLine(line) && pendingHeader === null) {
        if (line.startsWith('Item Level:')) {
          const parsed = Number.parseInt(line.slice('Item Level:'.length).trim(), 10);
          if (!Number.isNaN(parsed)) itemLevel = parsed;
        } else if (line.startsWith('Waystone Tier:')) {
          const parsed = Number.parseInt(line.slice('Waystone Tier:'.length).trim(), 10);
          if (!Number.isNaN(parsed)) waystoneTier = parsed;
        } else if (line.startsWith('Uses Remaining:') || line.startsWith('Number of Uses:')) {
          const uMatch = line.match(/(\d+)/);
          if (uMatch?.[1]) usesRemaining = Number.parseInt(uMatch[1], 10);
        } else if (line.startsWith('Stack Size:')) {
          const sMatch = line.slice('Stack Size:'.length).trim().match(/^(\d+)/);
          if (sMatch?.[1]) stackSize = Number.parseInt(sMatch[1], 10);
        } else if (line.startsWith('Quality:')) {
          const qMatch = line.match(/(\d+)/);
          if (qMatch?.[1]) quality = Number.parseInt(qMatch[1], 10);
        } else if (line.startsWith('Sockets:')) {
          const sockPart = line.slice('Sockets:'.length).trim();
          sockets = (sockPart.match(/[SRGBAW]/gi) ?? []).length;
        } else if (line.startsWith('Grants Skill:')) {
          grantedSkills.push(line.slice('Grants Skill:'.length).trim());
        } else if (line.startsWith('Requires:') || line === 'Requirements:' || line.startsWith('Level:') || line.startsWith('Str:') || line.startsWith('Dex:') || line.startsWith('Int:')) {
          reqLines.push(line);
        } else if (line.startsWith('Armour:')) {
          const m = line.match(/(\d+)/);
          if (m?.[1]) defences.armour = Number.parseInt(m[1], 10);
        } else if (line.startsWith('Evasion Rating:')) {
          const m = line.match(/(\d+)/);
          if (m?.[1]) defences.evasion = Number.parseInt(m[1], 10);
        } else if (line.startsWith('Energy Shield:')) {
          const m = line.match(/(\d+)/);
          if (m?.[1]) defences.energyShield = Number.parseInt(m[1], 10);
        } else if (line === 'Corrupted') {
          corrupted = true;
        } else if (line === 'Mirrored') {
          mirrored = true;
        } else if (line === 'Unidentified') {
          unidentified = true;
        }
        continue;
      }

      blockAllMeta = false;
      // Mod line
      const lower = line.toLowerCase();
      const inlineImplicit = lower.includes('(implicit)');
      const inlineEnchant = lower.includes('(enchant)');
      const inlineRune = lower.includes('(rune)');
      const inlineCrafted = lower.includes('(crafted)');
      const inlineDesecrated = lower.includes('(desecrated)');
      const inlineFractured = lower.includes('(fractured)');

      const kind: ModKind = pendingHeader
        ? pendingHeader.kind
        : inlineImplicit
          ? 'implicit'
          : inlineEnchant
            ? 'enchant'
            : inlineRune
              ? 'rune'
              : 'unknown';

      const { values, ranges } = extractNumbersAndRanges(line);
      const mod: ParsedModifier = {
        rawText: line,
        cleanText: cleanModLine(line),
        kind,
        tier: pendingHeader?.tier ?? null,
        modName: pendingHeader?.modName ?? null,
        tags: pendingHeader?.tags ?? [],
        crafted: Boolean(pendingHeader?.crafted || inlineCrafted),
        desecrated: Boolean(pendingHeader?.desecrated || inlineDesecrated),
        fractured: Boolean(pendingHeader?.fractured || inlineFractured),
        values,
        ranges,
      };

      if (kind === 'implicit') {
        implicits.push(mod);
      } else if (kind === 'enchant') {
        enchants.push(mod);
      } else if (kind === 'rune') {
        runes.push(mod);
      } else {
        explicits.push(mod);
      }
      // Note: some hybrid PoE modifiers span 2 stat lines under one { Prefix/Suffix } header
      // Keep pendingHeader only if this mod appears to be a hybrid multi-line mod?
      // Actually in PoE2 Ctrl+Alt+C each stat line under one { Prefix } header belongs to that single mod!
      // Leaving pendingHeader active until the next { Header } or end of block handles 2-line hybrid mods,
      // while avoiding double-counting in audit by checking unique mod headers? Let's keep pendingHeader=null
      // only if the next line is another header, OR handle multi-line mod merging cleanly.
    }

    if (blockAllMeta) {
      // pure metadata block
    }
  }

  // Merge multi-line mods under the same advanced header? Wait: in our loop above,
  // if a { Prefix Modifier } has 2 stat lines (e.g. Armour + Evasion), keeping pendingHeader
  // would push 2 ParsedModifier objects with kind='prefix'. To prevent double-counting prefix slots,
  // let's re-parse mods with proper grouping per header!
  const grouped = reparseModBlocks(blocks, rarity, itemClass);

  const isCurrencyItem =
    rarity === 'Currency' || itemClass.toLowerCase().includes('currency');

  let currencyDescription: string | undefined;
  if (isCurrencyItem && grouped.explicits.length > 0) {
    currencyDescription = grouped.explicits.map((m) => m.cleanText).join(' ');
    grouped.explicits = [];
  }

  // Extract clean baseType for Magic items using parsed Prefix/Suffix modNames
  if (rarity === 'Magic' && name && name === baseType && grouped.explicits.length > 0) {
    let extractedBase = baseType;
    const prefixMod = grouped.explicits.find((m) => m.kind === 'prefix' && m.modName);
    const suffixMod = grouped.explicits.find((m) => m.kind === 'suffix' && m.modName);

    if (
      prefixMod?.modName &&
      extractedBase.toLowerCase().startsWith(`${prefixMod.modName.toLowerCase()} `)
    ) {
      extractedBase = extractedBase.slice(prefixMod.modName.length + 1).trim();
    }
    if (
      suffixMod?.modName &&
      extractedBase.toLowerCase().endsWith(` ${suffixMod.modName.toLowerCase()}`)
    ) {
      extractedBase = extractedBase
        .slice(0, extractedBase.length - suffixMod.modName.length - 1)
        .trim();
    }
    if (extractedBase.length > 0) {
      baseType = extractedBase;
    }
  }

  if (rarity === 'Unknown' || itemClass === 'Unknown') {
    parseWarnings.push('Ungültiges oder unvollständiges PoE2-Item-Format.');
  }
  if ((rarity === 'Magic' || rarity === 'Rare') && !hasAdvancedCopy && grouped.explicits.length > 0) {
    parseWarnings.push(
      'Nur normales Ctrl+C erkannt (keine Tiers & kein Prefix/Suffix-Split). Ingame bitte Alt+Ctrl+C (Ctrl+Alt+C) nutzen!',
    );
  }
  if (unidentified) {
    parseWarnings.push('Item ist Unidentified – bitte vor der Crafting-Analyse identifizieren.');
  }

  const fingerprint = computeFingerprint(rawText);
  const mapMeta =
    waystoneTier !== undefined || usesRemaining !== undefined
      ? {
          ...(waystoneTier !== undefined ? { waystoneTier } : {}),
          ...(usesRemaining !== undefined ? { usesRemaining } : {}),
        }
      : undefined;

  return {
    id: `${fingerprint}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    fingerprint,
    rawText,
    hasAdvancedCopy,
    itemClass,
    rarity,
    name: name || baseType || 'Unknown Item',
    baseType: baseType || name || 'Unknown Base',
    itemLevel,
    ...(stackSize !== undefined ? { stackSize } : {}),
    ...(currencyDescription !== undefined ? { currencyDescription } : {}),
    ...(mapMeta !== undefined ? { mapMeta } : {}),
    quality,
    sockets,
    grantedSkills,
    defences,
    requirementsText: reqLines.length > 0 ? reqLines.join(' | ') : null,
    corrupted,
    mirrored,
    unidentified,
    implicits: grouped.implicits,
    enchants: grouped.enchants,
    runes: grouped.runes,
    explicits: grouped.explicits,
    parseWarnings,
    source,
    addedAt: Date.now(),
  };
}

const STAT_KEYWORD_RE =
  /(%|\+|\b(?:Gain|Grants|Creates|Triggers|Cannot|Immune|bypasses|Recover|Chance)\b)/i;

function isCharmPropertyLine(line: string): boolean {
  return (
    /^Lasts \d+(?:\.\d+)? Seconds?\b/i.test(line) ||
    /^Consumes \d+ of \d+ Charges on use\b/i.test(line) ||
    /^Currently has \d+ Charges\b/i.test(line)
  );
}

function reparseModBlocks(
  blocks: string[][],
  rarity: ItemRarity,
  itemClass: string,
): {
  implicits: ParsedModifier[];
  enchants: ParsedModifier[];
  runes: ParsedModifier[];
  explicits: ParsedModifier[];
} {
  const implicits: ParsedModifier[] = [];
  const enchants: ParsedModifier[] = [];
  const runes: ParsedModifier[] = [];
  const explicits: ParsedModifier[] = [];

  const isUnique = rarity === 'Unique';
  const isCharm = itemClass.toLowerCase().includes('charm');
  let sawUniqueModBlock = false;

  for (let bIdx = 1; bIdx < blocks.length; bIdx++) {
    const lines = blocks[bIdx]!;
    const blockHasModHeader = lines.some((l) => parseModHeader(l) !== null);
    const blockHasUniqueHeader = lines.some((l) => parseModHeader(l)?.kind === 'unique');
    const isCharmPropBlock = isCharm && !blockHasModHeader && lines.some(isCharmPropertyLine);

    if (isUnique && !blockHasModHeader) {
      // Once { Unique Modifier } headers have been seen, any subsequent headerless block is Unique lore text
      if (sawUniqueModBlock) {
        continue;
      }
      // Plain Ctrl+C fallback on Uniques: skip trailing prose blocks with no digits or stat keywords
      const nonMetaLines = lines.filter((l) => !isMetadataLine(l));
      if (
        explicits.length > 0 &&
        nonMetaLines.length > 0 &&
        nonMetaLines.every((l) => !/\d/.test(l) && !STAT_KEYWORD_RE.test(l))
      ) {
        continue;
      }
    }

    if (blockHasUniqueHeader) {
      sawUniqueModBlock = true;
    }

    let currentHeader: PendingHeader | null = null;
    let currentLines: string[] = [];

    const flushCurrent = () => {
      if (currentLines.length === 0) return;
      const joinedRaw = currentLines.join(' / ');
      const joinedClean = currentLines.map(cleanModLine).join(' / ');
      const lower = joinedRaw.toLowerCase();
      const { values, ranges } = extractNumbersAndRanges(joinedRaw);

      const kind: ModKind = currentHeader
        ? currentHeader.kind
        : isCharmPropBlock || lower.includes('(implicit)')
          ? 'implicit'
          : lower.includes('(enchant)')
            ? 'enchant'
            : lower.includes('(rune)')
              ? 'rune'
              : 'unknown';

      const mod: ParsedModifier = {
        rawText: joinedRaw,
        cleanText: joinedClean,
        kind,
        tier: currentHeader?.tier ?? null,
        modName: currentHeader?.modName ?? null,
        tags: currentHeader?.tags ?? [],
        crafted: Boolean(currentHeader?.crafted || lower.includes('(crafted)')),
        desecrated: Boolean(currentHeader?.desecrated || lower.includes('(desecrated)')),
        fractured: Boolean(currentHeader?.fractured || lower.includes('(fractured)')),
        values,
        ranges,
      };

      if (kind === 'implicit') implicits.push(mod);
      else if (kind === 'enchant') enchants.push(mod);
      else if (kind === 'rune') runes.push(mod);
      else explicits.push(mod);

      currentLines = [];
    };

    for (const line of lines) {
      const header = parseModHeader(line);
      if (header) {
        flushCurrent();
        currentHeader = header;
        continue;
      }

      if (isMetadataLine(line) && currentHeader === null) {
        continue;
      }

      if (currentHeader) {
        currentLines.push(line);
      } else {
        // Ctrl+C plain mode: each line is its own modifier
        currentLines = [line];
        flushCurrent();
      }
    }
    flushCurrent();
  }

  return { implicits, enchants, runes, explicits };
}

export function isProbablyPoe2ItemText(rawText: string): boolean {
  const trimmed = rawText.trim();
  return (
    trimmed.startsWith('Item Class:') &&
    trimmed.includes('Rarity:') &&
    trimmed.includes('--------')
  );
}

/**
 * Splits a text block containing one or more pasted PoE2 items (separated at `Item Class:`)
 * and deduplicates identical items within the batch.
 */
export function parseMultipleItems(
  rawInput: string,
  source: 'paste' | 'companion' | 'sample' = 'paste',
): ParsedItem[] {
  const normalized = normalizeText(rawInput);
  if (!normalized) return [];

  const chunks = normalized
    .split(/(?=^Item Class:)/m)
    .map((c) => c.trim())
    .filter((c) => isProbablyPoe2ItemText(c));

  const seen = new Set<string>();
  const items: ParsedItem[] = [];
  for (const chunk of chunks) {
    const parsed = parsePoe2Item(chunk, source);
    if (!seen.has(parsed.fingerprint)) {
      seen.add(parsed.fingerprint);
      items.push(parsed);
    }
  }
  return items;
}
