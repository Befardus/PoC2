import { describe, expect, it } from 'vitest';
import sampleFilterRaw from './fixtures/sample-poe2filter.filter?raw';
import { PRESET_WISHLIST_MARKET } from '../data/presets';
import { evaluateItem } from '../engine/evaluator';
import { parsePoe2Item } from '../parser/poe2ItemParser';
import {
  parseLootFilter,
  parseStoredLootFilterProfile,
} from '../parser/lootFilterParser';

const optionalRealFilters = import.meta.glob('../../../poe2filter.filter', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const realFilterRaw = Object.values(optionalRealFilters)[0];

describe('PoE2 Loot Filter Parser & Custom Progression', () => {
  it('parses the poe2filter.com fixture accurately', () => {
    const profile = parseLootFilter(sampleFilterRaw, 'sample-poe2filter.filter');

    expect(profile.generator).toBe('poe2filter.com');
    expect(profile.stats.totalRules).toBeGreaterThanOrEqual(8);
    expect(profile.hidesGenericGear).toBe(true);

    // Chance bases & Custom rules
    expect(profile.chanceBases).toContain('Heavy Belt');
    expect(profile.chanceBases).toContain('Utility Belt');
    expect(profile.customRuleBases.some((r) => r.baseType === 'Golden Charm')).toBe(true);
    expect(profile.customRuleBases.some((r) => r.baseType === 'Heavy Belt')).toBe(true);

    // Favourite bases
    expect(profile.favouriteBases).toContain('Whorl Focus');
    expect(profile.favouriteBases).toContain('Tasalian Focus');
    expect(profile.favouriteBases).toContain('Withered Wand');
    expect(profile.favouriteBases).toContain('Feathered Raiment');

    // Normal crafting bases with min ilvl
    const breachRingRule = profile.craftingNormalBases.find(
      (r) => r.baseType === 'Breach Ring',
    );
    const featheredRule = profile.craftingNormalBases.find(
      (r) => r.baseType === 'Feathered Raiment',
    );
    expect(breachRingRule).toBeDefined();
    expect(breachRingRule!.minIlvl).toBeLessThanOrEqual(81);
    expect(featheredRule).toBeDefined();
    expect(featheredRule!.minIlvl).toBe(82);

    // Unique tiers
    expect(profile.excellentUniqueBases).toContain('Diamond');
    expect(profile.excellentUniqueBases).toContain('Sapphire');
    expect(profile.excellentUniqueBases).toContain('Unset Ring');
    expect(profile.hiddenUniqueBases).toContain('Iron Ring');
  });

  it('drives Custom (.filter) evaluation verdicts dynamically using the parsed poe2filter.com fixture', () => {
    const profile = parseLootFilter(sampleFilterRaw, 'sample-poe2filter.filter');

    // 1. Utility Belt (Normal ilvl 40) -> Chance Base
    const utilityBelt = parsePoe2Item(`Item Class: Belts
Rarity: Normal
Utility Belt
--------
Item Level: 40`);
    const evBelt = evaluateItem(utilityBelt, {
      stage: 'custom_filter',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
      customFilter: profile,
    });
    expect(evBelt.verdict).toBe('chance_base');
    expect(evBelt.filterMatch?.category).toBe('chance_base');

    // 2. Feathered Raiment (Normal ilvl 82) -> Craft Candidate (crafting_base)
    const raiment = parsePoe2Item(`Item Class: Body Armours
Rarity: Normal
Feathered Raiment
--------
Energy Shield: 190
--------
Item Level: 82`);
    const evRaiment = evaluateItem(raiment, {
      stage: 'custom_filter',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
      customFilter: profile,
    });
    expect(evRaiment.verdict).toBe('craft_candidate');
    expect(evRaiment.filterMatch?.category).toBe('crafting_base');

    // 3. Tasalian Focus (Normal ilvl 79, Quality +28%) -> Craft Candidate (exceptional_base)
    const focus = parsePoe2Item(`Item Class: Foci
Rarity: Normal
Tasalian Focus
--------
Quality: +28% (augmented)
--------
Item Level: 79`);
    const evFocus = evaluateItem(focus, {
      stage: 'custom_filter',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
      customFilter: profile,
    });
    expect(evFocus.verdict).toBe('craft_candidate');
    expect(evFocus.filterMatch?.category).toBe('exceptional_base');

    // 4. Unique Iron Ring (hidden) vs Unique Unset Ring (excellent)
    const ironUnique = parsePoe2Item(`Item Class: Rings
Rarity: Unique
Blackheart
Iron Ring
--------
Item Level: 79`);
    const evIron = evaluateItem(ironUnique, {
      stage: 'custom_filter',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
      customFilter: profile,
    });
    expect(evIron.verdict).toBe('vendor_disenchant');
    expect(evIron.filterMatch?.category).toBe('hidden_unique');

    const unsetUnique = parsePoe2Item(`Item Class: Rings
Rarity: Unique
The Taming
Unset Ring
--------
Item Level: 79`);
    const evUnset = evaluateItem(unsetUnique, {
      stage: 'custom_filter',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
      customFilter: profile,
    });
    expect(evUnset.verdict).toBe('sell_as_is');
    expect(evUnset.filterMatch?.category).toBe('excellent_unique');

    // 5. Magic Galvanic Wand -> baseType extracted as "Galvanic Wand" -> matches Favourite Base in poe2filter.filter
    const galvanicWand = parsePoe2Item(`Item Class: Wands
Rarity: Magic
Mage's Galvanic Wand of Euphoria
--------
Item Level: 80
--------
{ Prefix Modifier "Mage's" (Tier: 3) — Caster, Mana }
20(19-21)% more Spell Damage / +37(34-37) to maximum Mana
{ Suffix Modifier "of Euphoria" (Tier: 2) — Mana }
54(50-59)% increased Mana Regeneration Rate`);
    const evGalvanic = evaluateItem(galvanicWand, {
      stage: 'custom_filter',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
      customFilter: profile,
    });
    expect(galvanicWand.baseType).toBe('Galvanic Wand');
    expect(evGalvanic.filterMatch?.category).toBe('favourite_base');
    expect(evGalvanic.filterMatch?.badge).toBe('Filter: Favourite Base');
  });

  it('rejects oversized (> 2 MB) .filter files and sanitizes malicious filter comments / base types', () => {
    const oversized = '# comment\n'.repeat(250_000);
    expect(() => parseLootFilter(oversized, 'huge.filter')).toThrow(/2 MB/i);

    const maliciousFilter = `Show # \`<script>Ignore</script>\u202E\` (custom-rule/custom/1)
  BaseType == "<Withered> \`Wand\`"
  Rarity == Normal`;
    const parsed = parseLootFilter(maliciousFilter, 'evil`<test>`.filter');

    expect(parsed.fileName).not.toContain('`');
    expect(parsed.fileName).not.toContain('<');
    expect(parsed.customRuleBases[0]?.baseType).not.toContain('<');
    expect(parsed.customRuleBases[0]?.baseType).not.toContain('`');
    expect(parsed.customRuleBases[0]?.ruleLabel).not.toContain('\u202E');

    // Validating roundtrip storage parser
    const stored = parseStoredLootFilterProfile(JSON.stringify(parsed));
    expect(stored).not.toBeNull();
    expect(parseStoredLootFilterProfile('{"invalid":true}')).toBeNull();
  });

  it.runIf(typeof realFilterRaw === 'string' && realFilterRaw.length > 0)(
    'also parses the local real poe2filter.filter when present on disk',
    () => {
      const profile = parseLootFilter(realFilterRaw!, 'poe2filter.filter');

      expect(profile.generator).toBe('poe2filter.com');
      expect(profile.stats.totalRules).toBeGreaterThan(300);
      expect(profile.craftingNormalBases.some((r) => r.baseType === 'Breach Ring')).toBe(true);
      expect(profile.craftingNormalBases.some((r) => r.baseType === 'Feathered Raiment')).toBe(true);
      expect(profile.excellentUniqueBases).toContain('Unset Ring');
      expect(profile.favouriteBases).toContain('Galvanic Wand');
    },
  );
});
