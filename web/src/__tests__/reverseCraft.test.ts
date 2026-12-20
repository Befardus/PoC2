import { describe, expect, it } from 'vitest';
import { PRESET_WISHLIST_MARKET } from '../data/presets';
import { evaluateItem } from '../engine/evaluator';
import { buildReverseCraftPrompt } from '../export/geminiPromptBuilder';
import { parsePoe2Item } from '../parser/poe2ItemParser';
import type { PriceCatalog } from '../types/poe2';
import {
  CRAFT_OF_EXILE_POE2_BASE_URL,
  buildCraftOfExileUrl,
  prepareCraftOfExileItemText,
} from '../utils/craftOfExileUrlBuilder';

const GOLEM_CHANT_STAFF = `Item Class: Staves
Rarity: Rare
Golem Chant
Rending Staff
--------
Quality: +20% (augmented)
--------
Requires: Level 62, 45 (augmented) Int
--------
Sockets: S S 
--------
Item Level: 82
--------
+1 to Level of all Spell Skills (rune)
25% chance for Spell Skills to fire 2 additional Projectiles (rune)
Bonded: Archon recovery period expires 30% faster (rune)
Bonded: Every Rage also grants 1% increased Spell Damage (rune)
--------
Grants Skill: Level 18 Soulrend
--------
+225 to maximum Mana (fractured)
25% reduced Attribute Requirements (fractured)
45% increased Cast Speed (fractured)
44% increased Decay inflicted (fractured)
+5 to Level of all Chaos Spell Skills
72% more Spell Damage (crafted)
--------
Fractured Item
--------
Note: ~b/o 28 divine`;

describe('Reverse-Crafting Stage 1', () => {
  it('parses Trade2 Golem Chant Rending Staff with listedPrice, runes, multi-fracture, and heuristic P/S', () => {
    const item = parsePoe2Item(GOLEM_CHANT_STAFF, 'paste');

    expect(item.name).toBe('Golem Chant');
    expect(item.baseType).toBe('Rending Staff');
    expect(item.itemClass).toBe('Staves');
    expect(item.itemLevel).toBe(82);
    expect(item.quality).toBe(20);
    expect(item.sockets).toBe(2);
    expect(item.grantedSkills).toEqual(['Level 18 Soulrend']);
    expect(item.runes).toHaveLength(4);
    expect(item.explicits).toHaveLength(6);
    expect(item.explicits.some((m) => m.cleanText === 'Fractured Item')).toBe(false);
    expect(item.listedPrice).toEqual({
      raw: '~b/o 28 divine',
      amount: 28,
      currency: 'divine',
    });
    expect(item.fracturedItem).toBe(true);
    expect(item.parseWarnings.some((w) => w.includes('Trade2-Kopie'))).toBe(true);

    const byText = (fragment: string) =>
      item.explicits.find((m) => m.cleanText.includes(fragment));

    expect(byText('+225 to maximum Mana')?.kind).toBe('prefix');
    expect(byText('+225 to maximum Mana')?.inferredKind).toBe(true);
    expect(byText('+5 to Level of all Chaos Spell Skills')?.kind).toBe('prefix');
    expect(byText('+5 to Level of all Chaos Spell Skills')?.inferredKind).toBe(true);
    expect(byText('72% more Spell Damage')?.kind).toBe('prefix');
    expect(byText('72% more Spell Damage')?.crafted).toBe(true);

    expect(byText('25% reduced Attribute Requirements')?.kind).toBe('suffix');
    expect(byText('45% increased Cast Speed')?.kind).toBe('suffix');
    expect(byText('44% increased Decay inflicted')?.kind).toBe('unknown');
    expect(byText('44% increased Decay inflicted')?.inferredKind).toBeUndefined();

    const ev = evaluateItem(item, {
      stage: 'early_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(ev.audit.fracturedCount).toBe(4);
    expect(ev.audit.hasInferredAffixes).toBe(true);
    expect(ev.audit.prefixCount).toBe(3);
    expect(ev.audit.suffixCount).toBe(2);
    expect(ev.audit.unknownAffixCount).toBe(1);
    expect(ev.audit.forgemarkEligible).toBe(false);
  });

  it('applies class-sensitive heuristic rules and refuses to guess ambiguous rarity mods', () => {
    const amulet = parsePoe2Item(`Item Class: Amulets
Rarity: Rare
Spirit Torc
Solar Amulet
--------
Item Level: 78
--------
+3 to Level of all Spell Skills
25% increased Rarity of Items found`);

    expect(amulet.explicits[0]?.kind).toBe('suffix');
    expect(amulet.explicits[0]?.inferredKind).toBe(true);
    expect(amulet.explicits[1]?.kind).toBe('unknown');
    expect(amulet.explicits[1]?.inferredKind).toBeUndefined();

    const wand = parsePoe2Item(`Item Class: Wands
Rarity: Rare
Storm Finger
Withered Wand
--------
Item Level: 78
--------
+3 to Level of all Spell Skills
20% increased Rarity of Items found`);

    expect(wand.explicits[0]?.kind).toBe('prefix');
    expect(wand.explicits[0]?.inferredKind).toBe(true);
    expect(wand.explicits[1]?.kind).toBe('unknown');
    expect(wand.explicits[1]?.inferredKind).toBeUndefined();
  });

  it('builds Craft of Exile PoE2 URL without Trade2 Note block and falls back on oversized items', () => {
    const cleaned = prepareCraftOfExileItemText(GOLEM_CHANT_STAFF);
    expect(cleaned).not.toContain('Note:');
    expect(cleaned).toContain('Rending Staff');
    expect(cleaned).toContain('Fractured Item');

    const link = buildCraftOfExileUrl(GOLEM_CHANT_STAFF);
    expect(link.truncated).toBe(false);
    expect(link.url.startsWith(`${CRAFT_OF_EXILE_POE2_BASE_URL}&eimport=`)).toBe(true);
    expect(decodeURIComponent(link.url.split('&eimport=')[1]!)).toBe(cleaned);

    const hugeText = `${GOLEM_CHANT_STAFF}\n${'A'.repeat(4000)}`;
    const fallback = buildCraftOfExileUrl(hugeText);
    expect(fallback.truncated).toBe(true);
    expect(fallback.url).toBe(CRAFT_OF_EXILE_POE2_BASE_URL);
    expect(fallback.importText).toContain('Rending Staff');
  });

  it('generates REVERSE_CRAFT prompt with ListedPrice, MultiFractureWarning, Runes, ~PREFIX/~SUFFIX, and upward ROI promotion', () => {
    const item = parsePoe2Item(GOLEM_CHANT_STAFF, 'paste');
    const ev = evaluateItem(item, {
      stage: 'early_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    const catalog: PriceCatalog = {
      Currency: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Divine Orb', chaosEquivalent: 20, divineEquivalent: 1 },
          { name: 'Fracturing Orb', chaosEquivalent: 60, divineEquivalent: 3 },
          { name: "Hinekora's Lock", chaosEquivalent: 400, divineEquivalent: 20 },
        ],
      },
      Runes: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [{ name: 'Greater Iron Rune', chaosEquivalent: 5, divineEquivalent: 0.25 }],
      },
    };

    const prompt = buildReverseCraftPrompt(
      ev,
      {
        stage: 'early_mapping',
        playMode: 'trade',
        wishlist: PRESET_WISHLIST_MARKET,
      },
      catalog,
    );

    expect(prompt).toContain('REVERSE_CRAFT');
    expect(prompt).toContain('mode="reverse_craft_target"');
    expect(prompt).toContain('ListedPrice: ~b/o 28 divine');
    expect(prompt).toContain('MultiFractureWarning: 4x Fractured Mods');
    expect(prompt).toContain('Runes:');
    expect(prompt).toContain('Level 18 Soulrend');
    expect(prompt).toContain('[~PREFIX,FRACTURED]');
    expect(prompt).toContain('[~SUFFIX,FRACTURED]');
    expect(prompt).toContain('roi_tier="endgame_pinnacle"');
    expect(prompt).toContain('promoted_from="early_mapping"');
    expect(prompt).toContain("Hinekora's Lock");
    expect(prompt).toContain('Greater Iron Rune');
    expect(prompt).toContain('beta.craftofexile.com/?game=poe2');
    expect(prompt).not.toContain('App-PreVerdict:');
  });
});
