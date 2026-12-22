import { describe, expect, it } from 'vitest';
import { PRESET_WISHLIST_MARKET, SAMPLE_ITEMS, createEmptySlotsRecord } from '../data/presets';
import { evaluateItem } from '../engine/evaluator';
import { buildBatchPrompt, buildSingleItemPrompt } from '../export/geminiPromptBuilder';
import { parseMultipleItems, parsePoe2Item } from '../parser/poe2ItemParser';

describe('PoE2 1.0 Item Parser', () => {
  it('parses the real 1.0 Pernicious Ashen Staff (Granted Skill + Em-Dash header + range)', () => {
    const staff = parsePoe2Item(SAMPLE_ITEMS[0]!.text, 'sample');

    expect(staff.itemClass).toBe('Staves');
    expect(staff.rarity).toBe('Magic');
    expect(staff.name).toBe('Pernicious Ashen Staff');
    expect(staff.baseType).toBe('Ashen Staff');
    expect(staff.itemLevel).toBe(79);
    expect(staff.hasAdvancedCopy).toBe(true);
    expect(staff.grantedSkills).toEqual(['Level 17 Firebolt']);
    expect(staff.explicits).toHaveLength(1);
    expect(staff.explicits[0]!.kind).toBe('prefix');
    expect(staff.explicits[0]!.tier).toBe(5);
    expect(staff.explicits[0]!.modName).toBe('Pernicious');
    expect(staff.explicits[0]!.tags).toEqual(['Damage', 'Elemental', 'Cold']);
    expect(staff.explicits[0]!.values).toEqual([36]);
    expect(staff.explicits[0]!.ranges).toEqual([[31, 36]]);
  });

  it('parses the real 1.0 Apostle Leggings (single-line Requires with unmet marker)', () => {
    const boots = parsePoe2Item(SAMPLE_ITEMS[1]!.text, 'sample');

    expect(boots.itemClass).toBe('Boots');
    expect(boots.rarity).toBe('Normal');
    expect(boots.baseType).toBe('Apostle Leggings');
    expect(boots.itemLevel).toBe(79);
    expect(boots.defences.armour).toBe(134);
    expect(boots.defences.energyShield).toBe(37);
    expect(boots.requirementsText).toContain('51 (unmet) Str');
    expect(boots.explicits).toHaveLength(0);
  });

  it('detects Fractured, Desecrated, Crafted, Corrupted, Quality and Sockets', () => {
    const raw = `Item Class: Wands
Rarity: Rare
Grim Spire
Withered Wand
--------
Quality: +18% (augmented)
Sockets: S S
--------
Item Level: 82
--------
{ Prefix Modifier "Occultist's" (Tier: 1, Fractured) — Caster }
+4 to Level of all Chaos Spell Skills (fractured)
{ Prefix Modifier "of Abyss" (Desecrated) — Chaos }
82(74-89)% increased Damage over Time (desecrated)
{ Prefix Modifier "Essence" (Crafted) — Caster }
110(100-115)% more Spell Damage (crafted)
--------
Corrupted`;

    const parsed = parsePoe2Item(raw);
    expect(parsed.quality).toBe(18);
    expect(parsed.sockets).toBe(2);
    expect(parsed.corrupted).toBe(true);
    expect(parsed.explicits).toHaveLength(3);
    expect(parsed.explicits[0]!.fractured).toBe(true);
    expect(parsed.explicits[1]!.desecrated).toBe(true);
    expect(parsed.explicits[2]!.crafted).toBe(true);
  });

  it('warns when standard Ctrl+C is used without Alt tiers/prefix-suffix info', () => {
    const plainCtrlC = `Item Class: Rings
Rarity: Rare
Bramble Loop
Amethyst Ring
--------
Item Level: 81
--------
+22% to Chaos Resistance (implicit)
--------
+42 to maximum Energy Shield
18% increased Cast Speed`;

    const parsed = parsePoe2Item(plainCtrlC);
    expect(parsed.hasAdvancedCopy).toBe(false);
    expect(parsed.implicits).toHaveLength(1);
    expect(parsed.explicits).toHaveLength(2);
    expect(parsed.parseWarnings.some((w) => w.includes('Ctrl+C'))).toBe(true);
  });

  it('splits and deduplicates multi-item pastes', () => {
    const combined = `${SAMPLE_ITEMS[0]!.text}\n\n${SAMPLE_ITEMS[1]!.text}\n\n${SAMPLE_ITEMS[0]!.text}`;
    const items = parseMultipleItems(combined, 'paste');
    expect(items).toHaveLength(2);
  });

  it('ignores Crossbow Lightning Damage and Reload Time metadata lines (does not treat them as Explicits)', () => {
    const crossbowRaw = `Item Class: Crossbows
Rarity: Rare
Blood Core
Engraved Crossbow
--------
Physical Damage: 29-73 (augmented)
Lightning Damage: 6-91 (lightning)
Critical Hit Chance: 5.00%
Attacks per Second: 1.65
Reload Time: 0.80
--------
Item Level: 80
--------
{ Implicit Modifier }
Loads an additional bolt
--------
{ Prefix Modifier "Glinting" (Tier: 6) — Damage, Physical, Attack }
Adds 11(10-16) to 26(18-28) Physical Damage
{ Prefix Modifier "Buzzing" (Tier: 5) — Damage, Elemental, Lightning, Attack }
Adds 6(1-6) to 91(85-112) Lightning Damage
{ Suffix Modifier "of the Lynx" (Tier: 1) — Attribute }
+33(31-33) to Dexterity`;

    const parsed = parsePoe2Item(crossbowRaw);
    expect(parsed.implicits).toHaveLength(1);
    expect(parsed.explicits).toHaveLength(3);
    expect(parsed.explicits.some((m) => m.rawText.includes('Reload Time'))).toBe(false);
    expect(parsed.explicits.some((m) => m.rawText.includes('Lightning Damage: 6-91'))).toBe(false);
  });

  it('extracts clean Magic baseType and Currency stackSize without treating descriptions as explicits', () => {
    const magicWand = parsePoe2Item(`Item Class: Wands
Rarity: Magic
Mage's Galvanic Wand of Euphoria
--------
Item Level: 80
--------
{ Prefix Modifier "Mage's" (Tier: 3) — Caster, Mana }
20(19-21)% more Spell Damage / +37(34-37) to maximum Mana
{ Suffix Modifier "of Euphoria" (Tier: 2) — Mana }
54(50-59)% increased Mana Regeneration Rate`);

    expect(magicWand.name).toBe("Mage's Galvanic Wand of Euphoria");
    expect(magicWand.baseType).toBe('Galvanic Wand');

    const regalOrb = parsePoe2Item(`Item Class: Stackable Currency
Rarity: Currency
Regal Orb
--------
Stack Size: 14/20
--------
Upgrades a Magic item to a Rare item, adding 1 modifier`);

    expect(regalOrb.rarity).toBe('Currency');
    expect(regalOrb.stackSize).toBe(14);
    expect(regalOrb.explicits).toHaveLength(0);
    expect(regalOrb.currencyDescription).toContain('Upgrades a Magic item');
  });

  it('filters PoE2 1.0 Waystone Monster Level/Rarity/Effectiveness metadata lines out of explicits', () => {
    const waystone = parsePoe2Item(`Item Class: Waystones
Rarity: Rare
Ancestral Resolve
Waystone (Tier 15)
--------
Waystone Tier: 15
Monster Level: 79
Monster Rarity: +19% (augmented)
Monster Effectiveness: +31% (augmented)
--------
Item Level: 80
--------
{ Prefix Modifier "Sundering" (Tier: 1) — Damage }
Monsters Break Armour equal to 27(25-30)% of Physical Damage dealt
{ Suffix Modifier "of Flames" (Tier: 1) }
Area has patches of Ignited Ground
{ Suffix Modifier "of Enfeeblement" (Tier: 1) }
Players are periodically Cursed with Enfeeble — Unscalable Value`);

    expect(waystone.mapMeta?.waystoneTier).toBe(15);
    expect(waystone.explicits).toHaveLength(3);
    expect(waystone.explicits.every((m) => !m.cleanText.startsWith('Monster Level:'))).toBe(true);
    expect(waystone.explicits.every((m) => !m.cleanText.startsWith('Monster Rarity:'))).toBe(true);
    expect(
      waystone.explicits.every((m) => !m.cleanText.startsWith('Monster Effectiveness:')),
    ).toBe(true);
  });

  it('parses { Unique Modifier } headers as unique kind and strips Unique lore text', () => {
    const atziri = parsePoe2Item(`Item Class: Helmets
Rarity: Unique
Atziri's Disdain
Gold Circlet
--------
Quality: 0%
Sockets: S
--------
Item Level: 73
--------
{ Unique Modifier — Mana }
+67(60-100) to maximum Mana
{ Unique Modifier }
20(10-20)% increased Rarity of Items found
{ Unique Modifier — Energy Shield }
Gain 15(10-15)% of maximum Life as Extra maximum Energy Shield
{ Unique Modifier }
10% of Damage taken bypasses Energy Shield
--------
They screamed her name in adulation as they gave
their very lives. She looked on with impatience.`);

    expect(atziri.explicits).toHaveLength(4);
    expect(atziri.explicits.every((m) => m.kind === 'unique')).toBe(true);
    expect(atziri.explicits[0]?.tags).toEqual(['Mana']);
    expect(atziri.explicits.some((m) => m.rawText.includes('screamed her name'))).toBe(false);
    expect(atziri.explicits.some((m) => m.rawText.includes('{ Unique Modifier'))).toBe(false);
  });

  it('filters Charm boilerplate, moves base Charm effects to implicits, and avoids prompt truncation / empty wishlist noise', () => {
    const beira = parsePoe2Item(`Item Class: Charms
Rarity: Unique
Beira's Anguish
Dousing Charm
--------
Lasts 3 Seconds
Consumes 30 of 40 Charges on use
Currently has 30 Charges
Grants Immunity to Ignite
--------
Item Level: 44
--------
{ Implicit Modifier }
Used when you become Ignited
--------
{ Unique Modifier }
20(20-25)% Chance to gain a charge when you kill an enemy
{ Unique Modifier — Charm, Ailment }
Creates Ignited Ground for 4 seconds when used, Igniting enemies as though dealing Fire damage equal to 500% of your maximum Life
--------
They found a crying child tied to a frozen pyre.
She was clad in ice, but the village was ash.
--------
Used automatically when condition is met. Can only hold charges while in belt. Refill at Wells or by killing monsters.`);

    expect(beira.implicits.map((m) => m.cleanText)).toContain('Grants Immunity to Ignite');
    expect(beira.implicits.map((m) => m.cleanText)).toContain('Used when you become Ignited');
    expect(beira.explicits).toHaveLength(2);
    expect(beira.explicits.every((m) => m.kind === 'unique')).toBe(true);
    expect(beira.explicits.some((m) => m.rawText.includes('Lasts 3 Seconds'))).toBe(false);
    expect(beira.explicits.some((m) => m.rawText.includes('frozen pyre'))).toBe(false);
    expect(beira.explicits.some((m) => m.rawText.includes('Used automatically'))).toBe(false);

    const magicCharm = parsePoe2Item(`Item Class: Charms
Rarity: Magic
Tidebound Golden Charm of the Constant
--------
Lasts 1 Second
Consumes 80 of 80 Charges on use
Currently has 25 Charges
15% increased Rarity of Items found
--------
Item Level: 54
--------
{ Implicit Modifier }
Used when you kill a Rare or Unique enemy
--------
{ Prefix Modifier "Tidebound" (Tier: 5) — Flask, Mana }
Recover 85(80-110) Mana when Used
{ Suffix Modifier "of the Constant" (Tier: 6) — Flask }
27(23-30)% increased Charges gained
--------
Used automatically when condition is met. Can only hold charges while in belt. Refill at Wells or by killing monsters.`);

    expect(magicCharm.implicits.map((m) => m.cleanText)).toContain('15% increased Rarity of Items found');
    expect(magicCharm.explicits).toHaveLength(2);
    expect(magicCharm.explicits[0]?.kind).toBe('prefix');
    expect(magicCharm.explicits[1]?.kind).toBe('suffix');

    // Prompt keeps full Beira mod text & collapses empty wishlist slots
    const emptyWishlist = {
      ...PRESET_WISHLIST_MARKET,
      name: 'Empty Imported Build',
      slots: createEmptySlotsRecord(),
    };
    const ev = evaluateItem(beira, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: emptyWishlist,
    });
    const singlePrompt = buildSingleItemPrompt(ev, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: emptyWishlist,
    });
    const batchPrompt = buildBatchPrompt([ev], {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: emptyWishlist,
    });

    expect(singlePrompt).toContain('[UNIQUE] Creates Ignited Ground for 4 seconds when used');
    expect(singlePrompt).toContain('500% of your maximum Life');
    expect(singlePrompt).not.toContain('[UNKNOWN]');
    expect(batchPrompt).toContain('Keine spezifischen Slot-Bases/Mods definiert');
    expect(batchPrompt).not.toContain('Bases=[Any] | Must=[-] | Nice=[-]');
  });

  it('parses PoE2 1.0 leading-qualifier headers (Crafted / Desecrated / Fractured) as separate modifiers', () => {
    const bootsRaw = `Item Class: Boots
Rarity: Rare
Doom League
Cryptic Leggings
--------
Armour: 268
Energy Shield: 74
--------
Requires: Level 80, 59 Str, 59 Int
--------
Item Level: 80
--------
{ Prefix Modifier "Cheetah's" (Tier: 2) — Speed }
30% increased Movement Speed
{ Prefix Modifier "Unfaltering" (Tier: 1) — Armour, Energy Shield }
100(92-100)% increased Armour and Energy Shield
{ Crafted Prefix Modifier "Rotund" (Tier: 3) — Life }
+119(100-119) to maximum Life
{ Suffix Modifier "of the Tempest" (Tier: 2) — Elemental, Lightning, Resistance }
+37(36-40)% to Lightning Resistance
{ Desecrated Suffix Modifier "of the Walrus" (Tier: 4) — Elemental, Cold, Resistance }
+29(26-30)% to Cold Resistance
{ Suffix Modifier "of the Hearth" (Tier: 6) — Elemental, Fire, Resistance }
+20(16-20)% to Fire Resistance`;

    const parsed = parsePoe2Item(bootsRaw);
    expect(parsed.explicits).toHaveLength(6);
    expect(parsed.explicits.some((m) => m.rawText.includes('{'))).toBe(false);
    expect(parsed.explicits[2]?.kind).toBe('prefix');
    expect(parsed.explicits[2]?.crafted).toBe(true);
    expect(parsed.explicits[2]?.tier).toBe(3);
    expect(parsed.explicits[4]?.kind).toBe('suffix');
    expect(parsed.explicits[4]?.desecrated).toBe(true);
    expect(parsed.explicits[4]?.tier).toBe(4);

    const ev = evaluateItem(parsed, {
      stage: 'lategame_mapping',
      playMode: 'trade',
      wishlist: PRESET_WISHLIST_MARKET,
    });
    expect(ev.audit.prefixCount).toBe(3);
    expect(ev.audit.openPrefixes).toBe(0);
    expect(ev.audit.suffixCount).toBe(3);
    expect(ev.audit.openSuffixes).toBe(0);
    expect(ev.audit.craftedSlotFree).toBe(false);
    expect(ev.audit.desecratedSlotFree).toBe(false);

    const fracturedAndUnrevealed = parsePoe2Item(`Item Class: Wands
Rarity: Rare
Test Spire
Withered Wand
--------
Item Level: 82
--------
{ Fractured Prefix Modifier "Occultist's" (Tier: 1) — Caster }
+4 to Level of all Chaos Spell Skills
{ Desecrated Prefix Modifier }
Unrevealed modifier`);
    expect(fracturedAndUnrevealed.explicits).toHaveLength(2);
    expect(fracturedAndUnrevealed.explicits[0]?.kind).toBe('prefix');
    expect(fracturedAndUnrevealed.explicits[0]?.fractured).toBe(true);
    expect(fracturedAndUnrevealed.explicits[1]?.kind).toBe('prefix');
    expect(fracturedAndUnrevealed.explicits[1]?.desecrated).toBe(true);
  });

  it('parses PoE2 1.0 Veiled unrevealed Desecrated Prefix/Suffix on Talismans', () => {
    const talisman = parsePoe2Item(`Item Class: Talismans
Rarity: Rare
Tranquil Fang
Spiny Talisman
--------
Physical Damage: 85-136 (augmented)
Critical Hit Chance: 11.00%
Attacks per Second: 1.25
--------
Requires: Level 67, 55 (augmented) Str, 42 (augmented) Int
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

    expect(talisman.explicits).toHaveLength(5);
    const veiled = talisman.explicits[4]!;
    expect(veiled.kind).toBe('prefix');
    expect(veiled.desecrated).toBe(true);
    expect(veiled.unrevealed).toBe(true);
    expect(veiled.cleanText).toBe('Desecrated Prefix');
  });
});
