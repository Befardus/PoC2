import type { EquipSlot } from '../types/poe2';

export interface WishlistSuggestion {
  value: string;
  affix?: 'prefix' | 'suffix';
  hint?: string;
  aliases?: string[];
}

const WEAPON_BASES: WishlistSuggestion[] = [
  { value: 'Withered Wand', hint: 'Chaos Spell' },
  { value: 'Bone Wand', hint: 'Phys Spell' },
  { value: 'Volatile Wand', hint: 'Fire Spell' },
  { value: 'Searing Wand', hint: 'Fire Spell' },
  { value: 'Galvanic Wand', hint: 'Lightning Spell' },
  { value: 'Attuned Wand', hint: 'Caster' },
  { value: 'Reaping Staff', hint: 'Phys/Chaos Spell' },
  { value: 'Gelid Staff', hint: 'Cold Spell' },
  { value: 'Chiming Staff', hint: 'Caster' },
  { value: 'Rending Staff', hint: 'Caster' },
  { value: 'Rattling Sceptre', hint: 'Minion' },
  { value: 'Gothic Quarterstaff', hint: 'Attack' },
  { value: 'Dualstring Bow', hint: 'Attack' },
  { value: 'Gemini Bow', hint: 'Attack' },
  { value: 'Zealot Bow', hint: 'Attack' },
  { value: 'Bombard Crossbow', hint: 'Attack' },
];

export const SLOT_BASE_SUGGESTIONS: Record<EquipSlot, WishlistSuggestion[]> = {
  weapon1: WEAPON_BASES,
  weapon2: WEAPON_BASES,
  offhand: [
    { value: 'Druidic Focus', hint: 'Pure ES Focus' },
    { value: 'Crystal Focus', hint: 'Pure ES Focus' },
    { value: 'Tainted Focus', hint: 'Pure ES Focus' },
    { value: 'Runed Focus', hint: 'Pure ES Focus' },
    { value: 'Voodoo Focus', hint: 'Pure ES Focus' },
    { value: 'Focus', hint: 'Alle Focus-Bases' },
    { value: 'Tower Shield', hint: 'Armour Shield' },
    { value: 'Buckler', hint: 'Evasion Shield' },
    { value: 'Quiver', hint: 'Bow Offhand' },
  ],
  helmet: [
    { value: 'Gold Circlet', hint: 'Pure ES' },
    { value: 'Tiara', hint: 'Pure ES' },
    { value: 'Kamasa Tiara', hint: 'Pure ES' },
    { value: 'Ancestral Tiara', hint: 'Pure ES' },
    { value: 'Greathelm', hint: 'Armour' },
    { value: 'Hood', hint: 'Evasion' },
  ],
  body_armour: [
    { value: 'Feathered Raiment', hint: 'lvl 80 Pure ES' },
    { value: 'Sacramental Robe', hint: 'lvl 75 Pure ES' },
    { value: 'Vile Robe', hint: 'lvl 65 High Raw ES' },
    { value: 'Corsair Coat', hint: 'lvl 80 Ev, 5% MS' },
    { value: "Falconer's Jacket", hint: 'lvl 75 Ev/ES, 5% MS' },
    { value: 'Adorned Coat', hint: 'lvl 73 Ev, Bleed Immune' },
    { value: 'Warlord Cuirass', hint: 'lvl 80 Armour' },
    { value: 'Utzaal Cuirass', hint: 'lvl 75 Armour' },
    { value: 'Seastorm Mantle', hint: 'lvl 80 Ar/ES' },
    { value: 'Death Mantle', hint: 'lvl 75 Ar/ES, +1% Max Res' },
    { value: 'Conjurer Mantle', hint: 'lvl 70 Ar/ES, +Spirit' },
    { value: 'Thane Mail', hint: 'Ar/Ev' },
    { value: 'Death Mail', hint: 'Ar/Ev' },
    { value: 'Sacrificial Regalia', hint: '+1 Corrupted Gems' },
    { value: 'Grasping Mail', hint: 'Ring Mods' },
  ],
  gloves: [
    { value: 'Sirenscale Gloves', hint: 'Pure ES' },
    { value: 'Intricate Gloves', hint: 'Pure ES' },
    { value: 'Titan Mitts', hint: 'Armour' },
    { value: 'Stalker Gloves', hint: 'Evasion' },
  ],
  boots: [
    { value: 'Bound Sandals', hint: 'Pure ES' },
    { value: 'Silk Slippers', hint: 'Pure ES' },
    { value: 'Sekhema Sandals', hint: 'Pure ES' },
    { value: 'Dragonhide Boots', hint: 'Evasion' },
    { value: 'Apostle Leggings', hint: 'Ar/ES' },
  ],
  amulet: [
    { value: 'Stellar Amulet', hint: 'All Attr / Chance Base' },
    { value: 'Azure Amulet', hint: 'Mana / Chance Base' },
    { value: 'Solar Amulet', hint: 'Spirit Implicit' },
    { value: 'Gold Amulet', hint: 'Rarity Implicit' },
    { value: 'Amber Amulet', hint: 'Strength' },
    { value: 'Jade Amulet', hint: 'Dexterity' },
    { value: 'Lapis Amulet', hint: 'Intelligence' },
    { value: 'Absent Amulet', hint: '4-Mod Granted Skill' },
  ],
  ring1: [
    { value: 'Breach Ring', hint: 'Bis 50% Catalyst Quality' },
    { value: 'Amethyst Ring', hint: 'Chaos Res Implicit' },
    { value: 'Ruby Ring', hint: 'Fire Res Implicit' },
    { value: 'Sapphire Ring', hint: 'Cold Res Implicit' },
    { value: 'Topaz Ring', hint: 'Lightning Res Implicit' },
    { value: 'Two-Stone Ring', hint: 'Dual Res Implicit' },
    { value: 'Unset Ring', hint: '+1 Skill Socket' },
    { value: 'Iron Ring', hint: 'Flat Phys Implicit' },
    { value: 'Lazuli Ring', hint: 'Mana Implicit' },
  ],
  ring2: [
    { value: 'Breach Ring', hint: 'Bis 50% Catalyst Quality' },
    { value: 'Amethyst Ring', hint: 'Chaos Res Implicit' },
    { value: 'Ruby Ring', hint: 'Fire Res Implicit' },
    { value: 'Sapphire Ring', hint: 'Cold Res Implicit' },
    { value: 'Topaz Ring', hint: 'Lightning Res Implicit' },
    { value: 'Two-Stone Ring', hint: 'Dual Res Implicit' },
    { value: 'Unset Ring', hint: '+1 Skill Socket' },
    { value: 'Iron Ring', hint: 'Flat Phys Implicit' },
    { value: 'Lazuli Ring', hint: 'Mana Implicit' },
  ],
  belt: [
    { value: 'Heavy Belt', hint: 'Strength / Chance Base' },
    { value: 'Utility Belt', hint: 'Flask' },
    { value: 'Fine Belt', hint: 'Flask Effect' },
    { value: 'Rawhide Belt', hint: 'Life' },
    { value: 'Double Belt', hint: 'Charm Slots' },
  ],
  jewel: [
    { value: 'Sapphire', hint: 'INT / ES / Spell' },
    { value: 'Emerald', hint: 'DEX / Attack / Proj' },
    { value: 'Ruby', hint: 'STR / Life / Armour' },
  ],
};

const WEAPON_MODS: WishlistSuggestion[] = [
  // Caster Prefixes & Suffixes
  {
    value: 'to Level of all Spell Skills',
    affix: 'prefix',
    hint: '1.0: Prefix, Wand max +3 / Staff max +4',
    aliases: ['+spell', 'all spell skills', 'spell level'],
  },
  {
    value: 'to Level of all Chaos Spell Skills',
    affix: 'prefix',
    hint: '1.0: Prefix, Wand max +4 / Staff max +5',
    aliases: ['+chaos spell', 'chaos skills'],
  },
  {
    value: 'to Level of all Fire Spell Skills',
    affix: 'prefix',
    hint: '1.0: Prefix, Wand max +4 / Staff max +5',
    aliases: ['+fire spell'],
  },
  {
    value: 'to Level of all Cold Spell Skills',
    affix: 'prefix',
    hint: '1.0: Prefix, Wand max +4 / Staff max +5',
    aliases: ['+cold spell'],
  },
  {
    value: 'to Level of all Lightning Spell Skills',
    affix: 'prefix',
    hint: '1.0: Prefix, Wand max +4 / Staff max +5',
    aliases: ['+lightning spell'],
  },
  {
    value: 'to Level of all Physical Spell Skills',
    affix: 'prefix',
    hint: '1.0: Prefix, Wand max +4 / Staff max +5',
    aliases: ['+phys spell'],
  },
  {
    value: 'more Spell Damage',
    affix: 'prefix',
    hint: '1.0: "% more" statt "% increased"',
    aliases: ['increased spell damage', 'spell damage', 'spell dmg'],
  },
  {
    value: 'more Chaos Damage',
    affix: 'prefix',
    hint: '1.0: "% more" statt "% increased"',
    aliases: ['increased chaos damage', 'chaos damage'],
  },
  {
    value: 'more Fire Damage',
    affix: 'prefix',
    hint: '1.0: "% more" statt "% increased"',
    aliases: ['increased fire damage', 'fire damage'],
  },
  {
    value: 'more Cold Damage',
    affix: 'prefix',
    hint: '1.0: "% more" statt "% increased"',
    aliases: ['increased cold damage', 'cold damage'],
  },
  {
    value: 'more Lightning Damage',
    affix: 'prefix',
    hint: '1.0: "% more" statt "% increased"',
    aliases: ['increased lightning damage', 'lightning damage'],
  },
  {
    value: 'more Physical Damage',
    affix: 'prefix',
    hint: '1.0: "% more" (Caster)',
    aliases: ['phys spell damage'],
  },
  {
    value: 'as Extra Chaos Damage',
    affix: 'prefix',
    aliases: ['gain extra chaos', 'damage as extra chaos'],
  },
  {
    value: 'as Extra Cold Damage',
    affix: 'prefix',
    aliases: ['gain extra cold', 'damage as extra cold'],
  },
  {
    value: 'as Extra Fire Damage',
    affix: 'prefix',
    aliases: ['gain extra fire', 'damage as extra fire'],
  },
  {
    value: 'as Extra Lightning Damage',
    affix: 'prefix',
    aliases: ['gain extra lightning', 'damage as extra lightning'],
  },
  {
    value: 'increased Damage over Time',
    affix: 'prefix',
    hint: '1.0: Desecrated (Wand 74–89%)',
    aliases: ['dot', 'damage over time'],
  },
  { value: 'increased Decay inflicted', affix: 'suffix', aliases: ['decay'] },
  { value: 'Withered', affix: 'suffix', aliases: ['withered magnitude'] },
  { value: 'increased Cast Speed', affix: 'suffix', aliases: ['cast speed', 'cs'] },
  {
    value: 'Critical Hit Chance for Spells',
    affix: 'suffix',
    aliases: ['spell crit', 'crit chance'],
  },
  {
    value: 'Critical Damage Bonus for Spells',
    affix: 'suffix',
    aliases: ['spell crit damage', 'crit multi'],
  },
  { value: 'to maximum Mana', affix: 'prefix', aliases: ['mana'] },
  { value: 'increased Mana Regeneration Rate', affix: 'suffix', aliases: ['mana regen'] },
  // Attack & Sceptre
  {
    value: 'increased Physical Damage',
    affix: 'prefix',
    aliases: ['phys dmg', 'local phys'],
  },
  {
    value: 'Physical Damage',
    affix: 'prefix',
    hint: 'Flat Adds Phys',
    aliases: ['adds physical damage', 'flat phys'],
  },
  { value: 'Fire Damage', affix: 'prefix', hint: 'Flat Adds Fire', aliases: ['adds fire'] },
  { value: 'Cold Damage', affix: 'prefix', hint: 'Flat Adds Cold', aliases: ['adds cold'] },
  {
    value: 'Lightning Damage',
    affix: 'prefix',
    hint: 'Flat Adds Lightning',
    aliases: ['adds lightning'],
  },
  { value: 'Chaos Damage', affix: 'prefix', hint: 'Flat Adds Chaos', aliases: ['adds chaos'] },
  {
    value: 'to Level of all Melee Skills',
    affix: 'suffix',
    aliases: ['+melee', 'melee skills'],
  },
  {
    value: 'to Level of all Projectile Skills',
    affix: 'suffix',
    aliases: ['+proj', 'projectile skills'],
  },
  {
    value: 'to Level of all Attack Skills',
    affix: 'suffix',
    aliases: ['+attack', 'attack skills'],
  },
  { value: 'increased Attack Speed', affix: 'suffix', aliases: ['as', 'ias', 'attack speed'] },
  {
    value: 'increased Critical Hit Chance',
    affix: 'suffix',
    hint: '1.0: % increased local Crit',
    aliases: ['crit chance', 'local crit'],
  },
  {
    value: 'Critical Damage Bonus',
    affix: 'suffix',
    aliases: ['crit damage', 'crit multi'],
  },
  {
    value: 'to Level of all Minion Skills',
    affix: 'prefix',
    hint: 'Sceptre',
    aliases: ['+minion', 'minion skills'],
  },
  { value: 'to Spirit', affix: 'prefix', hint: 'Sceptre', aliases: ['spirit'] },
  {
    value: 'Allies in your Presence',
    affix: 'prefix',
    hint: 'Sceptre',
    aliases: ['allies damage', 'minion presence'],
  },
];

const SHARED_ARMOUR_MODS: WishlistSuggestion[] = [
  {
    value: 'to maximum Energy Shield',
    affix: 'prefix',
    aliases: ['es', 'flat es', 'energy shield'],
  },
  { value: 'increased Energy Shield', affix: 'prefix', aliases: ['% es', 'energy shield'] },
  {
    value: 'faster start of Energy Shield Recharge',
    affix: 'suffix',
    aliases: ['es recharge', 'recharge'],
  },
  { value: 'to maximum Life', affix: 'prefix', aliases: ['life', 'hp'] },
  { value: 'to Armour', affix: 'prefix', aliases: ['flat armour', 'armour'] },
  { value: 'increased Armour', affix: 'prefix', aliases: ['% armour'] },
  { value: 'to Evasion Rating', affix: 'prefix', aliases: ['flat evasion', 'evasion'] },
  { value: 'increased Evasion', affix: 'prefix', aliases: ['% evasion'] },
  { value: 'to Chaos Resistance', affix: 'suffix', aliases: ['chaos res', 'res'] },
  { value: 'to Fire Resistance', affix: 'suffix', aliases: ['fire res', 'res'] },
  { value: 'to Cold Resistance', affix: 'suffix', aliases: ['cold res', 'res'] },
  { value: 'to Lightning Resistance', affix: 'suffix', aliases: ['lightning res', 'res'] },
  { value: 'to Strength', affix: 'suffix', aliases: ['str', 'strength'] },
  { value: 'to Dexterity', affix: 'suffix', aliases: ['dex', 'dexterity'] },
  { value: 'to Intelligence', affix: 'suffix', aliases: ['int', 'intelligence'] },
  { value: 'to all Attributes', affix: 'suffix', aliases: ['all attr', 'attributes'] },
  { value: 'Rarity of Items found', aliases: ['rarity', 'mf'] },
];

const RING_MODS: WishlistSuggestion[] = [
  {
    value: 'increased Chaos Damage',
    affix: 'prefix',
    hint: '1.0: 35–40%',
    aliases: ['chaos damage'],
  },
  { value: 'increased Fire Damage', affix: 'prefix', hint: '1.0: 35–40%' },
  { value: 'increased Cold Damage', affix: 'prefix', hint: '1.0: 35–40%' },
  { value: 'increased Lightning Damage', affix: 'prefix', hint: '1.0: 35–40%' },
  {
    value: 'Physical Damage',
    affix: 'prefix',
    hint: 'Flat Attacks',
    aliases: ['adds physical damage', 'flat phys'],
  },
  {
    value: 'increased Cast Speed',
    affix: 'suffix',
    hint: '1.0: 21–24%',
    aliases: ['cast speed'],
  },
  { value: 'to maximum Life', affix: 'prefix', aliases: ['life'] },
  {
    value: 'to maximum Energy Shield',
    affix: 'prefix',
    aliases: ['es', 'energy shield'],
  },
  { value: 'to maximum Mana', affix: 'prefix', aliases: ['mana'] },
  { value: 'increased Mana Regeneration Rate', affix: 'suffix', aliases: ['mana regen'] },
  { value: 'to all Elemental Resistances', affix: 'suffix', aliases: ['all res', 'ele res'] },
  { value: 'to Chaos Resistance', affix: 'suffix', aliases: ['chaos res'] },
  { value: 'to Fire Resistance', affix: 'suffix', aliases: ['fire res'] },
  { value: 'to Cold Resistance', affix: 'suffix', aliases: ['cold res'] },
  { value: 'to Lightning Resistance', affix: 'suffix', aliases: ['lightning res'] },
  { value: 'to Strength', affix: 'suffix', aliases: ['str'] },
  { value: 'to Dexterity', affix: 'suffix', aliases: ['dex'] },
  { value: 'to Intelligence', affix: 'suffix', aliases: ['int'] },
  { value: 'to all Attributes', affix: 'suffix', aliases: ['all attr'] },
  { value: 'Rarity of Items found', aliases: ['rarity', 'mf'] },
];

export const SLOT_MOD_SUGGESTIONS: Record<EquipSlot, WishlistSuggestion[]> = {
  weapon1: WEAPON_MODS,
  weapon2: WEAPON_MODS,
  offhand: [
    {
      value: 'to Level of all Spell Skills',
      affix: 'prefix',
      hint: '1.0: Prefix, max +1 (Focus)',
      aliases: ['+spell', 'spell level'],
    },
    {
      value: 'more Spell Damage',
      affix: 'prefix',
      hint: '1.0: "% more" statt "% increased" (Focus)',
      aliases: ['increased spell damage', 'spell damage', 'spell dmg'],
    },
    {
      value: 'to maximum Energy Shield',
      affix: 'prefix',
      aliases: ['es', 'flat es', 'energy shield'],
    },
    { value: 'increased Energy Shield', affix: 'prefix', aliases: ['% es'] },
    {
      value: 'faster start of Energy Shield Recharge',
      affix: 'suffix',
      aliases: ['es recharge'],
    },
    { value: 'increased Cast Speed', affix: 'suffix', aliases: ['cast speed'] },
    { value: 'to Chaos Resistance', affix: 'suffix', aliases: ['chaos res'] },
    { value: 'to Fire Resistance', affix: 'suffix', aliases: ['fire res'] },
    { value: 'to Cold Resistance', affix: 'suffix', aliases: ['cold res'] },
    { value: 'to Lightning Resistance', affix: 'suffix', aliases: ['lightning res'] },
    { value: 'to all Elemental Resistances', affix: 'suffix', aliases: ['all res', 'ele res'] },
    { value: 'Block Chance', hint: 'Shield', aliases: ['block'] },
    { value: 'to maximum Life', affix: 'prefix', hint: 'Shield' },
    { value: 'to Armour', affix: 'prefix', hint: 'Shield' },
    { value: 'to Evasion Rating', affix: 'prefix', hint: 'Shield' },
    {
      value: 'to Level of all Projectile Skills',
      affix: 'suffix',
      hint: 'Quiver',
      aliases: ['+proj'],
    },
    {
      value: 'increased Damage with Bow Skills',
      affix: 'prefix',
      hint: 'Quiver',
      aliases: ['bow damage'],
    },
    { value: 'increased Attack Speed', affix: 'suffix', hint: 'Quiver', aliases: ['as', 'ias'] },
    { value: 'increased Projectile Speed', affix: 'suffix', hint: 'Quiver', aliases: ['proj speed'] },
    { value: 'Critical Hit Chance', affix: 'suffix', hint: 'Quiver', aliases: ['crit'] },
    { value: 'Critical Damage Bonus', affix: 'suffix', hint: 'Quiver', aliases: ['crit damage'] },
  ],
  helmet: [
    {
      value: 'to Level of all Minion Skills',
      affix: 'prefix',
      aliases: ['+minion', 'minion skills'],
    },
    { value: 'Critical Hit Chance', affix: 'suffix', aliases: ['crit'] },
    ...SHARED_ARMOUR_MODS,
  ],
  body_armour: [
    { value: 'to Spirit', affix: 'prefix', aliases: ['spirit'] },
    {
      value: 'Armour also applies to Elemental Damage',
      affix: 'suffix',
      aliases: ['armour ele'],
    },
    ...SHARED_ARMOUR_MODS,
  ],
  gloves: [
    {
      value: 'Critical Hit Chance',
      affix: 'suffix',
      hint: '1.0: Crit Chance statt Crit Damage Bonus',
      aliases: ['critical damage bonus', 'crit damage', 'crit'],
    },
    { value: 'increased Attack Speed', affix: 'suffix', aliases: ['as', 'ias'] },
    { value: 'to Level of all Melee Skills', affix: 'suffix', aliases: ['+melee'] },
    { value: 'Physical Damage', affix: 'prefix', hint: 'Flat Attacks' },
    { value: 'Fire Damage', affix: 'prefix', hint: 'Flat Attacks' },
    { value: 'Cold Damage', affix: 'prefix', hint: 'Flat Attacks' },
    { value: 'Lightning Damage', affix: 'prefix', hint: 'Flat Attacks' },
    ...SHARED_ARMOUR_MODS,
  ],
  boots: [
    {
      value: 'increased Movement Speed',
      affix: 'prefix',
      hint: 'T1 35% ab ilvl 82',
      aliases: ['ms', 'movespeed', 'movement', 'movement speed'],
    },
    ...SHARED_ARMOUR_MODS,
  ],
  amulet: [
    {
      value: 'to Level of all Spell Skills',
      affix: 'suffix',
      hint: '1.0: Suffix, T1 +3 ab ilvl 75',
      aliases: ['+spell', 'spell level'],
    },
    {
      value: 'to Level of all Projectile Skills',
      affix: 'suffix',
      aliases: ['+proj', 'projectile skills'],
    },
    { value: 'to Level of all Melee Skills', affix: 'suffix', aliases: ['+melee'] },
    { value: 'to Level of all Minion Skills', affix: 'suffix', aliases: ['+minion'] },
    { value: 'to Spirit', affix: 'prefix', aliases: ['spirit'] },
    {
      value: 'increased Spell Damage',
      affix: 'prefix',
      hint: '1.0: 39–45%',
      aliases: ['spell damage'],
    },
    {
      value: 'increased Cast Speed',
      affix: 'suffix',
      hint: '1.0: 21–24%',
      aliases: ['cast speed'],
    },
    { value: 'Critical Hit Chance', affix: 'suffix', aliases: ['crit'] },
    { value: 'Critical Damage Bonus', affix: 'suffix', aliases: ['crit damage'] },
    {
      value: 'to maximum Energy Shield',
      affix: 'prefix',
      aliases: ['es', 'energy shield'],
    },
    { value: 'increased maximum Energy Shield', affix: 'prefix', aliases: ['% es'] },
    { value: 'to maximum Life', affix: 'prefix', aliases: ['life'] },
    { value: 'to all Elemental Resistances', affix: 'suffix', aliases: ['all res', 'ele res'] },
    { value: 'to Chaos Resistance', affix: 'suffix', aliases: ['chaos res'] },
    { value: 'to Fire Resistance', affix: 'suffix', aliases: ['fire res'] },
    { value: 'to Cold Resistance', affix: 'suffix', aliases: ['cold res'] },
    { value: 'to Lightning Resistance', affix: 'suffix', aliases: ['lightning res'] },
    { value: 'to all Attributes', affix: 'suffix', aliases: ['all attr'] },
    { value: 'Rarity of Items found', aliases: ['rarity', 'mf'] },
  ],
  ring1: RING_MODS,
  ring2: RING_MODS,
  belt: [
    { value: 'to maximum Life', affix: 'prefix', aliases: ['life'] },
    { value: 'to maximum Energy Shield', affix: 'prefix', aliases: ['es', 'energy shield'] },
    { value: 'to Armour', affix: 'prefix', aliases: ['armour'] },
    { value: 'Charm Slots', aliases: ['charm'] },
    { value: 'to Chaos Resistance', affix: 'suffix', aliases: ['chaos res'] },
    { value: 'to Fire Resistance', affix: 'suffix', aliases: ['fire res'] },
    { value: 'to Cold Resistance', affix: 'suffix', aliases: ['cold res'] },
    { value: 'to Lightning Resistance', affix: 'suffix', aliases: ['lightning res'] },
    { value: 'to Strength', affix: 'suffix', aliases: ['str'] },
    { value: 'reduced Flask Charges used', affix: 'suffix', aliases: ['flask'] },
  ],
  jewel: [
    {
      value: 'increased maximum Energy Shield',
      affix: 'prefix',
      aliases: ['es', 'energy shield'],
    },
    {
      value: 'faster start of Energy Shield Recharge',
      affix: 'suffix',
      aliases: ['es recharge'],
    },
    { value: 'increased Chaos Damage', affix: 'prefix', aliases: ['chaos damage'] },
    { value: 'increased Spell Damage', affix: 'prefix', aliases: ['spell damage'] },
    { value: 'increased Elemental Damage', affix: 'prefix', aliases: ['ele damage'] },
    { value: 'increased Physical Damage', affix: 'prefix', aliases: ['phys damage'] },
    { value: 'increased Damage over Time', affix: 'prefix', aliases: ['dot'] },
    { value: 'increased Cast Speed', affix: 'suffix', aliases: ['cast speed'] },
    { value: 'increased Attack Speed', affix: 'suffix', aliases: ['as', 'ias'] },
    {
      value: 'Critical Damage Bonus',
      affix: 'suffix',
      hint: '1.0: Crit Chance rollt nicht auf Jewels',
      aliases: ['critical hit chance', 'crit chance', 'crit damage'],
    },
    { value: 'Withered', aliases: ['withered magnitude'] },
    { value: 'Mana on Kill', aliases: ['mana per enemy killed'] },
    { value: 'Block Chance', aliases: ['block'] },
    { value: 'Minion Damage', aliases: ['minion'] },
  ],
};

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(
        prev[j]! + 1,
        curr[j - 1]! + 1,
        prev[j - 1]! + cost,
      );
    }
    [prev, curr] = [curr, prev];
  }
  return prev[b.length]!;
}

export function filterSuggestions(
  suggestions: WishlistSuggestion[],
  query: string,
  selectedValues: string[],
  limit = 8,
): WishlistSuggestion[] {
  const selectedLower = new Set(selectedValues.map((v) => v.trim().toLowerCase()));
  const available = suggestions.filter((s) => !selectedLower.has(s.value.toLowerCase()));

  const q = query.trim().slice(0, 120).toLowerCase();
  if (!q) {
    return available.slice(0, limit);
  }

  const tokens = q.split(/\s+/).filter(Boolean).slice(0, 10);
  const scored: Array<{ suggestion: WishlistSuggestion; score: number }> = [];

  for (const s of available) {
    const valLower = s.value.toLowerCase();
    const aliasesLower = (s.aliases ?? []).map((a) => a.toLowerCase());
    let score = 0;

    if (valLower.startsWith(q)) {
      score = 100;
    } else if (valLower.includes(q)) {
      score = 80;
    } else if (aliasesLower.some((a) => a.startsWith(q) || a.includes(q))) {
      score = 70;
    } else if (tokens.length > 0) {
      const words = [valLower, ...aliasesLower]
        .join(' ')
        .split(/[^a-z0-9+%]+/)
        .filter(Boolean);

      let totalDist = 0;
      let allMatched = true;

      for (const tok of tokens) {
        if (valLower.includes(tok) || aliasesLower.some((a) => a.includes(tok))) {
          continue;
        }
        const maxDist = tok.length >= 6 ? 2 : tok.length >= 3 ? 1 : 0;
        if (maxDist === 0) {
          allMatched = false;
          break;
        }
        let best = maxDist + 1;
        for (const w of words) {
          if (Math.abs(w.length - tok.length) > maxDist) continue;
          const d = levenshtein(tok, w);
          if (d < best) best = d;
        }
        if (best <= maxDist) {
          totalDist += best;
        } else {
          allMatched = false;
          break;
        }
      }

      if (allMatched) {
        score = Math.max(1, 50 - totalDist);
      }
    }

    if (score > 0) {
      scored.push({ suggestion: s, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.suggestion);
}

export function getSlotModWarnings(slot: EquipSlot, mods: string[]): string[] {
  const warnings: string[] = [];

  if (slot === 'weapon1' || slot === 'weapon2' || slot === 'offhand') {
    if (
      mods.some((m) =>
        /increased\s+(spell|chaos|fire|cold|lightning|elemental)\s+damage/i.test(m),
      )
    ) {
      warnings.push(
        'PoE2 1.0 Hinweis: Auf Wands, Staves & Foci rollt Spell-/Elemental-/Chaos-Damage als "% more Damage" (z. B. "more Spell Damage" statt "increased Spell Damage").',
      );
    }
  }

  if (slot === 'gloves') {
    if (mods.some((m) => /critical damage bonus/i.test(m))) {
      warnings.push(
        'PoE2 1.0 Hinweis: Gloves rollen kein Critical Damage Bonus mehr — nutze stattdessen "Critical Hit Chance".',
      );
    }
  }

  if (slot === 'jewel') {
    if (mods.some((m) => /critical\s+(hit\s+)?chance/i.test(m))) {
      warnings.push(
        'PoE2 1.0 Hinweis: Critical Hit Chance rollt nicht mehr auf Jewels.',
      );
    }
  }

  return warnings;
}
