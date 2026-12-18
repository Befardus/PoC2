import { describe, expect, it } from 'vitest';
import { SAMPLE_ITEMS } from '../data/presets';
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
});
