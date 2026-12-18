import { describe, expect, it } from 'vitest';
import {
  PRESET_WISHLIST_ED_LICH,
  PRESET_WISHLIST_MARKET,
  SAMPLE_ITEMS,
} from '../data/presets';
import { evaluateItem } from '../engine/evaluator';
import { buildSingleItemPrompt } from '../export/geminiPromptBuilder';
import { parsePoe2Item } from '../parser/poe2ItemParser';

describe('PoE2 1.0 Deterministic Rule Engine', () => {
  it('protects Normal Heavy Belt (even low ilvl) as Chance Base instead of vendoring', () => {
    const belt = parsePoe2Item(SAMPLE_ITEMS[2]!.text);
    const ev = evaluateItem(belt, {
      stage: 'endgame_pinnacle',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });

    expect(ev.verdict).toBe('chance_base');
    expect(ev.oneLineReason).toContain('Headhunter');
  });

  it('flags 1.0 Focus 3/3 Prefixes conflict without +1 Spell Skills', () => {
    const focus = parsePoe2Item(SAMPLE_ITEMS[4]!.text);
    const ev = evaluateItem(focus, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_ED_LICH,
    });

    expect(ev.audit.prefixCount).toBe(3);
    expect(ev.audit.openPrefixes).toBe(0);
    expect(ev.audit.ruleWarnings.some((w) => w.includes('1.0 Slot-Conflict'))).toBe(true);
  });

  it('enforces Atziri Disdain Helmet-Lock in ED-Lich wishlist (Market Only)', () => {
    const rareHelmet = parsePoe2Item(`Item Class: Helmets
Rarity: Rare
Mind Crown
Gold Circlet
--------
Energy Shield: 210
--------
Item Level: 81
--------
{ Prefix Modifier "Resplendent" (Tier: 1) — Defences }
+85(80-95) to maximum Energy Shield
{ Suffix Modifier "of the Tempest" (Tier: 1) — Resistance }
+42(40-45)% to Lightning Resistance`);

    const ev = evaluateItem(rareHelmet, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_ED_LICH,
    });

    expect(ev.wishlistMatch.lockedSlotBlocked).toBe('helmet');
    expect(ev.wishlistMatch.lockedUniqueName).toBe("Atziri's Disdain");
    expect(ev.wishlistMatch.matchedSlots).toEqual([]);
  });

  it('matches Ring 1 and Ring 2 wishlist slots and recommends Salvage Bench when Quality/Sockets exist', () => {
    const weakRingWithQuality = parsePoe2Item(`Item Class: Rings
Rarity: Rare
Iron Band
Ruby Ring
--------
Quality: +10% (augmented)
--------
Item Level: 60
--------
{ Suffix Modifier "of Accuracy" (Tier: 6) — Attack }
+45(40-60) to Accuracy Rating`);

    const ev = evaluateItem(weakRingWithQuality, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });

    expect(ev.verdict).toBe('salvage_bench');

    const goodBreachRing = parsePoe2Item(`Item Class: Rings
Rarity: Rare
Void Loop
Breach Ring
--------
Item Level: 81
--------
{ Prefix Modifier "Chaotic" (Tier: 1) — Damage, Chaos }
38(35-40)% increased Chaos Damage
{ Suffix Modifier "of Finesse" (Tier: 1) — Caster, Speed }
23(21-24)% increased Cast Speed`);

    const evRing = evaluateItem(goodBreachRing, {
      stage: 'lategame_mapping',
      playMode: 'ssf',
      wishlist: PRESET_WISHLIST_ED_LICH,
    });

    expect(evRing.wishlistMatch.matchedSlots).toContain('ring1');
    expect(evRing.wishlistMatch.matchedSlots).toContain('ring2');
    expect(evRing.verdict).toBe('craft_candidate');
    expect(evRing.perspective).toBe('SSF Self-Use');
  });

  it('applies 1.0 Jewel 2P/2S tierless rules and adapts across early campaign vs pinnacle stages', () => {
    const jewel = parsePoe2Item(SAMPLE_ITEMS[5]!.text);
    const evJewel = evaluateItem(jewel, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_ED_LICH,
    });

    expect(evJewel.audit.isJewel).toBe(true);
    expect(evJewel.audit.maxPrefixes).toBe(2);
    expect(evJewel.audit.maxSuffixes).toBe(2);
    expect(evJewel.audit.ruleWarnings.some((w) => w.includes('4-Mod-Limit'))).toBe(true);
    expect(evJewel.verdict).toBe('craft_candidate');

    const boots = parsePoe2Item(`Item Class: Boots
Rarity: Magic
Fleet Greaves
--------
Item Level: 22
--------
{ Suffix Modifier "of Speed" (Tier: 4) — Speed }
15(10-15)% increased Movement Speed`);

    const earlyEv = evaluateItem(boots, {
      stage: 'early_campaign',
      playMode: 'ssf',
      wishlist: PRESET_WISHLIST_ED_LICH,
    });
    const pinnacleEv = evaluateItem(boots, {
      stage: 'endgame_pinnacle',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_ED_LICH,
    });

    expect(earlyEv.verdict).toBe('craft_candidate');
    expect(pinnacleEv.verdict).toBe('vendor_disenchant');
  });

  it('rejects T15+ low-tier bricked Magic items, low-tier Rare crossbows, and off-base Wishlist items', () => {
    // 1. Mage's Galvanic Wand of Euphoria (Magic ilvl 80, T8 Spell Damage + T2 Mana Regen)
    const galvanicWand = parsePoe2Item(`Item Class: Wands
Rarity: Magic
Mage's Galvanic Wand of Euphoria
--------
Item Level: 80
--------
Grants Skill: Level 18 Galvanic Field
--------
{ Prefix Modifier "Mage's" (Tier: 8) — Caster, Mana }
20% more Spell Damage / +37(34-37) to maximum Mana
{ Suffix Modifier "of Euphoria" (Tier: 2) — Mana }
94(90-98)% increased Mana Regeneration Rate`);

    const evWand = evaluateItem(galvanicWand, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_ED_LICH,
    });
    expect(evWand.wishlistMatch.matchedSlots).toEqual([]);
    expect(evWand.verdict).toBe('vendor_disenchant');

    // 2. Blood Core Engraved Crossbow (Rare ilvl 80, T6 Phys + T5 Lightning + T1 Dex)
    const crossbow = parsePoe2Item(`Item Class: Crossbows
Rarity: Rare
Blood Core
Engraved Crossbow
--------
Lightning Damage: 6-91 (lightning)
Reload Time: 0.80
--------
Item Level: 80
--------
{ Prefix Modifier "Glinting" (Tier: 6) — Damage, Physical, Attack }
Adds 11(10-16) to 26(18-28) Physical Damage
{ Prefix Modifier "Buzzing" (Tier: 5) — Damage, Elemental, Lightning, Attack }
Adds 6(1-6) to 91(85-112) Lightning Damage
{ Suffix Modifier "of Leech" (Tier: 2) — Life, Attack }
Grants 4 Life per Enemy Hit
{ Suffix Modifier "of the Lynx" (Tier: 1) — Attribute }
+33(31-33) to Dexterity
{ Suffix Modifier "of Ease" (Tier: 4) }
20% reduced Attribute Requirements`);

    const evCrossbow = evaluateItem(crossbow, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_ED_LICH,
    });
    expect(evCrossbow.verdict).toBe('vendor_disenchant');

    // 3. Pain Star Precise Greathammer must NOT match ED-Lich weapon1/weapon2
    const greathammer = parsePoe2Item(`Item Class: Two Hand Maces
Rarity: Rare
Pain Star
Precise Greathammer
--------
Item Level: 80
--------
{ Prefix Modifier "Heavy" (Tier: 6) — Damage, Physical }
45% increased Physical Damage`);

    const evHammer = evaluateItem(greathammer, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_ED_LICH,
    });
    expect(evHammer.wishlistMatch.matchedSlots).toEqual([]);
    expect(evHammer.verdict).toBe('vendor_disenchant');
  });

  it('keeps Currency items (currency_keep) with live stack pricing and slims single-item wishlist context', () => {
    const regalOrb = parsePoe2Item(`Item Class: Stackable Currency
Rarity: Currency
Regal Orb
--------
Stack Size: 14/20
--------
Upgrades a Magic item to a Rare item, adding 1 modifier`);

    const evCurrency = evaluateItem(regalOrb, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_ED_LICH,
      prices: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [{ name: 'Regal Orb', chaosEquivalent: 0.08 }],
      },
    });

    expect(evCurrency.verdict).toBe('currency_keep');
    expect(evCurrency.oneLineReason).toContain('14x');
    expect(evCurrency.oneLineReason).toContain('1.12c');

    const wand = parsePoe2Item(`Item Class: Wands
Rarity: Magic
Mage's Galvanic Wand of Euphoria
--------
Item Level: 80
--------
{ Prefix Modifier "Mage's" (Tier: 3) — Caster, Mana }
20(19-21)% more Spell Damage / +37(34-37) to maximum Mana`);

    const evWand = evaluateItem(wand, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_ED_LICH,
    });
    const prompt = buildSingleItemPrompt(evWand, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_ED_LICH,
    });

    expect(prompt).toContain('- weapon1');
    expect(prompt).not.toContain('- boots');
    expect(prompt).not.toContain('- belt');
  });
});
