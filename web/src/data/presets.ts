import type {
  BaseProgressionStageId,
  BuildWishlist,
  ChanceBaseRule,
  EquipSlot,
  ImportedLootFilterProfile,
  ProgressionStage,
  ProgressionStageId,
  WishlistSlotRule,
} from '../types/poe2';

export const EQUIP_SLOTS: Array<{ id: EquipSlot; label: string }> = [
  { id: 'weapon1', label: 'Weapon 1' },
  { id: 'offhand', label: 'Offhand (Focus / Shield / Quiver)' },
  { id: 'weapon2', label: 'Weapon Set 2 (Utility)' },
  { id: 'helmet', label: 'Helmet' },
  { id: 'body_armour', label: 'Body Armour' },
  { id: 'gloves', label: 'Gloves' },
  { id: 'boots', label: 'Boots' },
  { id: 'amulet', label: 'Amulet' },
  { id: 'ring1', label: 'Ring 1' },
  { id: 'ring2', label: 'Ring 2' },
  { id: 'belt', label: 'Belt' },
  { id: 'jewel', label: 'Jewel' },
];

export const PROGRESSION_STAGES: Record<BaseProgressionStageId, ProgressionStage> = {
  early_campaign: {
    id: 'early_campaign',
    label: 'Early Campaign (Act 1–3)',
    shortLabel: 'Act 1–3',
    actOrTier: 'Acts 1–3',
    typicalIlvlRange: [1, 45],
    minIlvlForCraft: 1,
    minSynergyHitsForCraft: 1,
    minTopBaseTierRequired: false,
    bootsMsTarget: 10,
    strictnessSummary:
      'Sehr offen: 10–15% MS Boots, frühe +Skills Waffen, Life/Resis, Sockets für Leveling.',
    craftingBudgetNote:
      'Nur Low-Budget: Transmute/Augment/Regal, Lesser Essences, Upgrading Forgemarks (<= ilvl 35).',
  },
  late_campaign: {
    id: 'late_campaign',
    label: 'Late Campaign (Act 4–6)',
    shortLabel: 'Act 4–6',
    actOrTier: 'Acts 4–6',
    typicalIlvlRange: [46, 64],
    minIlvlForCraft: 45,
    minSynergyHitsForCraft: 2,
    minTopBaseTierRequired: false,
    bootsMsTarget: 20,
    strictnessSummary:
      'Fokus auf Resi-Cap, Life/ES-Basis und Waffensprung für den Atlas-Einstieg.',
    craftingBudgetNote:
      'Normale Orbs, Normal/Greater Essences, Basis-Runes. Keine teuren Omens verschwenden.',
  },
  early_mapping: {
    id: 'early_mapping',
    label: 'Early Mapping (T1–T7)',
    shortLabel: 'T1–T7',
    actOrTier: 'Maps T1–T7',
    typicalIlvlRange: [65, 72],
    minIlvlForCraft: 65,
    minSynergyHitsForCraft: 2,
    minTopBaseTierRequired: false,
    bootsMsTarget: 25,
    strictnessSummary:
      'Erste Endgame-Breakpoints (Boots 25–30% MS ab ilvl 65, Focus +1 Spell, Vile Robe lvl 65).',
    craftingBudgetNote:
      'Greater Essences, gezielte Exalts (Floor 35), günstige 3-Mod-Flips.',
  },
  progression_mapping: {
    id: 'progression_mapping',
    label: 'Progression Mapping (T8–T14)',
    shortLabel: 'T8–T14',
    actOrTier: 'Maps T8–T14',
    typicalIlvlRange: [73, 78],
    minIlvlForCraft: 73,
    minSynergyHitsForCraft: 2,
    minTopBaseTierRequired: true,
    bootsMsTarget: 30,
    strictnessSummary:
      'Strikter: Amulet T1 +3 Spell (ilvl 75+), Lvl-75 Bases (Sacramental Robe, Falconer Jacket). Schwache 1–2 Mod Rares aussortieren.',
    craftingBudgetNote:
      'Greater Orbs (Floor 35/44), günstige Directional Omens & Abyss Desecration.',
  },
  lategame_mapping: {
    id: 'lategame_mapping',
    label: 'Lategame Mapping (T15+)',
    shortLabel: 'T15+',
    actOrTier: 'Maps T15+',
    typicalIlvlRange: [79, 82],
    minIlvlForCraft: 79,
    minSynergyHitsForCraft: 3,
    minTopBaseTierRequired: true,
    bootsMsTarget: 30,
    strictnessSummary:
      'T15+ Standard: ilvl 81+ (T1 Res/Chaos/Waffen), ilvl 82+ (35% MS Boots), Lvl-80 Top-Bases (Feathered Raiment, Breach Ring).',
    craftingBudgetNote:
      'Greater/Perfect Orbs, Sinistral/Dextral Omens, Abyss Desecration, Greater/Perfect Forgemarks.',
  },
  endgame_pinnacle: {
    id: 'endgame_pinnacle',
    label: 'Endgame / Pinnacle',
    shortLabel: 'Pinnacle',
    actOrTier: 'ilvl 82+ Uber-Strict',
    typicalIlvlRange: [82, 100],
    minIlvlForCraft: 82,
    minSynergyHitsForCraft: 3,
    minTopBaseTierRequired: true,
    bootsMsTarget: 35,
    strictnessSummary:
      'Uber-Strict: Nur Top-Bases (ilvl 82+) mit 3+ starken Synergie-Mods, Big-Ticket-Crafts & Breach Rings.',
    craftingBudgetNote:
      'Perfect Orbs (Floor 50/70), Perfect Essences, Bloodvials (lvl 65+), Sovereign/Undying/Eternal Forgemarks.',
  },
};

export const PROGRESSION_STAGE_ORDER: BaseProgressionStageId[] = [
  'early_campaign',
  'late_campaign',
  'early_mapping',
  'progression_mapping',
  'lategame_mapping',
  'endgame_pinnacle',
];

export function resolveEffectiveStage(
  stageId: ProgressionStageId,
  customFilter?: ImportedLootFilterProfile | null,
): ProgressionStage {
  if (stageId !== 'custom_filter') {
    return PROGRESSION_STAGES[stageId];
  }
  const baseStageId: BaseProgressionStageId =
    customFilter?.modTierStrictness ?? 'lategame_mapping';
  const base = PROGRESSION_STAGES[baseStageId];
  if (!customFilter) {
    return {
      ...base,
      id: 'custom_filter',
      label: 'Custom (.filter)',
      shortLabel: 'Filter',
      strictnessSummary: 'Keine .filter-Datei geladen — bitte lokale PoE2 .filter-Datei hochladen.',
    };
  }
  return {
    ...base,
    id: 'custom_filter',
    label: `Custom (${customFilter.fileName})`,
    shortLabel: 'Filter',
    minIlvlForCraft: customFilter.inferredMinIlvl,
    strictnessSummary: `Dynamisch aus ${customFilter.fileName} (ilvl >= ${customFilter.inferredMinIlvl}, Mod-Striktheit: ${base.shortLabel})`,
  };
}

export const TOP_BASES_BY_CATEGORY: Array<{ category: string; bases: string[] }> = [
  {
    category: 'Caster Weapon (Type-Restricted)',
    bases: [
      'Withered Wand',
      'Bone Wand',
      'Volatile Wand',
      'Searing Wand',
      'Galvanic Wand',
      'Reaping Staff',
      'Gelid Staff',
      'Chiming Staff',
    ],
  },
  {
    category: 'Focus (Pure ES)',
    bases: [
      'Druidic Focus',
      'Leyline Focus',
      'Crystal Focus',
      'Tainted Focus',
      'Runed Focus',
      'Voodoo Focus',
      'Tasalian Focus',
    ],
  },
  {
    category: 'Attack Weapon / Sceptre / Quiver',
    bases: [
      'Dualstring Bow',
      'Bombard Crossbow',
      'Gemini Bow',
      'Zealot Bow',
      'Warmonger Bow',
      'Siege Crossbow',
      'Rattling Sceptre',
      'Omen Sceptre',
      'Stoic Sceptre',
      'Gothic Quarterstaff',
      'Slicing Quarterstaff',
      'Spectral Kris',
      'Crescent Dagger',
      'Primed Quiver',
      'Visceral Quiver',
      'Volant Quiver',
    ],
  },
  {
    category: 'Pure ES Armour (INT)',
    bases: [
      'Feathered Raiment',
      'Sacramental Robe',
      'Vile Robe',
      'Gold Circlet',
      'Kamasan Tiara',
      'Ancestral Tiara',
      'Intricate Gloves',
      'Sirenscale Gloves',
      'Sandsworn Sandals',
      'Sekhema Sandals',
    ],
  },
  {
    category: 'Evasion / Hybrid Armour',
    bases: [
      'Corsair Coat',
      "Falconer's Jacket",
      'Adorned Coat',
      'Sleek Jacket',
      'Hunter Hood',
      'Trapper Hood',
      'Dragonscale Boots',
      'Lizardscale Boots',
      'Ornate Buckler',
      'Aegis Buckler',
    ],
  },
  {
    category: 'Armour / Hybrid Body & Gear',
    bases: [
      'Abyssal Cuirass',
      'Warlord Cuirass',
      'Utzaal Cuirass',
      'Seastorm Mantle',
      'Death Mantle',
      'Conjurer Mantle',
      'Thane Mail',
      'Death Mail',
      'Sacrificial Regalia',
      'Grasping Mail',
      'Vaal Cuirass',
      'Blacksteel Tower Shield',
      'Stone Tower Shield',
    ],
  },
  {
    category: 'Jewellery & Jewels',
    bases: [
      'Breach Ring',
      'Vitalic Ring',
      'Prismatic Ring',
      'Amethyst Ring',
      'Ruby Ring',
      'Sapphire Ring',
      'Topaz Ring',
      'Two-Stone Ring',
      'Unset Ring',
      'Solar Amulet',
      'Stellar Amulet',
      'Azure Amulet',
      'Gold Amulet',
      'Heavy Belt',
      'Utility Belt',
      'Fine Belt',
      'Rawhide Belt',
      'Sapphire',
      'Emerald',
      'Ruby',
      'Diamond',
      'Time-Lost',
    ],
  },
];

export const HIGH_VALUE_MOD_PATTERNS: Array<{
  label: string;
  regex: RegExp;
  weight: number;
  category: 'headline' | 'defence' | 'utility';
  armourOnly?: boolean;
}> = [
  { label: '+Level of Spell/Chaos/Projectile/Melee Skills', regex: /\+\d+ to level of all .*skills/i, weight: 4, category: 'headline' },
  { label: '% more Spell / Chaos / Elemental Damage', regex: /\d+% more (spell|chaos|fire|cold|lightning|elemental) damage/i, weight: 3, category: 'headline' },
  { label: '% increased Elemental / Chaos / Spell Damage', regex: /\d+% increased (spell|chaos|fire|cold|lightning|elemental) damage/i, weight: 2, category: 'headline' },
  { label: 'Gain % Damage as Extra', regex: /gain \d+% of damage as extra (physical|fire|cold|lightning|chaos) damage/i, weight: 2, category: 'headline' },
  { label: '% increased Damage over Time', regex: /damage over time/i, weight: 3, category: 'headline' },
  { label: 'Movement Speed', regex: /\d+% increased movement speed(?! while sprinting)/i, weight: 4, category: 'headline' },
  { label: 'Movement Speed while Sprinting', regex: /movement speed while sprinting/i, weight: 3, category: 'headline' },
  { label: 'Cooldown Recovery Rate', regex: /cooldown recovery rate/i, weight: 3, category: 'headline' },
  { label: 'Effect of Socketed Items', regex: /effect of socketed/i, weight: 3, category: 'headline' },
  { label: 'Damage taken from Mana before Life', regex: /damage is taken from mana before life/i, weight: 2, category: 'defence' },
  { label: 'Spirit', regex: /\+\d+ to spirit/i, weight: 3, category: 'headline' },
  { label: 'Cast Speed', regex: /increased cast speed/i, weight: 2, category: 'headline' },
  { label: 'Attack Speed', regex: /increased attack speed/i, weight: 2, category: 'headline' },
  { label: 'Local Critical Hit Chance', regex: /critical hit chance/i, weight: 2, category: 'headline' },
  { label: 'Critical Damage Bonus', regex: /critical damage bonus/i, weight: 2, category: 'headline' },
  { label: 'Decay inflicted', regex: /decay inflicted/i, weight: 2, category: 'headline' },
  { label: 'Withered Magnitude', regex: /withered.*magnitude|magnitude of withered/i, weight: 2, category: 'headline' },
  { label: 'Maximum Energy Shield / % ES', regex: /maximum energy shield|\d+% increased energy shield/i, weight: 2, category: 'defence' },
  { label: 'Armour / % Armour', regex: /\+\d+ to armour|\d+% increased armour/i, weight: 2, category: 'defence', armourOnly: true },
  { label: 'Evasion Rating / % Evasion', regex: /\+\d+ to evasion rating|\d+% increased evasion/i, weight: 2, category: 'defence', armourOnly: true },
  { label: 'Maximum Life', regex: /\+\d+ to maximum life/i, weight: 2, category: 'defence' },
  { label: 'Chaos Resistance', regex: /to chaos resistance/i, weight: 2, category: 'defence' },
  { label: 'Elemental Resistance', regex: /to (fire|cold|lightning|all elemental) resistance/i, weight: 2, category: 'defence' },
  { label: 'Physical / Elemental Attack Damage', regex: /(increased physical damage|adds \d+ to \d+ (physical|fire|cold|lightning|chaos) damage)/i, weight: 2, category: 'headline' },
  { label: 'ES Recharge / Faster Start', regex: /energy shield recharge/i, weight: 1, category: 'utility' },
  { label: 'Rarity of Items found', regex: /rarity of items found/i, weight: 1, category: 'utility' },
  { label: 'Attributes', regex: /\+\d+ to (strength|dexterity|intelligence|all attributes)/i, weight: 1, category: 'utility' },
];

export interface MapModPattern {
  label: string;
  regex: RegExp;
  weight: number;
  chase: boolean;
}

export const TABLET_MOD_PATTERNS: MapModPattern[] = [
  {
    label: 'Rare Monsters +1 Additional Modifier (Chase)',
    regex: /rare monsters?.*additional modifier|monsters? have \+?\d+ additional modifier/i,
    weight: 4,
    chase: true,
  },
  {
    label: 'Map has Additional Random Modifiers (Chase)',
    regex: /additional random modifier/i,
    weight: 4,
    chase: true,
  },
  {
    label: 'Ritual: Reroll Favours Additional Time (Chase)',
    regex: /reroll(?:ing)? favou?rs? an additional time/i,
    weight: 4,
    chase: true,
  },
  {
    label: 'Breach: Additional Rare / Breach / Splinters / Hiveblood',
    regex: /additional breach|breach.*additional rare|additional.*rare.*breach|splinters?.*breach|hiveblood|wombgift/i,
    weight: 4,
    chase: true,
  },
  {
    label: 'Expedition: Logbook / Runic Monsters / Verisium / Remnants',
    regex: /logbook|runic monsters?|verisium|additional remnant/i,
    weight: 4,
    chase: true,
  },
  {
    label: 'Delirium: Simulacrum Splinters / Mirror / Unique Boss',
    regex: /simulacrum splinter|fracturing mirror|mirror shard|unique boss|delirium.*boss/i,
    weight: 4,
    chase: true,
  },
  {
    label: 'Item Quantity',
    regex: /quantity of items found/i,
    weight: 3,
    chase: false,
  },
  {
    label: 'Increased / Additional Rare Monsters',
    regex: /(increased|additional|more).*rare monsters?/i,
    weight: 3,
    chase: false,
  },
  {
    label: 'Item Rarity',
    regex: /rarity of items found/i,
    weight: 2,
    chase: false,
  },
  {
    label: 'Monster Pack Size',
    regex: /pack size/i,
    weight: 2,
    chase: false,
  },
  {
    label: 'Ritual Tribute / Reduced Reroll Cost',
    regex: /tribute|cost of rerolling/i,
    weight: 2,
    chase: false,
  },
  {
    label: 'Extra Shrine / Strongbox / Essence / Boss',
    regex: /additional (shrine|strongbox|essence|boss)|map boss/i,
    weight: 2,
    chase: false,
  },
];

export const WAYSTONE_MOD_PATTERNS: MapModPattern[] = [
  {
    label: 'Rare Monsters +1 Additional Modifier (Chase)',
    regex: /rare monsters?.*additional modifier/i,
    weight: 3,
    chase: true,
  },
  {
    label: 'Item Quantity',
    regex: /quantity of items found/i,
    weight: 3,
    chase: true,
  },
  {
    label: 'More / Increased Rare Monsters',
    regex: /(more|increased|additional).*rare monsters?/i,
    weight: 3,
    chase: true,
  },
  {
    label: 'Item Rarity',
    regex: /rarity of items found/i,
    weight: 2,
    chase: false,
  },
  {
    label: 'Monster Pack Size',
    regex: /pack size/i,
    weight: 2,
    chase: false,
  },
  {
    label: 'More Magic Monsters',
    regex: /(more|increased).*magic monsters?/i,
    weight: 2,
    chase: false,
  },
  {
    label: 'Waystone Drop Chance / Extra Content',
    regex: /waystone.*chance|additional (shrine|strongbox|essence|rogue exile)/i,
    weight: 2,
    chase: false,
  },
];

export const DEFAULT_CHANCE_BASES: ChanceBaseRule[] = [
  { id: 'cb-utility-belt', baseType: 'Utility Belt', targetUnique: 'Mageblood', enabled: true },
  { id: 'cb-heavy-belt', baseType: 'Heavy Belt', targetUnique: 'Headhunter', enabled: true },
  { id: 'cb-stellar-amulet', baseType: 'Stellar Amulet', targetUnique: 'Astramentis / Strugglescream', enabled: true },
  { id: 'cb-gold-ring', baseType: 'Gold Ring', targetUnique: "Ventor's Gamble / Andvarius", enabled: true },
  { id: 'cb-solar-amulet', baseType: 'Solar Amulet', targetUnique: 'Beacon of Azis / Fireflower', enabled: true },
  { id: 'cb-sapphire-ring', baseType: 'Sapphire Ring', targetUnique: 'Dream Fragments / Polcirkeln', enabled: true },
  { id: 'cb-unset-ring', baseType: 'Unset Ring', targetUnique: 'Bursting Decay', enabled: true },
  { id: 'cb-prismatic-ring', baseType: 'Prismatic Ring', targetUnique: 'The Taming', enabled: true },
  { id: 'cb-jade-amulet', baseType: 'Jade Amulet', targetUnique: 'Defiance of Destiny', enabled: true },
  { id: 'cb-azure-amulet', baseType: 'Azure Amulet', targetUnique: 'Ungil\'s Harmony / Chayula Amulet', enabled: true },
  { id: 'cb-gold-circlet', baseType: 'Gold Circlet', targetUnique: "Atziri's Disdain", enabled: true },
  { id: 'cb-plumed-focus', baseType: 'Plumed Focus', targetUnique: 'Rathpith Globe', enabled: true },
];

export function createEmptySlotRule(slot: EquipSlot): WishlistSlotRule {
  return {
    slot,
    status: 'wanted',
    targetBases: [],
    mustHaveMods: [],
    niceToHaveMods: [],
    minIlvl: 75,
  };
}

export function createEmptySlotsRecord(): Record<EquipSlot, WishlistSlotRule> {
  return {
    weapon1: createEmptySlotRule('weapon1'),
    offhand: createEmptySlotRule('offhand'),
    weapon2: { ...createEmptySlotRule('weapon2'), status: 'satisfied' },
    helmet: createEmptySlotRule('helmet'),
    body_armour: createEmptySlotRule('body_armour'),
    gloves: createEmptySlotRule('gloves'),
    boots: createEmptySlotRule('boots'),
    amulet: createEmptySlotRule('amulet'),
    ring1: createEmptySlotRule('ring1'),
    ring2: createEmptySlotRule('ring2'),
    belt: createEmptySlotRule('belt'),
    jewel: createEmptySlotRule('jewel'),
  };
}

export const PRESET_WISHLIST_MARKET: BuildWishlist = {
  id: 'market-only',
  name: 'Market Only (Allgemein / Profit Crafting)',
  archetype: 'Build-agnostisch / T15+ Economy',
  isPreset: true,
  slots: {
    weapon1: { ...createEmptySlotRule('weapon1'), status: 'satisfied' },
    offhand: { ...createEmptySlotRule('offhand'), status: 'satisfied' },
    weapon2: { ...createEmptySlotRule('weapon2'), status: 'satisfied' },
    helmet: { ...createEmptySlotRule('helmet'), status: 'satisfied' },
    body_armour: { ...createEmptySlotRule('body_armour'), status: 'satisfied' },
    gloves: { ...createEmptySlotRule('gloves'), status: 'satisfied' },
    boots: { ...createEmptySlotRule('boots'), status: 'satisfied' },
    amulet: { ...createEmptySlotRule('amulet'), status: 'satisfied' },
    ring1: { ...createEmptySlotRule('ring1'), status: 'satisfied' },
    ring2: { ...createEmptySlotRule('ring2'), status: 'satisfied' },
    belt: { ...createEmptySlotRule('belt'), status: 'satisfied' },
    jewel: { ...createEmptySlotRule('jewel'), status: 'satisfied' },
  },
  chanceBases: DEFAULT_CHANCE_BASES.map((cb) => ({ ...cb })),
};

export const PRESET_WISHLISTS: BuildWishlist[] = [
  PRESET_WISHLIST_MARKET,
];

export const SAMPLE_ITEMS: Array<{ label: string; text: string }> = [
  {
    label: '1.0 Echt-Fund: Pernicious Ashen Staff (Magic ilvl 79)',
    text: `Item Class: Staves
Rarity: Magic
Pernicious Ashen Staff
--------
Requires: Level 12
--------
Item Level: 79
--------
Grants Skill: Level 17 Firebolt
--------
{ Prefix Modifier "Pernicious" (Tier: 5) — Damage, Elemental, Cold }
Gain 36(31-36)% of Damage as Extra Cold Damage`,
  },
  {
    label: '1.0 Echt-Fund: Apostle Leggings (Normal ilvl 79)',
    text: `Item Class: Boots
Rarity: Normal
Apostle Leggings
--------
Armour: 134
Energy Shield: 37
--------
Requires: Level 70, 51 (unmet) Str, 51 Int
--------
Item Level: 79`,
  },
  {
    label: 'Chance-Base Watchlist: Heavy Belt (Normal ilvl 42)',
    text: `Item Class: Belts
Rarity: Normal
Heavy Belt
--------
Requires: Level 8
--------
Item Level: 42
--------
{ Implicit Modifier }
+25(20-30) to Strength`,
  },
  {
    label: 'T15+ Craft Candidate: Withered Wand (Rare ilvl 82)',
    text: `Item Class: Wands
Rarity: Rare
Blight Needle
Withered Wand
--------
Quality: +14% (augmented)
Sockets: S
--------
Requires: Level 78, 178 Int
--------
Item Level: 82
--------
Grants Skill: Level 18 Chaos Bolt
--------
{ Prefix Modifier "Occultist's" (Tier: 1) — Caster }
+4 to Level of all Chaos Spell Skills
{ Prefix Modifier "Runic" (Tier: 2) — Damage, Caster }
112(105-119)% more Spell Damage
{ Suffix Modifier "of Putrefaction" (Tier: 1) — Chaos }
49(41-57)% increased Decay inflicted
{ Suffix Modifier "of Finesse" (Tier: 2) — Caster, Speed }
24(21-25)% increased Cast Speed`,
  },
  {
    label: '1.0 Slot-Conflict Test: Druidic Focus (3/3 Prefixe ohne +1 Spell)',
    text: `Item Class: Foci
Rarity: Rare
Doom Ward
Druidic Focus
--------
Energy Shield: 245 (augmented)
--------
Requires: Level 75, 148 Int
--------
Item Level: 81
--------
{ Prefix Modifier "Resplendent" (Tier: 2) — Defences }
+88(78-95) to maximum Energy Shield
{ Prefix Modifier "Unfaltering" (Tier: 2) — Defences }
104(95-109)% increased Energy Shield
{ Prefix Modifier "Runic" (Tier: 3) — Damage, Caster }
68(60-74)% more Spell Damage
{ Suffix Modifier "of the Tempest" (Tier: 2) — Resistance, Elemental }
+39(36-41)% to Lightning Resistance`,
  },
  {
    label: '1.0 Jewel Test: Sapphire (4-Mod Tierless)',
    text: `Item Class: Jewels
Rarity: Rare
Soul Prism
Sapphire
--------
Item Level: 80
--------
{ Prefix Modifier "Shimmering" — Defences }
14(12-15)% increased maximum Energy Shield
{ Prefix Modifier "Dread" — Damage, Chaos }
13(10-15)% increased Chaos Damage
{ Suffix Modifier "of Rejuvenation" — Defences }
18(15-20)% faster start of Energy Shield Recharge
{ Suffix Modifier "of Casting" — Caster }
6(5-8)% increased Cast Speed`,
  },
];
