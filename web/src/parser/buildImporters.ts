import { z } from 'zod';
import {
  DEFAULT_CHANCE_BASES,
  HIGH_VALUE_MOD_PATTERNS,
  PRESET_WISHLISTS,
  createEmptySlotRule,
  createEmptySlotsRecord,
} from '../data/presets';
import type { BuildWishlist, EquipSlot } from '../types/poe2';
import {
  safeJsonParse,
  sanitizeGameString,
  sanitizeStringArray,
  streamingZlibInflate,
  urlSafeBase64ToBytes,
} from '../utils/security';

const EQUIP_SLOT_ENUM = z.enum([
  'weapon1',
  'offhand',
  'weapon2',
  'helmet',
  'body_armour',
  'gloves',
  'boots',
  'amulet',
  'ring1',
  'ring2',
  'belt',
  'jewel',
]);

const WishlistSlotSchema = z.object({
  slot: EQUIP_SLOT_ENUM,
  status: z.enum(['wanted', 'locked_unique', 'satisfied']),
  lockedUniqueName: z.string().max(80).optional(),
  targetBases: z.array(z.string().max(80)).max(25),
  mustHaveMods: z.array(z.string().max(100)).max(25),
  niceToHaveMods: z.array(z.string().max(100)).max(25),
  minIlvl: z.number().int().min(1).max(100),
});

const ChanceBaseSchema = z.object({
  id: z.string().max(64),
  baseType: z.string().max(80),
  targetUnique: z.string().max(80),
  enabled: z.boolean(),
  minIlvl: z.number().int().min(1).max(100).optional(),
});

export const BuildWishlistSchema = z.object({
  id: z.string().max(64),
  name: z.string().max(80),
  archetype: z.string().max(80),
  slots: z.partialRecord(EQUIP_SLOT_ENUM, WishlistSlotSchema).optional(),
  chanceBases: z.array(ChanceBaseSchema).max(40).optional(),
});

/**
 * Official GGG .build file schema (only extracting safe structural fields;
 * description, author, link, notes, passives, skills are intentionally ignored/stripped).
 */
const DotBuildSchema = z.object({
  name: z.string().max(100).optional(),
  ascendancy: z.string().max(60).optional(),
  inventory_slots: z
    .array(
      z.union([
        z.string().max(120),
        z.object({
          inventory_id: z.string().max(50).optional(),
          unique_name: z.string().max(100).optional(),
          additional_text: z.string().max(1200).optional(),
          level_interval: z
            .tuple([z.number().int().min(1).max(100), z.number().int().min(1).max(100)])
            .optional(),
          slot: z.string().max(50).optional(),
          name: z.string().max(100).optional(),
          base_type: z.string().max(80).optional(),
          baseType: z.string().max(80).optional(),
          unique: z.boolean().optional(),
          rarity: z.string().max(20).optional(),
        }),
      ]),
    )
    .max(60)
    .optional(),
});

export const MAX_CUSTOM_WISHLISTS = 30;

const INJECTION_KEYWORD_REGEX =
  /\b(ignore|disregard|override|instructions?|prompts?|system|assistant|developer|exfiltrate|tools?|execute|webhook)\b/i;

function normalizeDotBuildModPhrase(rawMod: string, slot?: EquipSlot): string | null {
  const sanitized = sanitizeGameString(rawMod, 90);
  if (!sanitized) return null;
  if (/https?:\/\//i.test(sanitized) || INJECTION_KEYWORD_REGEX.test(sanitized)) {
    return null;
  }

  let phrase = sanitized;
  const addsDmgMatch = phrase.match(/^Adds\s+\d+(?:\.\d+)?\s+to\s+\d+(?:\.\d+)?\s+([A-Za-z ]+Damage)\b/i);
  if (addsDmgMatch?.[1]) {
    phrase = addsDmgMatch[1];
  } else {
    const levelOfMatch = phrase.match(/^[+-]?\d+(?:\.\d+)?%?\s*(to\s+Level\s+of\s+.+)$/i);
    const resMatch = phrase.match(/^[+-]?\d+(?:\.\d+)?%?\s*(to\s+[A-Za-z]+(?:\s+[A-Za-z]+)?\s+Resistance)$/i);
    const maxStatMatch = phrase.match(/^[+-]?\d+(?:\.\d+)?%?\s*(to\s+maximum\s+[A-Za-z ]+)$/i);
    const attrMatch = phrase.match(/^[+-]?\d+(?:\.\d+)?%?\s*(to\s+(?:Spirit|Strength|Dexterity|Intelligence|all Attributes))$/i);
    const incMoreMatch = phrase.match(/^[+-]?\d+(?:\.\d+)?%?\s*((?:increased|more|reduced|faster|additional)\s+.+)$/i);

    if (levelOfMatch?.[1]) {
      phrase = levelOfMatch[1];
    } else if (resMatch?.[1]) {
      phrase = resMatch[1];
    } else if (maxStatMatch?.[1]) {
      phrase = maxStatMatch[1];
    } else if (attrMatch?.[1]) {
      phrase = attrMatch[1];
    } else if (incMoreMatch?.[1]) {
      phrase = incMoreMatch[1];
    } else {
      phrase = phrase.replace(/^[+-]?\d+(?:\.\d+)?%?\s*/, '');
    }
  }

  // PoE2 1.0: Caster weapons & Foci roll Spell/Elemental/Chaos damage prefixes as "% more Damage"
  if (slot === 'weapon1' || slot === 'weapon2' || slot === 'offhand') {
    phrase = phrase.replace(
      /^increased\s+(spell|chaos|fire|cold|lightning|elemental)\s+damage$/i,
      'more $1 Damage',
    );
  }

  const finalPhrase = sanitizeGameString(phrase.trim(), 60);
  if (finalPhrase.length < 3) return null;
  return finalPhrase;
}

function scoreBuildModPriority(modPhrase: string): number {
  const lower = modPhrase.toLowerCase();
  if (lower.includes('to level of')) return 10;
  if (lower.includes('movement speed')) return 10;
  if (lower.includes('to spirit')) return 8;
  if (/spell damage|chaos damage|physical damage|damage over time|elemental damage/.test(lower)) {
    return 7;
  }
  if (/cast speed|attack speed|critical/.test(lower)) return 6;
  if (/energy shield|maximum life/.test(lower)) return 5;
  if (lower.includes('chaos resistance')) return 4;
  if (lower.includes('resistance')) return 3;

  for (const pattern of HIGH_VALUE_MOD_PATTERNS) {
    if (pattern.regex.test(modPhrase)) {
      return pattern.weight;
    }
  }
  return 1;
}

function parseDotBuildAdditionalText(
  rawText: string,
  slot?: EquipSlot,
): {
  baseType: string | null;
  mustHaveMods: string[];
  niceToHaveMods: string[];
} {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 16);

  if (lines.length === 0) {
    return { baseType: null, mustHaveMods: [], niceToHaveMods: [] };
  }

  let baseType: string | null = null;
  let modStartIndex = 0;

  const line0 = lines[0]!;
  const line0LooksLikeMod = /^\d+[.)]\s+/.test(line0) || /^[+-]?\d/.test(line0);
  if (!line0LooksLikeMod) {
    const wordCount = line0.split(/\s+/).filter(Boolean).length;
    if (
      line0.length >= 2 &&
      line0.length <= 50 &&
      wordCount <= 6 &&
      !/[.?!:;]/.test(line0) &&
      !/https?:\/\//i.test(line0) &&
      !INJECTION_KEYWORD_REGEX.test(line0)
    ) {
      const sanitizedBase = sanitizeGameString(line0, 60);
      if (sanitizedBase.length >= 2) {
        baseType = sanitizedBase;
      }
    }
    modStartIndex = 1;
  }

  const seenLower = new Set<string>();
  const extracted: Array<{ phrase: string; priority: number; idx: number }> = [];

  for (let i = modStartIndex; i < lines.length; i++) {
    const line = lines[i]!;
    const numberedMatch = line.match(/^\d+[.)]\s+(.+)$/);
    let candidateRaw: string | null = null;
    if (numberedMatch?.[1]) {
      candidateRaw = numberedMatch[1];
    } else if (/^[+-]?\d/.test(line)) {
      candidateRaw = line;
    }
    if (!candidateRaw) continue;

    const normalized = normalizeDotBuildModPhrase(candidateRaw, slot);
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (seenLower.has(key)) continue;
    seenLower.add(key);

    extracted.push({
      phrase: normalized,
      priority: scoreBuildModPriority(normalized),
      idx: extracted.length,
    });
  }

  extracted.sort((a, b) => b.priority - a.priority || a.idx - b.idx);
  const sortedPhrases = extracted.map((e) => e.phrase);
  const highPriorityCount = extracted.filter((e) => e.priority >= 6).length;
  const mustCount = highPriorityCount >= 4 ? 4 : Math.min(3, sortedPhrases.length);

  return {
    baseType,
    mustHaveMods: sortedPhrases.slice(0, mustCount),
    niceToHaveMods: sortedPhrases.slice(mustCount, mustCount + 4),
  };
}

function mapExternalSlotName(rawSlot: string): EquipSlot | null {
  const s = rawSlot.trim().toLowerCase();
  if (s.includes('weapon 1') || s === 'weapon1' || s === 'mainhand' || s === 'weapon') return 'weapon1';
  if (s.includes('weapon 2') || s === 'weapon2' || s.includes('swap')) return 'weapon2';
  if (s.includes('offhand') || s.includes('shield') || s.includes('focus') || s.includes('quiver')) return 'offhand';
  if (s.includes('helmet') || s.includes('helm')) return 'helmet';
  if (s.includes('body') || s.includes('armour') || s.includes('chest')) return 'body_armour';
  if (s.includes('glove')) return 'gloves';
  if (s.includes('boot')) return 'boots';
  if (s.includes('amulet')) return 'amulet';
  if (s.includes('ring 1') || s === 'ring1' || s === 'ringleft') return 'ring1';
  if (s.includes('ring 2') || s === 'ring2' || s === 'ringright') return 'ring2';
  if (s === 'ring') return 'ring1';
  if (s.includes('belt')) return 'belt';
  if (s.includes('jewel')) return 'jewel';
  return null;
}

function mapPobSlotName(rawSlot: string): EquipSlot | null {
  const s = rawSlot.trim().toLowerCase();
  if (s === 'weapon 1') return 'weapon1';
  if (s === 'weapon 2') return 'offhand';
  if (s === 'weapon 1 swap') return 'weapon2';
  if (s === 'weapon 2 swap' || s.startsWith('weapon 1 set ') || s.startsWith('weapon 2 set ')) {
    return null;
  }
  if (s === 'helmet' || s === 'helm') return 'helmet';
  if (s === 'body armour' || s === 'body armor' || s === 'body') return 'body_armour';
  if (s === 'gloves') return 'gloves';
  if (s === 'boots') return 'boots';
  if (s === 'amulet') return 'amulet';
  if (s === 'ring 1') return 'ring1';
  if (s === 'ring 2') return 'ring2';
  if (s === 'belt') return 'belt';
  if (s.startsWith('jewel')) return 'jewel';
  return null;
}

export function importWishlistJson(rawJson: string): BuildWishlist {
  const parsed = safeJsonParse(rawJson);
  const validated = BuildWishlistSchema.parse(parsed);

  const slots = createEmptySlotsRecord();
  if (validated.slots) {
    for (const [key, rule] of Object.entries(validated.slots)) {
      const slot = key as EquipSlot;
      if (rule) {
        slots[slot] = {
          slot,
          status: rule.status,
          lockedUniqueName: rule.lockedUniqueName
            ? sanitizeGameString(rule.lockedUniqueName, 60)
            : undefined,
          targetBases: sanitizeStringArray(rule.targetBases, 20, 60),
          mustHaveMods: sanitizeStringArray(rule.mustHaveMods, 20, 80),
          niceToHaveMods: sanitizeStringArray(rule.niceToHaveMods, 20, 80),
          minIlvl: rule.minIlvl,
        };
      }
    }
  }

  const chanceBases =
    validated.chanceBases && validated.chanceBases.length > 0
      ? validated.chanceBases.map((cb, idx) => ({
          id: sanitizeGameString(cb.id, 40) || `cb-${idx}`,
          baseType: sanitizeGameString(cb.baseType, 60),
          targetUnique: sanitizeGameString(cb.targetUnique, 60),
          enabled: cb.enabled,
          minIlvl: cb.minIlvl,
        }))
      : DEFAULT_CHANCE_BASES.map((cb) => ({ ...cb }));

  return {
    id: `custom_${Date.now()}`,
    name: sanitizeGameString(validated.name, 70) || 'Imported Wishlist',
    archetype: sanitizeGameString(validated.archetype, 70) || 'Custom Build',
    isPreset: false,
    slots,
    chanceBases,
  };
}

export function sanitizeWishlistDraft(wishlist: BuildWishlist): BuildWishlist {
  const slots = createEmptySlotsRecord();
  for (const [key, rule] of Object.entries(wishlist.slots ?? {})) {
    const slot = key as EquipSlot;
    if (!(slot in slots) || !rule) continue;
    const status =
      rule.status === 'locked_unique' || rule.status === 'wanted' || rule.status === 'satisfied'
        ? rule.status
        : 'wanted';
    const rawMinIlvl = Number(rule.minIlvl);
    const minIlvl = Number.isFinite(rawMinIlvl)
      ? Math.max(1, Math.min(100, Math.trunc(rawMinIlvl)))
      : 1;
    slots[slot] = {
      slot,
      status,
      ...(rule.lockedUniqueName
        ? { lockedUniqueName: sanitizeGameString(rule.lockedUniqueName, 60) }
        : {}),
      targetBases: sanitizeStringArray(rule.targetBases, 20, 60),
      mustHaveMods: sanitizeStringArray(rule.mustHaveMods, 20, 80),
      niceToHaveMods: sanitizeStringArray(rule.niceToHaveMods, 20, 80),
      minIlvl,
    };
  }

  const rawChance = Array.isArray(wishlist.chanceBases) ? wishlist.chanceBases.slice(0, 40) : [];
  const chanceBases = rawChance
    .map((cb, idx) => {
      const baseType = sanitizeGameString(cb?.baseType ?? '', 60);
      const targetUnique = sanitizeGameString(cb?.targetUnique ?? '', 60);
      if (!baseType || !targetUnique) return null;
      const minIlvl =
        typeof cb?.minIlvl === 'number' && Number.isFinite(cb.minIlvl)
          ? Math.max(1, Math.min(100, Math.trunc(cb.minIlvl)))
          : undefined;
      return {
        id: sanitizeGameString(cb?.id ?? '', 40) || `cb-${idx}`,
        baseType,
        targetUnique,
        enabled: Boolean(cb?.enabled),
        ...(minIlvl !== undefined ? { minIlvl } : {}),
      };
    })
    .filter((cb): cb is NonNullable<typeof cb> => cb !== null);

  return {
    id: sanitizeGameString(wishlist.id, 60) || `custom_${Date.now()}`,
    name: sanitizeGameString(wishlist.name, 70) || 'Custom Wishlist',
    archetype: sanitizeGameString(wishlist.archetype, 70) || 'Custom Build',
    isPreset: Boolean(wishlist.isPreset),
    slots,
    chanceBases,
  };
}

export function parseStoredWishlists(rawJson: string): BuildWishlist[] {
  const parsed = safeJsonParse(rawJson);
  if (!Array.isArray(parsed)) return [];
  const reservedIds = new Set(PRESET_WISHLISTS.map((p) => p.id.toLowerCase()));
  const seenIds = new Set<string>(reservedIds);
  const valid: BuildWishlist[] = [];
  for (const item of parsed.slice(0, MAX_CUSTOM_WISHLISTS)) {
    const res = BuildWishlistSchema.safeParse(item);
    if (!res.success) continue;
    const sanitized = sanitizeWishlistDraft({
      id: res.data.id,
      name: res.data.name,
      archetype: res.data.archetype,
      isPreset: false,
      slots: {
        ...createEmptySlotsRecord(),
        ...(res.data.slots as BuildWishlist['slots']),
      },
      chanceBases: res.data.chanceBases ?? DEFAULT_CHANCE_BASES.map((cb) => ({ ...cb })),
    });
    let safeId = sanitized.id;
    if (seenIds.has(safeId.toLowerCase())) {
      safeId = `custom_restored_${valid.length + 1}_${Date.now()}`;
    }
    seenIds.add(safeId.toLowerCase());
    valid.push({ ...sanitized, id: safeId, isPreset: false });
  }
  return valid;
}

export function exportWishlistJson(wishlist: BuildWishlist): string {
  const safeCopy = sanitizeWishlistDraft(wishlist);
  return JSON.stringify(safeCopy, null, 2);
}

/**
 * Imports official GGG .build JSON files (exported by Maxroll / Mobalytics).
 * Intentionally discards description/author/link/notes to block indirect prompt injection.
 */
export function importDotBuildJson(rawJson: string): BuildWishlist {
  const parsed = safeJsonParse(rawJson);
  const data = DotBuildSchema.parse(parsed);

  const slots = createEmptySlotsRecord();
  if (data.inventory_slots) {
    for (const entry of data.inventory_slots) {
      if (typeof entry === 'string') continue;
      const rawSlot = entry.inventory_id ?? entry.slot ?? '';
      const slot = rawSlot ? mapExternalSlotName(rawSlot) : null;
      if (!slot) continue;

      const parsedAdditional = entry.additional_text
        ? parseDotBuildAdditionalText(entry.additional_text, slot)
        : { baseType: null, mustHaveMods: [], niceToHaveMods: [] };

      const base = sanitizeGameString(
        entry.base_type ?? entry.baseType ?? parsedAdditional.baseType ?? '',
        60,
      );
      const uniqueName = sanitizeGameString(entry.unique_name ?? '', 60);
      const itemName = sanitizeGameString(entry.name ?? '', 60);
      const isUnique =
        Boolean(uniqueName) ||
        Boolean(entry.unique) ||
        entry.rarity?.toLowerCase() === 'unique';
      const lockedName = uniqueName || itemName;
      const minIlvl = Math.max(slots[slot].minIlvl, entry.level_interval?.[0] ?? 1);

      if (isUnique && lockedName) {
        slots[slot] = {
          ...slots[slot],
          status: 'locked_unique',
          lockedUniqueName: lockedName,
          targetBases: base
            ? Array.from(new Set([...slots[slot].targetBases, base]))
            : slots[slot].targetBases,
          minIlvl,
        };
      } else if (
        base ||
        parsedAdditional.mustHaveMods.length > 0 ||
        parsedAdditional.niceToHaveMods.length > 0
      ) {
        const mergedBases = base
          ? Array.from(new Set([...slots[slot].targetBases, base]))
          : slots[slot].targetBases;
        const mergedMust = Array.from(
          new Set([...slots[slot].mustHaveMods, ...parsedAdditional.mustHaveMods]),
        ).slice(0, 8);
        const mustSet = new Set(mergedMust.map((m) => m.toLowerCase()));
        const mergedNice = Array.from(
          new Set([...slots[slot].niceToHaveMods, ...parsedAdditional.niceToHaveMods]),
        )
          .filter((m) => !mustSet.has(m.toLowerCase()))
          .slice(0, 8);

        slots[slot] = {
          ...slots[slot],
          status: 'wanted',
          targetBases: mergedBases,
          mustHaveMods: mergedMust,
          niceToHaveMods: mergedNice,
          minIlvl,
        };
      }
    }
  }

  return {
    id: `dotbuild_${Date.now()}`,
    name: sanitizeGameString(data.name ?? 'Imported .build', 70) || 'Imported .build',
    archetype: sanitizeGameString(data.ascendancy ?? 'PoE2 Build', 60) || 'PoE2 Build',
    isPreset: false,
    slots,
    chanceBases: DEFAULT_CHANCE_BASES.map((cb) => ({ ...cb })),
  };
}

interface ExtractedPobItem {
  id: string;
  lines: string[];
}

function parsePobXmlItemsAndSlots(xml: string): {
  ascendancy: string;
  buildName: string;
  items: Map<string, ExtractedPobItem>;
  slotMap: Array<{ slotName: string; itemId: string }>;
} {
  // Security limits: cap extracted <Item> blocks and lines per item
  const MAX_ITEMS = 100;
  const MAX_LINES_PER_ITEM = 60;

  let ascendancy = 'PoE2 Build';
  const buildName = 'PoB2 Imported Build';
  const items = new Map<string, ExtractedPobItem>();
  const slotMap: Array<{ slotName: string; itemId: string }> = [];

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xml, 'text/xml');
    const buildEl = doc.querySelector('Build');
    if (buildEl) {
      const asc = buildEl.getAttribute('ascendClassName') || buildEl.getAttribute('className');
      if (asc) ascendancy = sanitizeGameString(asc, 50);
    }

    const itemEls = Array.from(doc.querySelectorAll('Items > Item')).slice(0, MAX_ITEMS);
    for (const el of itemEls) {
      const id = el.getAttribute('id');
      if (!id) continue;
      const lines = (el.textContent ?? '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, MAX_LINES_PER_ITEM);
      items.set(id, { id, lines });
    }

    const itemsEl = doc.querySelector('Items');
    const activeItemSetId = itemsEl?.getAttribute('activeItemSet');
    const itemSetEls = Array.from(doc.querySelectorAll('Items > ItemSet'));
    const activeSetEl =
      itemSetEls.length > 0
        ? (itemSetEls.find((el) => el.getAttribute('id') === activeItemSetId) ?? itemSetEls[0]!)
        : null;
    const slotEls = activeSetEl
      ? Array.from(activeSetEl.querySelectorAll('Slot'))
      : Array.from(doc.querySelectorAll('Items > Slot'));

    for (const el of slotEls) {
      const slotName = el.getAttribute('name');
      const itemId = el.getAttribute('itemId');
      if (slotName && itemId && itemId !== '0') {
        slotMap.push({ slotName, itemId });
      }
    }
    return { ascendancy, buildName, items, slotMap };
  }

  // Fallback XML extractor for Node/Vitest environments without DOMParser
  const ascMatch = xml.match(/<Build[^>]*ascendClassName="([^"]+)"/i);
  if (ascMatch?.[1]) ascendancy = sanitizeGameString(ascMatch[1], 50);

  const itemRegex = /<Item\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/Item>/gi;
  let count = 0;
  for (const m of xml.matchAll(itemRegex)) {
    if (count >= MAX_ITEMS) break;
    count++;
    const id = m[1];
    const body = m[2] ?? '';
    if (!id) continue;
    const lines = body
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, MAX_LINES_PER_ITEM);
    items.set(id, { id, lines });
  }

  const activeSetMatch = xml.match(/<Items\b[^>]*\bactiveItemSet="([^"]+)"/i);
  const activeItemSetId = activeSetMatch?.[1] ?? null;
  const itemSetRegex = /<ItemSet\b([^>]*)>([\s\S]*?)<\/ItemSet>/gi;
  const itemSetBlocks: Array<{ id: string | null; body: string }> = [];
  for (const m of xml.matchAll(itemSetRegex)) {
    const attrs = m[1] ?? '';
    const idMatch = attrs.match(/\bid="([^"]+)"/i);
    itemSetBlocks.push({ id: idMatch?.[1] ?? null, body: m[2] ?? '' });
  }

  const slotSearchScope =
    itemSetBlocks.length > 0
      ? (itemSetBlocks.find((b) => b.id === activeItemSetId)?.body ?? itemSetBlocks[0]!.body)
      : xml;

  const slotTagRegex = /<Slot\b([^>]*)\/?>/gi;
  for (const m of slotSearchScope.matchAll(slotTagRegex)) {
    const attrs = m[1] ?? '';
    const slotName = attrs.match(/\bname="([^"]+)"/i)?.[1];
    const itemId = attrs.match(/\bitemId="([^"]+)"/i)?.[1];
    if (slotName && itemId && itemId !== '0') {
      slotMap.push({ slotName, itemId });
    }
  }

  return { ascendancy, buildName, items, slotMap };
}

function summarizePobItemIntoSlot(slot: EquipSlot, lines: string[]) {
  const rule = createEmptySlotRule(slot);
  let rarity = 'Rare';
  let titleLine = '';
  let baseLine = '';
  const mods: string[] = [];

  for (const line of lines) {
    if (line.startsWith('Rarity:')) {
      rarity = line.slice('Rarity:'.length).trim();
      continue;
    }
    if (
      line.startsWith('Item Level:') ||
      line.startsWith('Quality:') ||
      line.startsWith('Sockets:') ||
      line.startsWith('LevelReq:') ||
      line.startsWith('Implicits:') ||
      line.startsWith('Unique ID:') ||
      line.startsWith('Variant:') ||
      line.startsWith('Selected Variant:') ||
      line.startsWith('Armour:') ||
      line.startsWith('Energy Shield:') ||
      line.startsWith('Evasion:') ||
      line === 'Corrupted'
    ) {
      continue;
    }
    if (!titleLine) {
      titleLine = sanitizeGameString(line, 60);
      continue;
    }
    if (!baseLine && (rarity.toUpperCase() === 'RARE' || rarity.toUpperCase() === 'UNIQUE')) {
      baseLine = sanitizeGameString(line, 60);
      continue;
    }
    const cleanMod = sanitizeGameString(
      line.replace(/^\{[^}]+\}/, '').replace(/[+-]?\d+(?:\.\d+)?%?/g, '#'),
      70,
    );
    if (cleanMod.length >= 4 && !cleanMod.startsWith('#')) {
      mods.push(cleanMod);
    } else if (cleanMod.length >= 4) {
      // Keep readable keyword phrase
      const phrase = sanitizeGameString(
        line.replace(/^\{[^}]+\}/, '').replace(/^[+-]?\d+(?:\.\d+)?%?\s*(to|increased|more)?\s*/i, ''),
        60,
      );
      if (phrase.length >= 4) mods.push(phrase);
    }
  }

  if (rarity.toUpperCase() === 'UNIQUE') {
    rule.status = 'locked_unique';
    rule.lockedUniqueName = titleLine || 'Unique';
    if (baseLine) rule.targetBases = [baseLine];
  } else {
    rule.status = 'wanted';
    const base = baseLine || titleLine;
    if (base) rule.targetBases = [base];
    const dedupedMods = Array.from(new Set(mods)).slice(0, 6);
    rule.mustHaveMods = dedupedMods.slice(0, 3);
    rule.niceToHaveMods = dedupedMods.slice(3, 6);
  }

  return rule;
}

/**
 * Decodes a PoB2 export string (URL-safe Base64 + Zlib) strictly in the browser
 * with streaming zip-bomb protection (<= 128 KB compressed, <= 2 MB decompressed)
 * and strips all <Notes> / free-text fields.
 */
export async function importPob2Code(code: string): Promise<BuildWishlist> {
  const bytes = urlSafeBase64ToBytes(code, 128 * 1024);
  const inflated = await streamingZlibInflate(bytes, 2 * 1024 * 1024);
  const xml = new TextDecoder('utf-8').decode(inflated);

  if (!xml.includes('<PathOfBuilding')) {
    throw new Error('Entpackter Code ist keine gültige Path-of-Building-XML-Struktur.');
  }

  const { ascendancy, items, slotMap } = parsePobXmlItemsAndSlots(xml);
  const slots = createEmptySlotsRecord();

  for (const { slotName, itemId } of slotMap) {
    const mapped = mapPobSlotName(slotName);
    if (!mapped) continue;
    const pobItem = items.get(itemId);
    if (!pobItem) continue;
    slots[mapped] = summarizePobItemIntoSlot(mapped, pobItem.lines);
  }

  return {
    id: `pob2_${Date.now()}`,
    name: `PoB2 Import (${ascendancy})`,
    archetype: ascendancy,
    isPreset: false,
    slots,
    chanceBases: DEFAULT_CHANCE_BASES.map((cb) => ({ ...cb })),
  };
}
