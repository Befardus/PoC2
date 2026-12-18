# PoE2 1.0 Crafting Rules Reference

- **Baseline Patch:** `1.0.0` (Conquerors of Wraeclast, launched 2026-12-11)
- **Last Verified:** `2026-12-16`

Entries marked `[VERIFIED 1.0]` below were checked against 1.0 patch notes and datamining. Any modifier slot, cap, or ilvl threshold NOT marked `[VERIFIED 1.0]` must be checked live per Step 0b of `SKILL.md`.

## 1.0 Breaking Changes vs. Early Access `[VERIFIED 1.0]`

Review this table first to prevent outdated 0.1-0.5.5 habits from contaminating crafting plans:

| Area / Slot | Outdated EA Knowledge (WRONG) | Verified 1.0 Behavior `[VERIFIED 1.0]` |
| :--- | :--- | :--- |
| Focus (`+Spell Skills`) | Suffix, up to `+2` | **Prefix**, capped at **`+1 to Level of all Spell Skills`** (min ilvl 33) |
| Wand (`+Spell Skills`) | Suffix, up to `+4` All / `+5` specific | **Prefix**, capped at **`+3` All Spell Skills** / **`+4` specific type** (e.g., Chaos) |
| Staff (`+Spell Skills`) | Suffix, up to `+6` All / `+7` specific | **Prefix**, capped at **`+4` All Spell Skills** / **`+5` specific type** |
| Amulet (`+Spell Skills`) | Suffix, up to `+3` | Remains **Suffix**, up to **`+3` All Spell Skills** (T1 at ilvl 75) |
| Wand / Staff / Focus Damage | `% increased Spell / Ele / Chaos Damage` | Damage prefixes now roll **`% more Damage`** of the respective type |
| Crafted & Desecrated Limit | Stacking multiple Essences | Strictly max **1 Crafted Mod** (Essence/Alloy) + max **1 Desecrated Mod** (Abyss) |
| Fracturing Orb & Desecration | 1-in-3 trick with a Desecrated mod | Requires **at least 4 fracturable mods**; **Desecrated mods cannot be fractured** (1-in-4 odds) |
| Essence of the Breach & Quality | Removable `+20% max Quality`; 40% cap | `+20% max Quality` is now **Fractured** (permanently locks Forgemarks); Quality cap raised to **50%** |
| Fluxes (Elemental / Void) | Could create multiple mods of same type | Converts only **one** random modifier into its type (no stacking same type) |
| Jewels (Major Overhaul) | 5-mod Jewels via Ancient Liquid Contempt; Crit Chance rollable | **5-mod Jewels removed** (extra slot is now **Fractured**, cap stays 4); **Critical Hit Chance** (plus single-weapon AS, Bleed/Blind/Daze/Incision) **no longer roll**; radius jewels reduced by `-30%` radius |
| Gloves (Crit Swap) | Critical Damage Bonus rollable | **Critical Damage Bonus removed**; **Critical Hit Chance** now rolls on Gloves instead |
| Martial Weapons (Crit & 2H) | Flat `+%` local Crit; 2H ~1.4x 1H | Local Crit is now **`% increased local Crit Chance`** (T1 57-66%, scales with base crit); 2H added damage reduced ~9% (~1.3x 1H) |
| Armour / Jewellery Values | Body Life ~214; Amu Spell ~30%; Ring Ele/Chaos ~30%; Cast Speed 28% | Body T1 Life **`225-250`**; Amulet Spell Damage **`39-45%`**; Ring Ele/Chaos **`35-40%`**; Jewellery Cast Speed lowered to **`21-24%`**; *Swift Alloy* no longer grants Flask Charges/sec on Belts |
| Omens & Benches | Crystallisation for Essences only; Act 3 Reforging Bench | *Sinistral/Dextral Crystallisation* now also works with **Alloys**; Abyssal Omens rarer (scale with Quantity); Act 3 3-to-1 bench = **Forgemaster's Bench**, Act 1 Forgemarks/Bloodvials = **Varric's Reforging Bench** |

## Core Structural Limits `[VERIFIED 1.0]`

- **Upward rarity only:** No Orb of Scouring and no Orb of Alteration exist. Normal -> Magic (max 1 Prefix, 1 Suffix) -> Rare (max 3 Prefixes, 3 Suffixes; Jewels max 2 Prefixes, 2 Suffixes).
- **One Crafted Mod limit:** Maximum one Crafted modifier (light-blue line from an Essence or Alloy). You cannot apply a second Perfect Essence without removing the existing Crafted mod first.
- **One Desecrated Mod limit:** Maximum one Desecrated modifier (Abyss / Well of Souls), which coexists alongside the 1 Crafted modifier.
- **Fractured lock:** Fractured modifiers cannot be removed, rerolled, or altered by orbs. Any item with at least one Fractured modifier cannot receive Forgemarks or Bloodvials.
- **Corrupted lock:** Corrupted items cannot be modified with standard crafting orbs. Finish quality, sockets, and runes before considering a Vaal Orb.

## Tiered Currencies (Minimum Modifier Level Floors) `[VERIFIED 1.0]`

Tiered orbs cut out low-tier rolls while the item's `ilvl` remains the ceiling. Only spend them on high-ilvl T15+ bases. Regular Jewels have no mod tiers, so never waste Greater or Perfect orbs on them.

| Currency Family | Greater Min Mod Level | Perfect Min Mod Level |
| :--- | :--- | :--- |
| Orb of Transmutation / Augmentation | 44 | 70 |
| Regal Orb / Exalted Orb / Chaos Orb | 35 | 50 |

## Essences `[VERIFIED 1.0]`

- **Lesser / Normal / Greater Essences:** Applied to **Magic** items. Upgrade to Rare and add a guaranteed Crafted modifier. In structured crafting, Greater Essences replace blind Regal Orbs.
- **Perfect / Special Essences:** Applied to **Rare** items. Remove one random modifier and add a guaranteed Crafted modifier (subject to the 1 Crafted Mod limit; steer removal with *Omen of Sinistral/Dextral Crystallisation*).
- **Essence of the Breach:** Adds a **Fractured** `+20% max Quality` modifier, permanently blocking Forgemarks.

## Directional Omens (Activate in Inventory Before Using Orb) `[VERIFIED 1.0]`

- **Sinistral = Prefix**, **Dextral = Suffix**.
- **Exaltation:** *Omen of Sinistral/Dextral Exaltation* (force side), *Omen of Greater Exaltation* (adds 2 mods if 2 slots open), *Omen of Catalysing Exaltation*.
- **Removal / Reroll:** *Omen of Sinistral/Dextral Annulment*, *Omen of Sinistral/Dextral Erasure* (Chaos Orb removes only Prefix/Suffix), *Omen of Whittling* (Chaos Orb removes lowest-level mod).
- **Essence & Alloy steering:** *Omen of Sinistral/Dextral Crystallisation* (forces Perfect Essence or Alloy removal onto Prefix/Suffix).
- **Abyss / Desecration:** *Omen of Sinistral/Dextral Necromancy* (forces Desecrated mod onto Prefix/Suffix), *Omen of Echoes* / *Omen of Abyssal Echoes* (reroll the 3 unveil choices once), *Omen of Light* (cleanly removes a Desecrated mod so you can retry).

## Abyss Desecration (Well of Souls) `[VERIFIED 1.0]`

- Apply the matching bone (e.g., *Preserved Jawbone* / *Ancient Jawbone* for weapons, *Preserved Rib* for armour, *Preserved Collarbone* for jewellery) to add an unrevealed Desecrated mod, then unveil 1 of 3 choices at the Well of Souls.
- Combining *Omen of Sinistral/Dextral Necromancy* with Desecration fills the last slot on one side deterministically, allowing subsequent Exalts to hit the opposite side without needing Exaltation Omens.
- On Wands in 1.0, Desecrated Prefix includes `74-89% increased Damage over Time` `[VERIFIED 1.0]`.

## 1.0 Forgemarks and Bloodvials (Varric's Reforging Bench) `[VERIFIED 1.0]`

Do not confuse **Varric's Reforging Bench** (Act 1, Conquerors of Wraeclast Fractured Reforging) with the **Forgemaster's Bench** (Act 3, 3-to-1 combiner, which outputs the lowest ilvl of the 3 inputs).

- **How it works:** Unequip a Rare item with **zero Fractured modifiers**. Mark every unwanted modifier with a Forgemark (and optionally 1 unwanted Suffix with a Bloodvial). Reforge once at Varric's Reforging Bench: every marked mod rerolls randomly and becomes **Fractured**.
- **Critical one-shot rule:** An item gets **only one reforge** because the resulting fractured mods permanently block all further marks. Always mark **all** bad modifiers before clicking Reforge. Unmarked good modifiers remain untouched and can still be crafted afterwards.
- **Upgrading Forgemarks** (*Crimson Copper*, *Crimson Leather*, *Crimson Silver*) only work up to ilvl 35 (campaign only - ignore for T15+ crafting).

### Forgemark Matrix `[VERIFIED 1.0]`

| Item Group | Base (Any Mod Level) | Greater (Mod Level 35+) | Perfect (Mod Level 50+) |
| :--- | :--- | :--- | :--- |
| Weapon or Quiver | Crimson Iron | Sanguine Iron | Sovereign Iron |
| Armour or Belt | Scarlet Hide | Incurable Hide | Undying Hide |
| Amulet or Ring | Vermilion Gold | Auric Gold | Eternal Gold |
| Rare Jewel | Raw Bloodstone | None | None |

### Bloodvials (Endgame Sanguar Bosses)

- Limit: **1 Bloodmark per item**, **Suffix only**, reveals a fractured Bloodforged mod with **minimum modifier level 65** from that vial's exclusive pool `[VERIFIED 1.0]`.
- Exact slot eligibility and mod pools for specific Bloodvials (*Komaki*, *Eldra*, *Rithva*, *Sevira*) should be live-verified on `poe2db.tw` before spending a Bloodvial.
