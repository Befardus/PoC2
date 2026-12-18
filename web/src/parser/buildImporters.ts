import { z } from 'zod';
import {
  DEFAULT_CHANCE_BASES,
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
 * description, author, link, notes are intentionally ignored/stripped).
 */
const DotBuildSchema = z.object({
  name: z.string().max(100).optional(),
  ascendancy: z.string().max(60).optional(),
  inventory_slots: z
    .array(
      z.union([
        z.string().max(120),
        z.object({
          slot: z.string().max(50).optional(),
          name: z.string().max(100).optional(),
          base_type: z.string().max(80).optional(),
          baseType: z.string().max(80).optional(),
          unique: z.boolean().optional(),
          rarity: z.string().max(20).optional(),
        }),
      ]),
    )
    .max(40)
    .optional(),
});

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

export function exportWishlistJson(wishlist: BuildWishlist): string {
  const safeCopy = {
    id: sanitizeGameString(wishlist.id, 60),
    name: sanitizeGameString(wishlist.name, 70),
    archetype: sanitizeGameString(wishlist.archetype, 70),
    slots: wishlist.slots,
    chanceBases: wishlist.chanceBases,
  };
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
      const slot = entry.slot ? mapExternalSlotName(entry.slot) : null;
      if (!slot) continue;
      const base = sanitizeGameString(entry.base_type ?? entry.baseType ?? '', 60);
      const itemName = sanitizeGameString(entry.name ?? '', 60);
      const isUnique =
        Boolean(entry.unique) || entry.rarity?.toLowerCase() === 'unique';

      if (isUnique && itemName) {
        slots[slot] = {
          ...slots[slot],
          status: 'locked_unique',
          lockedUniqueName: itemName,
          targetBases: base ? [base] : slots[slot].targetBases,
        };
      } else if (base) {
        slots[slot] = {
          ...slots[slot],
          status: 'wanted',
          targetBases: Array.from(new Set([...slots[slot].targetBases, base])),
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
  let buildName = 'PoB2 Imported Build';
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

    const slotEls = Array.from(doc.querySelectorAll('Items Slot'));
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

  const slotRegex = /<Slot\b[^>]*\bname="([^"]+)"[^>]*\bitemId="([^"]+)"/gi;
  for (const m of xml.matchAll(slotRegex)) {
    const slotName = m[1];
    const itemId = m[2];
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
    const mapped = mapExternalSlotName(slotName);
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
