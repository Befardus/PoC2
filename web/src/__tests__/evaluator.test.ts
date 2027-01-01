import { describe, expect, it } from 'vitest';
import {
  PRESET_WISHLISTS,
  PRESET_WISHLIST_MARKET,
  SAMPLE_ITEMS,
} from '../data/presets';
import { TEST_WISHLIST_CHAOS_CASTER } from './fixtures/testWishlist';
import { evaluateItem, mapItemClassToSlots } from '../engine/evaluator';
import { buildSingleItemPrompt, resolvePromptRoiTier } from '../export/geminiPromptBuilder';
import { SKILL_SYSTEM_PROMPT } from '../data/skillBundle';
import type { PriceCatalog } from '../types/poe2';
import { parseLootFilter } from '../parser/lootFilterParser';
import { parsePoe2Item } from '../parser/poe2ItemParser';
import { buildTrade2SearchUrl } from '../utils/trade2UrlBuilder';
import sampleFilterRaw from './fixtures/sample-poe2filter.filter?raw';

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
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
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
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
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
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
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
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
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
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
    });
    const pinnacleEv = evaluateItem(boots, {
      stage: 'endgame_pinnacle',
      playMode: 'trade',
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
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
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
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
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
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
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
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
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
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
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
    });
    const prompt = buildSingleItemPrompt(evWand, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
    });

    expect(prompt).toContain('- weapon1');
    expect(prompt).not.toContain('- boots');
    expect(prompt).not.toContain('- belt');
  });

  it('ships only Market Only preset publicly and evaluates Tablets & Waystones as Map-Material / Chase-Craft (never vendor)', () => {
    expect(PRESET_WISHLISTS).toHaveLength(1);
    expect(PRESET_WISHLISTS[0]?.id).toBe('market-only');

    // 1. Magic Tablet without chase mods -> self_use_stash (never vendor_disenchant)
    const plainTablet = parsePoe2Item(`Item Class: Tablet
Rarity: Magic
Bountiful Expedition Tablet of Preservation
--------
Uses Remaining: 10
--------
Item Level: 80
--------
18% increased Monster Pack Size`);
    // wait: Pack Size is a juice mod, so test truly off-mod magic tablet first:
    const neutralTablet = parsePoe2Item(`Item Class: Tablet
Rarity: Magic
Chilled Expedition Tablet of Duration
--------
Uses Remaining: 10
--------
Item Level: 80
--------
Expedition Monsters deal 15% more Cold Damage`);
    expect(neutralTablet.mapMeta?.usesRemaining).toBe(10);
    const evNeutral = evaluateItem(neutralTablet, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(evNeutral.verdict).toBe('self_use_stash');
    expect(evNeutral.verdict).not.toBe('vendor_disenchant');

    // 2. Magic Tablet with Chase mod -> craft_candidate; Rare Chase Tablet -> sell_as_is
    const chaseMagicTablet = parsePoe2Item(`Item Class: Tablet
Rarity: Magic
Precursor Tablet
--------
Uses Remaining: 10
--------
Item Level: 80
--------
{ Suffix Modifier "of Modifiers" }
Rare Monsters in your Maps have 1 additional Modifier`);
    const evChaseMagic = evaluateItem(chaseMagicTablet, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(evChaseMagic.verdict).toBe('craft_candidate');
    expect(evChaseMagic.tradeFilter?.mods.length).toBeGreaterThanOrEqual(1);

    const chaseRareTablet = parsePoe2Item(`Item Class: Tablet
Rarity: Rare
Blighted Tablet
Ritual Precursor Tablet
--------
Uses Remaining: 10
--------
Item Level: 81
--------
Rerolling Favours an additional time
14% increased Quantity of Items found in your Maps`);
    const evChaseRare = evaluateItem(chaseRareTablet, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(evChaseRare.verdict).toBe('sell_as_is');
    expect(plainTablet.mapMeta?.usesRemaining).toBe(10);

    // 3. T15 Rare Waystone with Quantity + Rare +1 Modifier -> sell_as_is (4+ mods) or craft_candidate
    const goodWaystone = parsePoe2Item(`Item Class: Waystones
Rarity: Rare
Dreaded Bastion
Waystone (Tier 15)
--------
Waystone Tier: 15
Item Quantity: +18% (augmented)
--------
Item Level: 79
--------
18% increased Quantity of Items found in Area
95% increased Rarity of Items found in Area
Rare Monsters in Area have 1 additional Modifier
Monsters deal 25% extra Cold Damage`);
    expect(goodWaystone.mapMeta?.waystoneTier).toBe(15);
    const evWaystone = evaluateItem(goodWaystone, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(evWaystone.verdict).toBe('sell_as_is');
  });

  it('blocks Rare Boots without Movement Speed from craft_candidate and flags missing MS in Kill-Switch', () => {
    const noMsBoots = parsePoe2Item(`Item Class: Boots
Rarity: Rare
Spirit Road
Bound Sandals
--------
Energy Shield: 220 (augmented)
--------
Requires: Level 65, 86 Int
--------
Item Level: 80
--------
{ Prefix Modifier "Cerulean" (Tier: 5) — Mana }
+60(55-64) to maximum Mana
{ Prefix Modifier "Pulsing" (Tier: 2) — Energy Shield }
+44(42-47) to maximum Energy Shield
{ Prefix Modifier "Unassailable" (Tier: 1) — Energy Shield }
96(92-100)% increased Energy Shield
{ Suffix Modifier "of Fluidity" (Tier: 4) — Elemental, Cold, Ailment }
41(41-45)% reduced Chill Duration on you
{ Suffix Modifier "of the Ice" (Tier: 2) — Elemental, Cold, Resistance }
+40(36-40)% to Cold Resistance
{ Suffix Modifier "of the Volcano" (Tier: 3) — Elemental, Fire, Resistance }
+31(31-35)% to Fire Resistance`);

    const evNoMs = evaluateItem(noMsBoots, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });

    expect(evNoMs.verdict).toBe('vendor_disenchant');
    expect(evNoMs.audit.ruleWarnings.some((w) => w.includes('Movement Speed'))).toBe(true);
    expect(evNoMs.craftingGuidance.killSwitch).toContain('Movement Speed');

    const goodMsBoots = parsePoe2Item(`Item Class: Boots
Rarity: Rare
Storm Stride
Bound Sandals
--------
Energy Shield: 210 (augmented)
--------
Item Level: 82
--------
{ Prefix Modifier "Cheetah's" (Tier: 2) — Speed }
30(30-30)% increased Movement Speed
{ Prefix Modifier "Pulsing" (Tier: 2) — Energy Shield }
+44(42-47) to maximum Energy Shield
{ Suffix Modifier "of the Ice" (Tier: 2) — Elemental, Cold, Resistance }
+38(36-40)% to Cold Resistance`);

    const evGoodMs = evaluateItem(goodMsBoots, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });

    expect(evGoodMs.verdict).toBe('craft_candidate');
  });

  it('blocks Rare Caster Wands and Attack Weapons missing headline mods while preserving Quarterstaff classification', () => {
    const noSkillsWand = parsePoe2Item(`Item Class: Wands
Rarity: Rare
Hollow Branch
Withered Wand
--------
Item Level: 81
--------
{ Prefix Modifier "Runic" (Tier: 2) — Damage, Caster }
78(70-84)% more Spell Damage
{ Prefix Modifier "Cerulean" (Tier: 2) — Mana }
+110(100-119) to maximum Mana
{ Prefix Modifier "Pernicious" (Tier: 2) — Damage, Elemental, Cold }
Gain 28(25-30)% of Damage as Extra Cold Damage
{ Suffix Modifier "of Finesse" (Tier: 2) — Caster, Speed }
23(21-25)% increased Cast Speed`);

    const evWand = evaluateItem(noSkillsWand, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });

    expect(evWand.verdict).not.toBe('craft_candidate');
    expect(evWand.craftingGuidance.killSwitch).toContain('+Level of Spell/Elemental/Chaos Skills');

    const weakQuarterstaff = parsePoe2Item(`Item Class: Quarterstaves
Rarity: Rare
Dull Pole
Gothic Quarterstaff
--------
Item Level: 81
--------
{ Prefix Modifier "Heavy" (Tier: 6) — Damage, Physical }
45(40-54)% increased Physical Damage
{ Suffix Modifier "of the Fox" (Tier: 2) — Attribute }
+28(25-30) to Dexterity
{ Suffix Modifier "of Ease" (Tier: 3) }
20% reduced Attribute Requirements`);

    const evWeakQstaff = evaluateItem(weakQuarterstaff, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });

    expect(evWeakQstaff.verdict).not.toBe('craft_candidate');
    expect(evWeakQstaff.audit.ruleWarnings.some((w) => w.includes('+Spell Skills'))).toBe(false);
    expect(evWeakQstaff.audit.ruleWarnings.some((w) => w.includes('Melee/Projectile/Attack'))).toBe(true);
    expect(evWeakQstaff.craftingGuidance.killSwitch).toContain('Weder +Skills noch starker lokaler Schaden');

    const strongQuarterstaff = parsePoe2Item(`Item Class: Quarterstaves
Rarity: Rare
Tempest Spire
Gothic Quarterstaff
--------
Item Level: 82
--------
{ Prefix Modifier "Tyrannical" (Tier: 2) — Damage, Physical }
145(135-154)% increased Physical Damage
{ Prefix Modifier "Tempered" (Tier: 2) — Damage, Physical, Attack }
Adds 24(20-26) to 42(38-46) Physical Damage
{ Suffix Modifier "of Celebration" (Tier: 2) — Attack, Speed }
22(20-24)% increased Attack Speed`);

    const evStrongQstaff = evaluateItem(strongQuarterstaff, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });

    expect(evStrongQstaff.verdict).toBe('craft_candidate');
  });

  it('scores Beast Nail Ruby Ring as craft_candidate under lategame_mapping and custom_filter without blaming filter highlight', () => {
    const beastNail = parsePoe2Item(`Item Class: Rings
Rarity: Rare
Beast Nail
Ruby Ring
--------
Item Level: 81
--------
{ Implicit Modifier }
+28(20-30)% to Fire Resistance
--------
{ Prefix Modifier "Chilled" (Tier: 2) — Damage, Elemental, Cold }
29(29-34)% increased Cold Damage
{ Prefix Modifier "Blurred" (Tier: 3) — Evasion }
+160(142-174) to Evasion Rating
{ Prefix Modifier "Prime" (Tier: 1) — Life }
+135(120-139) to maximum Life
{ Suffix Modifier "of the Titan" (Tier: 1) — Attribute }
+33(31-33) to Strength`);

    const evLategame = evaluateItem(beastNail, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
    });

    expect(evLategame.verdict).toBe('craft_candidate');
    const modTexts = evLategame.tradeFilter?.mods.map((m) => m.text) ?? [];
    expect(modTexts).toContain('29% increased Cold Damage');
    expect(modTexts).toContain('+135 to maximum Life');
    expect(modTexts).toContain('+33 to Strength');
    expect(evLategame.tradeFilter?.fluffModsIgnored).toContain('+160 to Evasion Rating');
    expect(evLategame.tradeFilter?.fluffModsIgnored).not.toContain('29% increased Cold Damage');

    const profile = parseLootFilter(sampleFilterRaw, 'poe2filter.filter');
    const evCustom = evaluateItem(beastNail, {
      stage: 'custom_filter',
      playMode: 'trade',
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
      customFilter: profile,
    });

    expect(evCustom.verdict).toBe('craft_candidate');
    expect(evCustom.oneLineReason).not.toContain('nicht in den Show-Listen hervorgehoben');
    expect(evCustom.detailedReasons.some((r) => r.includes('nicht in den Show-Listen hervorgehoben'))).toBe(true);
  });

  it('recognizes a double-T1 Rare ring base with 2 open suffixes as craft_candidate even without a damage mod', () => {
    const doubleT1Ring = parsePoe2Item(`Item Class: Rings
Rarity: Rare
Grim Band
Ruby Ring
--------
Item Level: 81
--------
{ Implicit Modifier }
+26(20-30)% to Fire Resistance
--------
{ Prefix Modifier "Blurred" (Tier: 3) — Evasion }
+155(142-174) to Evasion Rating
{ Prefix Modifier "Acclaimed" (Tier: 4) — Attack }
+110(90-120) to Accuracy Rating
{ Prefix Modifier "Prime" (Tier: 1) — Life }
+135(120-139) to maximum Life
{ Suffix Modifier "of the Titan" (Tier: 1) — Attribute }
+33(31-33) to Strength`);

    const ev = evaluateItem(doubleT1Ring, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });

    expect(ev.verdict).toBe('craft_candidate');
    expect(ev.oneLineReason).toContain('Doppel-T1 Basis');
  });

  it('does not upgrade a 1-mod trash ring solely due to a strong jewellery implicit', () => {
    const oneModRing = parsePoe2Item(`Item Class: Rings
Rarity: Rare
Dull Band
Ruby Ring
--------
Item Level: 81
--------
{ Implicit Modifier }
+28(20-30)% to Fire Resistance
--------
{ Prefix Modifier "Prime" (Tier: 1) — Life }
+135(120-139) to maximum Life
{ Prefix Modifier "Acclaimed" (Tier: 6) — Attack }
+40(30-50) to Accuracy Rating
{ Suffix Modifier "of Ease" (Tier: 5) }
15% reduced Attribute Requirements`);

    const ev = evaluateItem(oneModRing, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });

    expect(ev.verdict).toBe('vendor_disenchant');
  });

  it('recognizes Gain % Damage as Extra and Critical Damage Bonus in tradeFilter suggestions', () => {
    const amulet = parsePoe2Item(`Item Class: Amulets
Rarity: Rare
Viper Talisman
Azure Amulet
--------
Item Level: 82
--------
{ Prefix Modifier "Pernicious" (Tier: 2) — Damage, Elemental, Cold }
Gain 26(22-28)% of Damage as Extra Cold Damage
{ Suffix Modifier "of Destruction" (Tier: 2) — Critical }
34(30-38)% increased Critical Damage Bonus
{ Suffix Modifier "of the Ice" (Tier: 2) — Elemental, Cold, Resistance }
+38(36-40)% to Cold Resistance`);

    const ev = evaluateItem(amulet, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });

    const modTexts = ev.tradeFilter?.mods.map((m) => m.text) ?? [];
    expect(modTexts).toContain('Gain 26% of Damage as Extra Cold Damage');
    expect(modTexts).toContain('34% increased Critical Damage Bonus');
    expect(ev.tradeFilter?.fluffModsIgnored).not.toContain('Gain 26% of Damage as Extra Cold Damage');
    expect(ev.tradeFilter?.fluffModsIgnored).not.toContain('34% increased Critical Damage Bonus');
  });

  it('promotes ROI tier upward for high-end crafting materials without ever downgrading', () => {
    const sampleCatalog: PriceCatalog = {
      Currency: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Divine Orb', chaosEquivalent: 20, divineEquivalent: 1 },
          { name: 'Chaos Orb', chaosEquivalent: 1, divineEquivalent: 0.05 },
          { name: 'Exalted Orb', chaosEquivalent: 0.07, divineEquivalent: 0.0035 },
          { name: 'Perfect Exalted Orb', chaosEquivalent: 34, divineEquivalent: 1.7 },
          { name: "Hinekora's Lock", chaosEquivalent: 6900, divineEquivalent: 345 },
        ],
      },
      Ritual: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Omen of Light', chaosEquivalent: 236, divineEquivalent: 11.8 },
          { name: 'Omen of the Blackblooded', chaosEquivalent: 0.72, divineEquivalent: 0.036 },
          { name: 'Omen of Sanctification', chaosEquivalent: 7.56, divineEquivalent: 0.378 },
        ],
      },
      Abyss: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Preserved Collarbone', chaosEquivalent: 4.2, divineEquivalent: 0.21 },
          { name: 'Ancient Collarbone', chaosEquivalent: 33.2, divineEquivalent: 1.66 },
        ],
      },
      Forgemarks: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Eternal Gold', chaosEquivalent: 76.2, divineEquivalent: 3.81 },
          { name: 'Bloodvial of Rithva', chaosEquivalent: 1.26, divineEquivalent: 0.063 },
        ],
      },
      Verisium: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Celestial Alloy', chaosEquivalent: 8.56, divineEquivalent: 0.428 },
          { name: 'Swift Alloy', chaosEquivalent: 0.2, divineEquivalent: 0.01 },
        ],
      },
    };

    const beastNail = parsePoe2Item(`Item Class: Rings
Rarity: Rare
Beast Nail
Ruby Ring
--------
Item Level: 81
--------
{ Implicit Modifier }
+28(20-30)% to Fire Resistance
--------
{ Prefix Modifier "Chilled" (Tier: 2) — Damage, Elemental, Cold }
29(29-34)% increased Cold Damage
{ Prefix Modifier "Blurred" (Tier: 3) — Evasion }
+160(142-174) to Evasion Rating
{ Prefix Modifier "Prime" (Tier: 1) — Life }
+135(120-139) to maximum Life
{ Suffix Modifier "of the Titan" (Tier: 1) — Attribute }
+33(31-33) to Strength`);

    const lategameCtx = {
      stage: 'lategame_mapping' as const,
      playMode: 'trade' as const,
      wishlist: PRESET_WISHLIST_MARKET,
    };
    const evBeast = evaluateItem(beastNail, lategameCtx);
    const roiBeast = resolvePromptRoiTier(lategameCtx, [evBeast]);
    expect(roiBeast.effectiveRoiTier).toBe('endgame_pinnacle');
    expect(roiBeast.promotedReason).not.toBeNull();

    const prompt = buildSingleItemPrompt(evBeast, lategameCtx, sampleCatalog);
    expect(prompt).toContain('roi_tier="endgame_pinnacle"');
    expect(prompt).toContain('promoted_from="lategame_mapping"');
    expect(prompt).toContain('Omen of the Blackblooded');
    expect(prompt).toContain('Omen of Light');
    expect(prompt).toContain('Ancient Collarbone');
    expect(prompt).toContain('Eternal Gold');
    expect(prompt).toContain('Celestial Alloy');
    expect(prompt).toContain("Hinekora's Lock");

    // Never downgrade from endgame_pinnacle even for a low-level item
    const lowItem = parsePoe2Item(`Item Class: Rings
Rarity: Magic
Iron Ring
--------
Item Level: 12
--------
{ Prefix Modifier "Hale" (Tier: 9) — Life }
+12(10-15) to maximum Life`);
    const pinnacleCtx = {
      stage: 'endgame_pinnacle' as const,
      playMode: 'trade' as const,
      wishlist: PRESET_WISHLIST_MARKET,
    };
    const evLow = evaluateItem(lowItem, pinnacleCtx);
    expect(resolvePromptRoiTier(pinnacleCtx, [evLow]).effectiveRoiTier).toBe('endgame_pinnacle');

    // Campaign filter + ilvl 30 item stays at early_campaign without Pinnacle omens
    const campaignItem = parsePoe2Item(`Item Class: Rings
Rarity: Rare
Oak Band
Iron Ring
--------
Item Level: 30
--------
{ Prefix Modifier "Healthy" (Tier: 6) — Life }
+35(30-39) to maximum Life`);
    const campaignCtx = {
      stage: 'early_campaign' as const,
      playMode: 'trade' as const,
      wishlist: PRESET_WISHLIST_MARKET,
    };
    const evCampaign = evaluateItem(campaignItem, campaignCtx);
    expect(resolvePromptRoiTier(campaignCtx, [evCampaign]).effectiveRoiTier).toBe('early_campaign');
    const campaignPrompt = buildSingleItemPrompt(evCampaign, campaignCtx, sampleCatalog);
    expect(campaignPrompt).not.toContain("Hinekora's Lock");
    expect(campaignPrompt).not.toContain('Omen of the Blackblooded');
  });

  it('builds verified PoE2 Trade2 search URLs with Instant Buyout (securable) and exact explicit stat IDs', () => {
    const beastNail = parsePoe2Item(`Item Class: Rings
Rarity: Rare
Beast Nail
Ruby Ring
--------
Item Level: 81
--------
{ Implicit Modifier }
+28(20-30)% to Fire Resistance
--------
{ Prefix Modifier "Chilled" (Tier: 2) — Damage, Elemental, Cold }
29(29-34)% increased Cold Damage
{ Prefix Modifier "Blurred" (Tier: 3) — Evasion }
+160(142-174) to Evasion Rating
{ Prefix Modifier "Prime" (Tier: 1) — Life }
+135(120-139) to maximum Life
{ Suffix Modifier "of the Titan" (Tier: 1) — Attribute }
+33(31-33) to Strength`);

    const ev = evaluateItem(beastNail, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });

    const link = buildTrade2SearchUrl({
      evaluation: ev,
      league: 'Hardcore Conquerors of Wraeclast',
      selectedModIndices: [0, 1, 2],
    });

    expect(link.selectedModCount).toBe(3);
    expect(link.matchedModCount).toBe(3);
    expect(link.url).toContain(
      'https://www.pathofexile.com/trade2/search/poe2/HC%20Conquerors%20of%20Wraeclast?q=',
    );

    const parsed = JSON.parse(decodeURIComponent(link.url.split('?q=')[1]!)) as {
      query: {
        status: { option: string };
        filters: { type_filters: { filters: { category: { option: string }; ilvl: { min: number } } } };
        stats: Array<{ type: string; filters: Array<{ id: string; value?: { min: number } }> }>;
      };
    };

    expect(parsed.query.status.option).toBe('securable');
    expect(parsed.query.filters.type_filters.filters.category.option).toBe('accessory.ring');
    expect(parsed.query.filters.type_filters.filters.ilvl.min).toBe(81);

    const byId = new Map(parsed.query.stats[0]!.filters.map((f) => [f.id, f.value?.min]));
    expect(byId.get('explicit.stat_3299347043')).toBe(108); // +135 Life * 0.8
    expect(byId.get('explicit.stat_4080418644')).toBe(26); // +33 Str * 0.8
    expect(byId.get('explicit.stat_3291658075')).toBe(23); // 29% Cold * 0.8

    const availableLink = buildTrade2SearchUrl({
      evaluation: ev,
      league: 'Conquerors of Wraeclast',
      selectedModIndices: [0, 1],
      statusOption: 'available',
    });
    const parsedAvailable = JSON.parse(
      decodeURIComponent(availableLink.url.split('?q=')[1]!),
    ) as {
      query: {
        status: { option: string };
        stats: Array<{ filters: Array<{ id: string }> }>;
      };
    };
    expect(availableLink.matchedModCount).toBe(2);
    expect(parsedAvailable.query.status.option).toBe('available');
    expect(parsedAvailable.query.stats[0]!.filters).toHaveLength(2);
  });

  it('classifies Focus as Armour for Forgemarks/Desecrate and hides Base Forgemarks above ilvl 64', () => {
    const catalog: PriceCatalog = {
      Currency: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Divine Orb', chaosEquivalent: 20, divineEquivalent: 1 },
          { name: 'Chaos Orb', chaosEquivalent: 1, divineEquivalent: 0.05 },
          { name: "Vaal Arcanist's Infuser", chaosEquivalent: 10, divineEquivalent: 0.5 },
          { name: "Vaal Armourer's Infuser", chaosEquivalent: 10, divineEquivalent: 0.5 },
        ],
      },
      Abyss: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Preserved Jawbone', chaosEquivalent: 4, divineEquivalent: 0.2 },
          { name: 'Preserved Rib', chaosEquivalent: 5, divineEquivalent: 0.25 },
          { name: 'Ancient Rib', chaosEquivalent: 30, divineEquivalent: 1.5 },
        ],
      },
      Forgemarks: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Sanguar Resin', chaosEquivalent: 2, divineEquivalent: 0.1 },
          { name: 'Sanguar Thread', chaosEquivalent: 2, divineEquivalent: 0.1 },
          { name: 'Crimson Iron', chaosEquivalent: 1, divineEquivalent: 0.05 },
          { name: 'Sanguine Iron', chaosEquivalent: 8, divineEquivalent: 0.4 },
          { name: 'Sovereign Iron', chaosEquivalent: 40, divineEquivalent: 2 },
          { name: 'Bloodvial of Komaki', chaosEquivalent: 5, divineEquivalent: 0.25 },
          { name: 'Scarlet Hide', chaosEquivalent: 1, divineEquivalent: 0.05 },
          { name: 'Incurable Hide', chaosEquivalent: 8, divineEquivalent: 0.4 },
          { name: 'Undying Hide', chaosEquivalent: 40, divineEquivalent: 2 },
          { name: 'Bloodvial of Eldra', chaosEquivalent: 5, divineEquivalent: 0.25 },
        ],
      },
    };

    const focus = parsePoe2Item(SAMPLE_ITEMS[4]!.text); // Druidic Focus ilvl 81
    const focusCtx = {
      stage: 'lategame_mapping' as const,
      playMode: 'trade' as const,
      wishlist: TEST_WISHLIST_CHAOS_CASTER,
    };
    const evFocus = evaluateItem(focus, focusCtx);
    const focusPrompt = buildSingleItemPrompt(evFocus, focusCtx, catalog);

    expect(focusPrompt).toContain('Incurable Hide');
    expect(focusPrompt).toContain('Undying Hide');
    expect(focusPrompt).toContain('Bloodvial of Eldra');
    expect(focusPrompt).toContain('Preserved Rib');
    expect(focusPrompt).toContain('Ancient Rib');
    expect(focusPrompt).not.toContain('Crimson Iron');
    expect(focusPrompt).not.toContain('Sanguine Iron');
    expect(focusPrompt).not.toContain('Sovereign Iron');
    expect(focusPrompt).not.toContain('Bloodvial of Komaki');
    expect(focusPrompt).not.toContain('Scarlet Hide');
    expect(focusPrompt).not.toContain('Preserved Jawbone');
    // Pinnacle promoted Focus keeps Arcanist's Infuser as well
    expect(focusPrompt).toContain("Vaal Arcanist's Infuser");

    // Weapon ilvl 60 includes Crimson Iron; ilvl 81 excludes Crimson Iron
    const wand60 = parsePoe2Item(`Item Class: Wands
Rarity: Rare
Low Branch
Withered Wand
--------
Item Level: 60
--------
{ Prefix Modifier "Occultist's" (Tier: 2) — Caster }
+3 to Level of all Chaos Spell Skills`);
    const earlyMapCtx = {
      stage: 'early_mapping' as const,
      playMode: 'trade' as const,
      wishlist: PRESET_WISHLIST_MARKET,
    };
    const wand60Prompt = buildSingleItemPrompt(
      evaluateItem(wand60, earlyMapCtx),
      earlyMapCtx,
      catalog,
    );
    expect(wand60Prompt).toContain('Crimson Iron');

    const wand81 = parsePoe2Item(SAMPLE_ITEMS[3]!.text); // Withered Wand ilvl 82
    const wand81Prompt = buildSingleItemPrompt(
      evaluateItem(wand81, focusCtx),
      focusCtx,
      catalog,
    );
    expect(wand81Prompt).not.toContain('Crimson Iron');
    expect(wand81Prompt).toContain('Sovereign Iron');
  });

  it('gives 0-Omen side guarantee on 3/3 Suffix Rare and warns on 6/6 full Desecration', () => {
    const threeSuffixRare = parsePoe2Item(`Item Class: Rings
Rarity: Rare
Storm Coil
Ruby Ring
--------
Item Level: 81
--------
{ Prefix Modifier "Prime" (Tier: 1) — Life }
+135(120-139) to maximum Life
{ Suffix Modifier "of the Titan" (Tier: 1) — Attribute }
+33(31-33) to Strength
{ Suffix Modifier "of the Ice" (Tier: 2) — Elemental, Cold, Resistance }
+38(36-40)% to Cold Resistance
{ Suffix Modifier "of the Volcano" (Tier: 2) — Elemental, Fire, Resistance }
+39(36-40)% to Fire Resistance`);

    const ev3S = evaluateItem(threeSuffixRare, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(ev3S.verdict).toBe('craft_candidate');
    expect(
      ev3S.craftingGuidance.phaseASteps.some((s) => s.includes('0-Omen-Garantie (3/3 Suffixes voll)')),
    ).toBe(true);
    expect(ev3S.craftingGuidance.recommendedOrbs).not.toContain(
      'Omen of Sinistral/Dextral Necromancy',
    );

    const fullSixRare = parsePoe2Item(`Item Class: Rings
Rarity: Rare
Full Coil
Ruby Ring
--------
Item Level: 81
--------
{ Prefix Modifier "Prime" (Tier: 1) — Life }
+135(120-139) to maximum Life
{ Prefix Modifier "Chilled" (Tier: 2) — Damage, Elemental, Cold }
30(29-34)% increased Cold Damage
{ Prefix Modifier "Resplendent" (Tier: 2) — Energy Shield }
+45(42-49) to maximum Energy Shield
{ Suffix Modifier "of the Titan" (Tier: 1) — Attribute }
+33(31-33) to Strength
{ Suffix Modifier "of the Ice" (Tier: 2) — Elemental, Cold, Resistance }
+38(36-40)% to Cold Resistance
{ Suffix Modifier "of the Volcano" (Tier: 2) — Elemental, Fire, Resistance }
+39(36-40)% to Fire Resistance`);

    const ev6 = evaluateItem(fullSixRare, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(ev6.audit.ruleWarnings.some((w) => w.includes('Desecration-Risiko (6/6 Mods voll)'))).toBe(
      true,
    );
  });

  it('gives 1-mod Magic Aug guarantee, Essence of Abrasion synergy, and Alchemy hint on bricked top-base Magic', () => {
    const magicPhysWeapon = parsePoe2Item(`Item Class: Two Hand Maces
Rarity: Magic
Tyrannical Greathammer
--------
Item Level: 45
--------
{ Prefix Modifier "Tyrannical" (Tier: 2) — Damage, Physical }
135(125-144)% increased Physical Damage`);

    const evPhys = evaluateItem(magicPhysWeapon, {
      stage: 'late_campaign',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(evPhys.verdict).toBe('craft_candidate');
    expect(
      evPhys.craftingGuidance.phaseASteps.some((s) => s.includes('100 % einen Suffix')),
    ).toBe(true);
    expect(
      evPhys.craftingGuidance.phaseASteps.some((s) => s.includes('Essence of Abrasion')),
    ).toBe(true);

    // Bricked Magic on top base (Galvanic Wand ilvl 80) stays vendor_disenchant, surfaces Alchemy reroll hint
    const brickedGalvanic = parsePoe2Item(`Item Class: Wands
Rarity: Magic
Mage's Galvanic Wand of Euphoria
--------
Item Level: 80
--------
{ Prefix Modifier "Mage's" (Tier: 8) — Caster, Mana }
20% more Spell Damage / +37(34-37) to maximum Mana
{ Suffix Modifier "of Euphoria" (Tier: 2) — Mana }
94(90-98)% increased Mana Regeneration Rate`);

    const evBricked = evaluateItem(brickedGalvanic, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(evBricked.verdict).toBe('vendor_disenchant');
    expect(evBricked.detailedReasons.some((r) => r.includes('Orb of Alchemy'))).toBe(true);
    expect(
      evBricked.craftingGuidance.phaseASteps.some((s) => s.includes('Orb of Alchemy')),
    ).toBe(true);
  });

  it('keeps synced SKILL_SYSTEM_PROMPT updated with verified 1.0 video-guide rules', () => {
    expect(SKILL_SYSTEM_PROMPT).toContain('Max ilvl 64');
    expect(SKILL_SYSTEM_PROMPT).toContain('Sanguar Resin');
    expect(SKILL_SYSTEM_PROMPT).toContain('Omen of Putrefaction');
    expect(SKILL_SYSTEM_PROMPT).toContain('Focus');
    expect(SKILL_SYSTEM_PROMPT).toContain('Orb of Alchemy');
    expect(SKILL_SYSTEM_PROMPT).toContain('Weight-Blocking');
    expect(SKILL_SYSTEM_PROMPT).toContain('Omen of Light + Orb of Annulment');
    expect(SKILL_SYSTEM_PROMPT).toContain('Pre-Fracture');
    expect(SKILL_SYSTEM_PROMPT).toContain('Transcendent Alloy');
    expect(SKILL_SYSTEM_PROMPT).toContain('Sibilant');
    expect(SKILL_SYSTEM_PROMPT).toContain('Rings & Amulets ONLY');
    expect(SKILL_SYSTEM_PROMPT).toContain('5/6');
    expect(SKILL_SYSTEM_PROMPT).toContain('1 Socket');
    expect(SKILL_SYSTEM_PROMPT).toContain('2 Sockets');
  });

  it('filters Essence of the Breach to Rings/Amulets and Perfect Flux to Granted Skill items in single-item prompts', () => {
    const catalog: PriceCatalog = {
      Currency: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Divine Orb', chaosEquivalent: 24, divineEquivalent: 1 },
          { name: 'Chaos Orb', chaosEquivalent: 1, divineEquivalent: 0.04 },
        ],
      },
      Expedition: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Perfect Flux', chaosEquivalent: 421, divineEquivalent: 17.5 },
          { name: 'Void Flux', chaosEquivalent: 3.5, divineEquivalent: 0.14 },
        ],
      },
      Essences: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Essence of the Breach', chaosEquivalent: 3.34, divineEquivalent: 0.14 },
          { name: 'Perfect Essence of Battle', chaosEquivalent: 4.51, divineEquivalent: 0.19 },
        ],
      },
    };

    const messer = parsePoe2Item(`Item Class: One Hand Swords
Rarity: Magic
Overpowering Messer of Infamy
--------
Item Level: 80
--------
{ Prefix Modifier "Overpowering" (Tier: 2) — Damage, Elemental, Attack }
81(73-86)% increased Elemental Damage with Attacks
{ Suffix Modifier "of Infamy" (Tier: 2) — Attack, Speed }
24(23-25)% increased Attack Speed`);
    const pinnacleCtx = {
      stage: 'endgame_pinnacle' as const,
      playMode: 'trade' as const,
      wishlist: PRESET_WISHLIST_MARKET,
    };
    const messerPrompt = buildSingleItemPrompt(
      evaluateItem(messer, pinnacleCtx),
      pinnacleCtx,
      catalog,
    );
    expect(messerPrompt).not.toContain('Essence of the Breach');
    expect(messerPrompt).not.toContain('Perfect Flux');
    expect(messerPrompt).toContain('Perfect Essence of Battle');

    const breachRing = parsePoe2Item(`Item Class: Rings
Rarity: Rare
Void Loop
Breach Ring
--------
Item Level: 81
--------
{ Prefix Modifier "Chaotic" (Tier: 1) — Damage, Chaos }
38(35-40)% increased Chaos Damage`);
    const ringPrompt = buildSingleItemPrompt(
      evaluateItem(breachRing, pinnacleCtx),
      pinnacleCtx,
      catalog,
    );
    expect(ringPrompt).toContain('Essence of the Breach');

    const wand = parsePoe2Item(SAMPLE_ITEMS[3]!.text); // Grants Skill: Level 18 Chaos Bolt
    const wandPrompt = buildSingleItemPrompt(
      evaluateItem(wand, pinnacleCtx),
      pinnacleCtx,
      catalog,
    );
    expect(wandPrompt).toContain('Perfect Flux');
    expect(wandPrompt).not.toContain('Essence of the Breach');
  });

  it('computes live Omen of Greater Exaltation arbitrage only when cheaper than the target Exalted Orb and >= 2 slots open', () => {
    const rareRing = parsePoe2Item(`Item Class: Rings
Rarity: Rare
Storm Coil
Ruby Ring
--------
Item Level: 81
--------
{ Prefix Modifier "Prime" (Tier: 1) — Life }
+135(120-139) to maximum Life
{ Suffix Modifier "of the Titan" (Tier: 1) — Attribute }
+33(31-33) to Strength
{ Suffix Modifier "of the Ice" (Tier: 2) — Elemental, Cold, Resistance }
+38(36-40)% to Cold Resistance
{ Suffix Modifier "of the Volcano" (Tier: 2) — Elemental, Fire, Resistance }
+39(36-40)% to Fire Resistance`);

    const cheaperOmen = evaluateItem(rareRing, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
      prices: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Omen of Greater Exaltation', chaosEquivalent: 6 },
          { name: 'Greater Exalted Orb', chaosEquivalent: 12 },
          { name: 'Perfect Exalted Orb', chaosEquivalent: 34 },
        ],
      },
    });
    expect(cheaperOmen.verdict).toBe('craft_candidate');
    expect(
      cheaperOmen.craftingGuidance.phaseASteps.some(
        (s) => s.includes('Live-Spar-Trick') && s.includes('~28c'),
      ),
    ).toBe(true);
    expect(cheaperOmen.craftingGuidance.recommendedOrbs).toContain('Omen of Greater Exaltation');

    const expensiveOmen = evaluateItem(rareRing, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
      prices: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Omen of Greater Exaltation', chaosEquivalent: 50 },
          { name: 'Greater Exalted Orb', chaosEquivalent: 12 },
          { name: 'Perfect Exalted Orb', chaosEquivalent: 34 },
        ],
      },
    });
    expect(
      expensiveOmen.craftingGuidance.phaseASteps.some((s) => s.includes('Live-Spar-Trick')),
    ).toBe(false);
    expect(expensiveOmen.craftingGuidance.recommendedOrbs).not.toContain(
      'Omen of Greater Exaltation',
    );
  });

  it('gives Pure-ES Essence guidance (no Life Essence) and 2-mod Magic Base resale hint', () => {
    const pureEsRobe = parsePoe2Item(`Item Class: Body Armours
Rarity: Magic
Unassailable Feathered Raiment of the Ice
--------
Energy Shield: 350 (augmented)
--------
Item Level: 82
--------
{ Prefix Modifier "Unassailable" (Tier: 1) — Energy Shield }
96(92-100)% increased Energy Shield
{ Suffix Modifier "of the Ice" (Tier: 1) — Elemental, Cold, Resistance }
+44(41-45)% to Cold Resistance`);

    const evEs = evaluateItem(pureEsRobe, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(evEs.verdict).toBe('craft_candidate');
    expect(
      evEs.craftingGuidance.phaseASteps.some((s) => s.includes('Pure-ES-Hinweis')),
    ).toBe(true);
    expect(
      evEs.craftingGuidance.phaseASteps.some((s) => s.includes('Trade-Option (Magic-Base)')),
    ).toBe(true);
  });

  it('marks finished 6/6 godly Rares as Sell As-Is (Trade) or Self-Use (SSF) instead of Craft Candidate', () => {
    const havocFist = parsePoe2Item(`Item Class: Gloves
Rarity: Rare
Havoc Fist
Vaal Gloves
--------
Quality: +20% (augmented)
Energy Shield: 120 (augmented)
--------
Sockets: S
--------
Item Level: 80
--------
{ Prefix Modifier "Pope's" (Tier: 1) — Life, Energy Shield }
41(39-42)% increased Energy Shield
+43(42-49) to maximum Life
{ Prefix Modifier "Incinerating" (Tier: 2) — Damage, Elemental, Fire, Attack }
Adds 22(20-24) to 33(33-36) Fire damage to Attacks
{ Prefix Modifier "Virile" (Tier: 2) — Life }
+123(120-139) to maximum Life
{ Suffix Modifier "of Magma" (Tier: 2) — Elemental, Fire, Resistance }
+39(36-40)% to Fire Resistance
{ Suffix Modifier "of the Grandmaster" (Tier: 1) — Attack }
+2 to Level of all Melee Skills
{ Desecrated Suffix Modifier "of Excavation" (Tier: 1) }
18(15-18)% increased Rarity of Items found`);

    const tradeEv = evaluateItem(havocFist, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(tradeEv.audit.prefixCount).toBe(3);
    expect(tradeEv.audit.suffixCount).toBe(3);
    expect(tradeEv.audit.forgemarkEligible).toBe(true);
    expect(tradeEv.verdict).toBe('sell_as_is');
    expect(tradeEv.oneLineReason).toContain('Fertiges 6/6 Rare');

    const ssfEv = evaluateItem(havocFist, {
      stage: 'lategame_mapping',
      playMode: 'ssf',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(ssfEv.verdict).toBe('self_use_stash');
  });

  it('handles Talismans as weapons and applies differentiated Well-of-Souls unveil rules for unrevealed Desecrated mods', () => {
    const tranquilFang = parsePoe2Item(`Item Class: Talismans
Rarity: Rare
Tranquil Fang
Spiny Talisman
--------
Physical Damage: 85-136 (augmented)
Critical Hit Chance: 11.00%
Attacks per Second: 1.25
--------
Item Level: 80
--------
{ Prefix Modifier "Annealed" (Tier: 4) — Damage, Physical, Attack }
Adds 24(17-27) to 35(30-45) Physical Damage
{ Suffix Modifier "of Siphoning" (Tier: 3) — Mana }
Gain 24(21-27) Mana per enemy killed
{ Suffix Modifier "of Nourishment" (Tier: 1) — Life, Attack }
Grants 5 Life per Enemy Hit
{ Suffix Modifier "of the Proficient" (Tier: 1) }
35% reduced Attribute Requirements
{ Prefix Modifier "Veiled" }
Desecrated Prefix`);

    const tradeStrict = evaluateItem(tranquilFang, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(tradeStrict.audit.desecratedSlotFree).toBe(false);
    expect(tradeStrict.audit.hasUnrevealedDesecrated).toBe(true);
    expect(tradeStrict.verdict).toBe('vendor_disenchant');
    expect(
      tradeStrict.craftingGuidance.phaseASteps.some((s) =>
        s.includes('Well of Souls') && s.includes('unrevealed Desecrated Prefix'),
      ),
    ).toBe(true);

    // In SSF or Early Mapping, free Well-of-Souls unveil promotes to craft_candidate
    const ssfEv = evaluateItem(tranquilFang, {
      stage: 'lategame_mapping',
      playMode: 'ssf',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(ssfEv.verdict).toBe('craft_candidate');
    expect(ssfEv.craftingGuidance.phaseASteps[0]).toContain('Well of Souls');

    // Prompt builder treats Talismans as weapons (Jawbone + Sanguine Iron) and marks UNREVEALED
    const weaponCatalog: PriceCatalog = {
      Abyss: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Preserved Jawbone', chaosEquivalent: 4 },
          { name: 'Preserved Rib', chaosEquivalent: 5 },
        ],
      },
      Forgemarks: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Sanguine Iron', chaosEquivalent: 8 },
          { name: 'Incurable Hide', chaosEquivalent: 8 },
        ],
      },
    };
    const prompt = buildSingleItemPrompt(
      ssfEv,
      { stage: 'lategame_mapping', playMode: 'ssf', wishlist: PRESET_WISHLIST_MARKET },
      weaponCatalog,
    );
    expect(prompt).toContain('Preserved Jawbone');
    expect(prompt).toContain('Sanguine Iron');
    expect(prompt).not.toContain('Incurable Hide');
    expect(prompt).toContain('[PREFIX,DESECRATED,UNREVEALED]');
  });

  it('supports RAPID_FIRE prompt style and custom pinned currency selection up to 20 items', () => {
    const item = parsePoe2Item(SAMPLE_ITEMS[0]!.text);
    const ctx = {
      stage: 'lategame_mapping' as const,
      playMode: 'trade' as const,
      wishlist: PRESET_WISHLIST_MARKET,
    };
    const ev = evaluateItem(item, ctx);
    const catalog: PriceCatalog = {
      Currency: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Divine Orb', chaosEquivalent: 25, divineEquivalent: 1 },
          { name: 'Chaos Orb', chaosEquivalent: 1 },
          { name: 'Perfect Exalted Orb', chaosEquivalent: 55, divineEquivalent: 2.2 },
          { name: 'Fracturing Orb', chaosEquivalent: 46, divineEquivalent: 1.84 },
        ],
      },
      Ritual: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [
          { name: 'Omen of Light', chaosEquivalent: 400, divineEquivalent: 16 },
          { name: 'Omen of Whittling', chaosEquivalent: 95, divineEquivalent: 3.8 },
        ],
      },
    };

    const detailedPrompt = buildSingleItemPrompt(ev, ctx, catalog, { style: 'detailed' });
    expect(detailedPrompt).not.toContain('Ausgabe-Stil="RAPID_FIRE"');
    expect(detailedPrompt).not.toContain('selection="custom"');

    const rapidCustomPrompt = buildSingleItemPrompt(ev, ctx, catalog, {
      style: 'rapid_fire',
      pinnedCurrencyNames: ['Divine Orb', 'Omen of Light'],
    });
    expect(rapidCustomPrompt).toContain('Ausgabe-Stil="RAPID_FIRE"');
    expect(rapidCustomPrompt).toContain('Rapid-Fire-Format');
    expect(rapidCustomPrompt).toContain('selection="custom"');
    expect(rapidCustomPrompt).toContain('Divine Orb: 25c');
    expect(rapidCustomPrompt).toContain('Omen of Light: 400c');
    expect(rapidCustomPrompt).not.toContain('Fracturing Orb');
    expect(rapidCustomPrompt).not.toContain('Omen of Whittling');
  });

  it('maps all PoE2 equipment item classes to their expected wishlist slots (including Axes, Claws, Flails, Bucklers)', () => {
    const cases: Array<[string, string[]]> = [
      ['Wands', ['weapon1', 'weapon2']],
      ['Staves', ['weapon1', 'weapon2']],
      ['Quarterstaves', ['weapon1', 'weapon2']],
      ['Bows', ['weapon1', 'weapon2']],
      ['Crossbows', ['weapon1', 'weapon2']],
      ['One Hand Swords', ['weapon1', 'weapon2']],
      ['Two Hand Swords', ['weapon1', 'weapon2']],
      ['Daggers', ['weapon1', 'weapon2']],
      ['One Hand Maces', ['weapon1', 'weapon2']],
      ['Two Hand Maces', ['weapon1', 'weapon2']],
      ['Sceptres', ['weapon1', 'weapon2']],
      ['Spears', ['weapon1', 'weapon2']],
      ['Talismans', ['weapon1', 'weapon2']],
      ['One Hand Axes', ['weapon1', 'weapon2']],
      ['Two Hand Axes', ['weapon1', 'weapon2']],
      ['Claws', ['weapon1', 'weapon2']],
      ['Flails', ['weapon1', 'weapon2']],
      ['Foci', ['offhand']],
      ['Shields', ['offhand']],
      ['Bucklers', ['offhand']],
      ['Quivers', ['offhand']],
      ['Helmets', ['helmet']],
      ['Body Armours', ['body_armour']],
      ['Gloves', ['gloves']],
      ['Boots', ['boots']],
      ['Amulets', ['amulet']],
      ['Rings', ['ring1', 'ring2']],
      ['Belts', ['belt']],
      ['Jewels', ['jewel']],
    ];

    for (const [itemClass, expected] of cases) {
      expect(mapItemClassToSlots(itemClass), `itemClass=${itemClass}`).toEqual(expected);
    }

    // Buckler should also be recognized as armour for Magic Essence guidance
    const magicBuckler = parsePoe2Item(`Item Class: Bucklers
Rarity: Magic
Evader's Ornate Buckler of the Ice
--------
Evasion Rating: 240 (augmented)
--------
Item Level: 81
--------
{ Prefix Modifier "Evader's" (Tier: 1) — Defences, Evasion }
+85(80-95) to Evasion Rating
{ Suffix Modifier "of the Ice" (Tier: 1) — Elemental, Cold, Resistance }
+43(41-45)% to Cold Resistance`);
    const ev = evaluateItem(magicBuckler, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(ev.verdict).toBe('craft_candidate');
    expect(ev.craftingGuidance.recommendedOrbs).toContain('Greater Essence of Enhancement');
  });

  it('uses 1P/1S affix limits for Magic items while keeping full 2-mod Magic items as craft_candidate', () => {
    const oneModMagic = parsePoe2Item(`Item Class: Wands
Rarity: Magic
Withered Wand of the Arcane
--------
Item Level: 82
--------
{ Suffix Modifier "of the Arcane" (Tier: 1) — Caster, Speed }
25(23-25)% increased Cast Speed`);
    const oneModEv = evaluateItem(oneModMagic, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(oneModEv.audit.maxPrefixes).toBe(1);
    expect(oneModEv.audit.maxSuffixes).toBe(1);
    expect(oneModEv.audit.openPrefixes).toBe(1);
    expect(oneModEv.audit.openSuffixes).toBe(0);

    // Full 2-mod Magic item (1P/1S, 0 open Magic slots) with ilvl 0 (Trade2 copy without ilvl)
    // still qualifies as craft_candidate because it can be upgraded to Rare (Regal/Essence)
    const fullMagicNoIlvl = parsePoe2Item(`Item Class: Rings
Rarity: Magic
Prime Breach Ring of the Ice
--------
{ Prefix Modifier "Prime" (Tier: 1) — Life }
+135(120-139) to maximum Life
{ Suffix Modifier "of the Ice" (Tier: 1) — Elemental, Cold, Resistance }
+44(41-45)% to Cold Resistance`);
    const fullMagicEv = evaluateItem(fullMagicNoIlvl, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(fullMagicEv.audit.maxPrefixes).toBe(1);
    expect(fullMagicEv.audit.maxSuffixes).toBe(1);
    expect(fullMagicEv.audit.openPrefixes).toBe(0);
    expect(fullMagicEv.audit.openSuffixes).toBe(0);
    expect(fullMagicEv.verdict).toBe('craft_candidate');

    // Full 2-mod Magic Jewel also uses 1P/1S and stays craft_candidate
    const fullMagicJewel = parsePoe2Item(`Item Class: Jewels
Rarity: Magic
Sapphire
--------
{ Prefix Modifier "Harmonic" — Caster, Damage }
15% increased Spell Damage
{ Suffix Modifier "of Quickening" — Caster, Speed }
6% increased Cast Speed`);
    const fullJewelEv = evaluateItem(fullMagicJewel, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(fullJewelEv.audit.maxPrefixes).toBe(1);
    expect(fullJewelEv.audit.maxSuffixes).toBe(1);
    expect(fullJewelEv.audit.openPrefixes).toBe(0);
    expect(fullJewelEv.audit.openSuffixes).toBe(0);
    expect(fullJewelEv.verdict).toBe('craft_candidate');
  });

  it('includes high-end Cross-Side Crystallisation, Whittling tie, Divine EV, and Pre-Corrupt rules in synced skill and evaluator hints', () => {
    expect(SKILL_SYSTEM_PROMPT).toContain('Cross-Side');
    expect(SKILL_SYSTEM_PROMPT).toContain('Omen of Whittling');
    expect(SKILL_SYSTEM_PROMPT).toContain('Divine EV');
    expect(SKILL_SYSTEM_PROMPT).toContain('Pre-Corrupt');

    const uniqueWithSkill = parsePoe2Item(`Item Class: One Hand Maces
Rarity: Unique
Brutus' Lead Sprinkler
Ritual Sceptre
--------
Grants Skill: Level 14 Molten Shower
--------
Item Level: 80
--------
+25 to Strength`);
    const uniqueEv = evaluateItem(uniqueWithSkill, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(uniqueEv.verdict).toBe('sell_as_is');
    expect(uniqueEv.craftingGuidance.recommendedOrbs).toContain('Perfect Flux');
    expect(
      uniqueEv.craftingGuidance.phaseASteps.some((s) => s.includes('Perfect Flux')),
    ).toBe(true);

    const corruptedUniqueWithSkill = parsePoe2Item(`Item Class: One Hand Maces
Rarity: Unique
Brutus' Lead Sprinkler
Ritual Sceptre
--------
Grants Skill: Level 20 Molten Shower
--------
Item Level: 80
--------
+25 to Strength
--------
Corrupted`);
    const corruptedEv = evaluateItem(corruptedUniqueWithSkill, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(corruptedEv.craftingGuidance.recommendedOrbs).not.toContain('Perfect Flux');
  });

  it('recognizes expanded 1.0 lategame bases/mods (Evasion, CDR, Sprint MS, Diamond) and displays live poe.ninja Unique prices', () => {
    expect(SKILL_SYSTEM_PROMPT).toContain('Celestial Alloy');
    expect(SKILL_SYSTEM_PROMPT).toContain('Sovereign Alloy');
    expect(SKILL_SYSTEM_PROMPT).toContain('Preserved Cranium');
    expect(SKILL_SYSTEM_PROMPT).toContain('Raw Bloodstone');

    // Pure Evasion + CDR + Sprint MS Boots on ilvl 82 base should score as craft_candidate in lategame_mapping
    const evBoots = parsePoe2Item(`Item Class: Boots
Rarity: Rare
Wind Striders
Dragonscale Boots
--------
Evasion Rating: 310 (augmented)
--------
Item Level: 82
--------
{ Prefix Modifier "Cheetah's" (Tier: 1) — Speed }
35(35-35)% increased Movement Speed
{ Prefix Modifier "Fleet" (Tier: 1) — Speed }
20% increased Movement Speed while Sprinting
{ Suffix Modifier "of Quickening" (Tier: 1) — Speed }
14% increased Cooldown Recovery Rate`);
    const bootsEv = evaluateItem(evBoots, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(bootsEv.topBaseCategory).toBe('Evasion / Hybrid Armour');
    expect(bootsEv.verdict).toBe('craft_candidate');

    // Live poe.ninja Unique price shown in Sell As-Is oneLineReason & detailedReasons
    const temporalis = parsePoe2Item(`Item Class: Body Armours
Rarity: Unique
Temporalis
Runemastered Silk Robe
--------
Item Level: 80
--------
Skills have -2 seconds to Cooldown`);
    const tempEv = evaluateItem(temporalis, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
      uniquePrices: {
        league: 'Conquerors of Wraeclast',
        fetchedAt: Date.now(),
        rates: [{ name: 'Temporalis', chaosEquivalent: 88130, divineEquivalent: 4808 }],
      },
    });
    expect(tempEv.verdict).toBe('sell_as_is');
    expect(tempEv.oneLineReason).toContain('~4808 div');
    expect(tempEv.detailedReasons[0]).toContain('poe.ninja Richtwert');

    // Expanded Chance-Base Watchlist (Utility Belt, Gold Ring, Solar Amulet) with concrete 1-2 target hits
    const chanceSamples: Array<[string, string, string]> = [
      ['Belts', 'Utility Belt', 'Mageblood'],
      ['Rings', 'Gold Ring', "Ventor's Gamble"],
      ['Amulets', 'Solar Amulet', 'Beacon of Azis'],
    ];
    for (const [itemClass, baseType, expectedHit] of chanceSamples) {
      const normalItem = parsePoe2Item(`Item Class: ${itemClass}\nRarity: Normal\n${baseType}\n--------\nItem Level: 75`);
      const ev = evaluateItem(normalItem, {
        stage: 'lategame_mapping',
        playMode: 'trade',
        wishlist: PRESET_WISHLIST_MARKET,
      });
      expect(ev.verdict, baseType).toBe('chance_base');
      expect(ev.oneLineReason, baseType).toContain(expectedHit);
    }

    // Uncorrupted Pale Sovereign's Demand gets explicit Divine Affinity check
    const paleSovereign = parsePoe2Item(`Item Class: Jewels
Rarity: Unique
Pale Sovereign's Demand
Diamond
--------
Item Level: 82
--------
Greater Affinity: Defiance`);
    const paleEv = evaluateItem(paleSovereign, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(paleEv.craftingGuidance.recommendedOrbs).toContain('Divine Orb');
    expect(
      paleEv.craftingGuidance.phaseASteps.some((s) => s.includes('Affinities')),
    ).toBe(true);
    expect(SKILL_SYSTEM_PROMPT).toContain('Potent Liquid Melancholy');
    expect(SKILL_SYSTEM_PROMPT).toContain('Integer Rounding Trap');
    expect(SKILL_SYSTEM_PROMPT).toContain('Double-Catalysed Exalt Combo');
    expect(SKILL_SYSTEM_PROMPT).toContain('Vitalic Ring');
    expect(SKILL_SYSTEM_PROMPT).toContain("Astrid's Creativity");
    expect(SKILL_SYSTEM_PROMPT).toContain('Essence of the Abyss');
    expect(SKILL_SYSTEM_PROMPT).toContain('Spectral Kris');
    expect(SKILL_SYSTEM_PROMPT).toContain('Double-Fracture Essence Cycle Tech');
    expect(SKILL_SYSTEM_PROMPT).toContain('Mini-Divine');
    expect(SKILL_SYSTEM_PROMPT).toContain('Abyssal Cuirass');
    expect(SKILL_SYSTEM_PROMPT).toContain("Mage's Legacy");
    expect(SKILL_SYSTEM_PROMPT).toContain('Orb of Sacrifice');
    expect(SKILL_SYSTEM_PROMPT).toContain('Rawhide Belt');
  });
});
