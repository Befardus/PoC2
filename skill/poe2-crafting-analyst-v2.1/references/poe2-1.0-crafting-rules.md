# PoE2 1.0 Crafting Rules Reference

- **Baseline Patch:** `1.0.0` (Conquerors of Wraeclast, launched 2026-12-11)
- **Last Verified:** `2026-12-31`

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
| Homogenising Omens | *Omen of Homogenising Exaltation / Coronation* deterministic tag crafting | **Removed in 0.4** — completely out of drop pools; **NEVER recommend** |

## Core Structural Limits `[VERIFIED 1.0]`

- **Upward rarity only:** No Orb of Scouring and no Orb of Alteration exist. Normal -> Magic (max 1 Prefix, 1 Suffix) -> Rare (max 3 Prefixes, 3 Suffixes; Jewels max 2 Prefixes, 2 Suffixes).
- **One Crafted Mod limit (Exception: `Astrid's Creativity`):** Normally maximum one Crafted modifier (light-blue line from an Essence or Alloy). You cannot apply a second Perfect Essence/Alloy without removing the existing Crafted mod first — **unless** you socket **`Astrid's Creativity`** (Augment/Rune, Drop Level 65, *"Can have 1 additional Crafted Modifier"*) into an Augment Socket, which legally unlocks **2 Crafted Mods** on the same item (e.g., `Greater Essence of Sorcery` + `Transcendent Alloy`).
- **One Desecrated Mod limit:** Maximum one Desecrated modifier (Abyss / Well of Souls), which coexists alongside Crafted modifiers. On normal Rares, `Omen of Light + Orb of Annulment` can be repeated as many times as needed in a loop (no per-item cap; only special Unique Jewels like `Undying Hate` trigger Unstable Desecration).
- **Fractured lock:** Fractured modifiers cannot be removed, rerolled, or altered by orbs. Any item with at least one Fractured modifier cannot receive Forgemarks or Bloodvials.
- **Corrupted lock:** Corrupted items cannot be modified with standard crafting orbs. Finish quality, sockets, and runes before considering a Vaal Orb.
- **`Orb of Alchemy` on Magic items:** Works on both **Normal and Magic** items — wipes existing Magic modifiers and rolls 4 fresh random modifiers (useful low-cost regamble for bricked top/wishlist Magic bases instead of vendoring immediately).
- **Deterministic 0-Omen side blocking:**
  - **1-mod Magic:** `Orb of Augmentation` guarantees the open side (`1P/0S` → 100% Suffix; `0P/1S` → 100% Prefix). Never Regal a 1-mod Magic item by mistake (yields a 2-mod Rare instead of a 3-mod Rare).
  - **Rare 3/3 side block:** With 3/3 Suffixes and an open Prefix, the next `Exalted Orb` or `Abyssal Bone` hits a **Prefix** with 100% certainty (and 3/3 Prefixes guarantees a **Suffix**) — no `Sinistral/Dextral` Omen needed.
  - **`5/6` rule (CRITICAL):** At **`5/6` mods** (only 1 open affix slot total on the item), the opposite side is **always** already `3/3` full — **NEVER** recommend `Omen of Sinistral/Dextral Exaltation` or `Omen of Sinistral/Dextral Necromancy` for the 6th mod (it is 100% deterministic for free!).
  - **Full 6/6 Rare Desecration:** Applying an Abyssal Bone to a full 6-mod Rare randomly overwrites 1 existing modifier.
- **Socket Caps (`Artificer's Orb`) `[VERIFIED 1.0]`:**
  - **1 Socket max:** 1H Weapons (One Hand Swords, Wands, Daggers, One Hand Maces, Sceptres, Spears), Foci, Shields, Helmets, Gloves, Boots.
  - **2 Sockets max:** 2H Weapons (Staves, Quarterstaves, Bows, Crossbows, Two Hand Swords/Maces) & Body Armours.
  - *(More sockets only via Exceptional Drops or Vaal Corruption.)*
- **Quality & Chance notes:** `Blacksmith's Whetstone` increases **local Physical Damage only** (no effect on pure elemental weapons). `Orb of Chance` is **`ilvl`-independent** (any white drop of a Chance Base works).
- **Pre-Fracture & Post-Craft Divining (EV Stop-Rule):** Always `Divine Orb` an anchor mod (e.g., T1 Spirit) to max roll **before** applying a `Fracturing Orb` (fractured values are permanently frozen). After finishing a craft, fractured mods and fixed-tier mods (`+3/+4 Spell Skills`) do not change when Divining. **Divine EV Rule:** Estimate expected Divine cost as the product of remaining variable roll ranges (e.g., `1/6 × 1/7 = ~42 Divines` average); once headline rolls (MS, CDR, +Skills) hit max/near-max, **settle** on secondary rolls (e.g., Life) instead of burning dozens of Divines.
- **Pre-Corrupt Sequence (Rares & Uniques):** Before using a `Vaal Orb` (or `Omen of Putrefaction`), always finish irreversible steps in order:
  - **Finished Rares:** `20% Quality` → `Artificer's Sockets` → `Verisium / Alloy / Enchant` → `Divine` → `Corrupt` (Runes/Augments can still be socketed after corruption).
  - **Uniques with `Grants Skill:`:** `Sockets / Links` → `Quality` → **`Perfect Flux`** (upgrades granted skill to Level 20 — often 2–3+ Divines flip-profit on its own) → `Corrupt`.
- **Mid-Craft Settle-and-Sell Bailout:** When a high-end craft hits a strong off-target T1/T2 roll (e.g., T2 32% MS instead of 35% MS), evaluate selling the half-finished craft to recover capital and starting a fresh base rather than burning Annuls/Whittling to force perfection.
- **Trade Listing Polish:** Apply Quality and Sockets/Runes before listing finished gear on Trade to raise visible base defence/DPS in search filters; strong 2-mod Magic bases also sell cleanly as-is to crafters.

## Tiered Currencies (Minimum Modifier Level Floors) `[VERIFIED 1.0]`

Tiered orbs cut out low-tier rolls while the item's `ilvl` remains the ceiling. Only spend them on high-ilvl T15+ bases. Regular Jewels have no mod tiers, so never waste Greater or Perfect orbs on them.

| Currency Family | Greater Min Mod Level | Perfect Min Mod Level |
| :--- | :--- | :--- |
| Orb of Transmutation / Augmentation | 44 | 70 |
| Regal Orb / Exalted Orb / Chaos Orb | 35 | 50 |

## Essences `[VERIFIED 1.0]`

- **`Regal Orb` vs. Essences (`1 Crafted Mod` clarity):** A **`Regal Orb`** (Magic → Rare) does **NOT** consume the `1 Crafted Mod` slot. **Lesser / Normal / Greater Essences** upgrade **Magic → Rare** (add 1 guaranteed mod, consume `1 Crafted Mod`). **Perfect / Special Essences & Alloys** apply to **Rare** items (**remove 1 random mod** and add 1 guaranteed mod, consume `1 Crafted Mod`).
- **Lesser / Normal / Greater Essences:** Applied to **Magic** items. Upgrade to Rare and add a guaranteed Crafted modifier. In structured crafting, Greater Essences replace blind Regal Orbs.
- **Perfect / Special Essences & Cross-Side Crystallisation:** Applied to **Rare** items. Remove one random modifier and add a guaranteed Crafted modifier (subject to the 1 Crafted Mod limit; steer removal with *Omen of Sinistral/Dextral Crystallisation*).
  - **Cross-Side Lock Pattern `[VERIFIED 1.0]`:** When 2/3 Suffixes are finished (1 Fractured + 1 Rolled) and the 3rd Suffix is open, place disposable Prefixes on the item and apply a **Suffix Essence** (e.g., `Essence of Horror`) with **`Omen of Sinistral Crystallisation`**. It removes a Prefix (keeping your unfractured Suffix 100% safe) and deterministically fills the 3rd Suffix slot to close `3/3` Suffixes. (Works symmetrically in reverse with `Dextral Crystallisation` + Prefix Essence.)
- **Essence of the Breach (Rings & Amulets ONLY — NEVER recommend on Weapons, Armours, Belts, or Jewels!):** Adds a **Fractured** `+20% max Quality` modifier, permanently blocking Forgemarks.
- **Duplicate-mod blocker & synergies:** Essences cannot apply a damage/modifier type that already exists on the item (e.g., no `Essence of Flames` if flat Fire already exists; no `Greater Essence of Sorcery` if `% Spell Damage` already exists). Key multiplicative combos:
  - Magic Attack weapon with high `% increased Physical Damage` (no flat phys) → `Essence of Abrasion` (scales locally multiplicatively).
  - Magic Armour / Focus with high flat Armour/EV/ES (no `% local defence`) → `Essence / Greater Essence of Enhancement`.
  - Magic Wand / Staff with `+Skills` or `Gain Extra` (no Spell Damage) → `Greater Essence of Sorcery`.
- **Campaign & 1-Crafted-Slot planning:** Essences can raise an item's `Requires Level`. If planning a `Perfect Essence of Battle` (`+3 Attack Skills`) later on a weapon, upgrade Magic → Rare with a `Regal Orb` instead of burning the 1 Crafted slot early (or remove/override with Crystallisation later).
- **Pure-ES vs. Armour/Evasion rule:** Never recommend Life Essences on Pure-ES gear (use ES/Defence or Resistance Essences instead); Armour/Evasion gear pairs best with Life or Resistance Essences.

## Directional & High-End Omens (`Ritual` & Abyss) `[VERIFIED 1.0]`

Activate in inventory before applying the target orb/bone. Note: *Omen of Homogenising Exaltation / Coronation* were removed in 0.4 — never recommend them.

- **Side Steering:** **Sinistral = Prefix**, **Dextral = Suffix**.
- **Exaltation:** *Omen of Sinistral/Dextral Exaltation* (force side), *Omen of Greater Exaltation* (adds 2 mods if `>= 2` slots open — **arbitrage rule:** whenever `price(Omen of Greater Exaltation) < price(Greater/Perfect Exalted Orb)`, `1× Omen + 1× Exalt` strictly saves currency vs. `2× Exalt`!), *Omen of Catalysing Exaltation* (consumes Catalyst Quality on Rings/Amulets to strongly bias matching tags when paired with `Sinistral/Dextral Exaltation` + `Perfect Exalted Orb`, though **not 100% guaranteed**).
- **Removal / Reroll (Cost Pivot, Magic-Base Sniping & Whittling Traps):**
  - *Omen of Sinistral/Dextral Annulment*, *Omen of Sinistral/Dextral Erasure* (Chaos Orb removes only Prefix/Suffix), *Omen of Whittling* (Chaos Orb removes lowest-level mod).
  - **Magic-Base Prefix/Suffix Sniping (`Sinistral/Dextral Annulment` on Magic):** If a Magic base hits a rare target Suffix (e.g., `+2 Projectile Skills` on Gloves) with a dead Prefix, use `Omen of Sinistral Annulment` + `Perfect Orb of Augmentation` to cleanly reroll the Prefix while protecting the rare Suffix.
  - **Dynamic Annul vs. Chaos Pivot:** In multi-divine Prefix/Suffix finishing, compare live prices of `Sinistral/Dextral Annulment` vs. `Sinistral/Dextral Erasure` (+ Chaos) — if Annuls are overpriced, pivot to directional Chaos (`Erasure`) until hitting 1 keeper mod, then `Omen of Whittling` for the 2nd mod, then `5/6` Desecrate + `Omen of Light` for the 3rd.
  - **`Omen of Whittling` Mod-Level Tie, Essence Trap & `ilvl 81/82` Side Lock `[VERIFIED 1.0]`:** Before clicking `Omen of Whittling`, verify that the unwanted mod has a **strictly lower** modifier level than all keeper mods (including any applied **Essence** mod!). Equal minimum modifier levels (e.g., `60 vs. 60`) turn Whittling into a **50/50** gamble instead of deterministic removal. **Pro Side-Lock:** On Armour, finishing Suffixes first with **Double T1 Ele Res (`ilvl 82`)** or **T1 Chaos Res (`ilvl 81`)** keeps Suffix mod-levels above almost all Prefix rolls so `Omen of Whittling` safely targets Prefixes only (note: T2 Ele Res is `ilvl 71` and can still be hit).
  - **Price-Dynamic Desecration Reroll (`Whittling` vs. `Omen of Light`) `[VERIFIED 1.0]`:** Always compare live `<currency_rates>` before clearing a missed Well of Souls unveil:
    - If **`price(Omen of Whittling) + Chaos < price(Omen of Light) + Annul + Bone`** *and* all keeper mods have strictly higher modifier levels, deliberately unveil the **lowest-mod-level** junk option so `Omen of Whittling + Greater Chaos Orb` strips only the desecrated mod (with upside to roll a target mod directly).
    - If `Omen of Light` is cheaper (or keeper mod levels would be at risk), stick to the clean **`Omen of Light + Orb of Annulment`** loop.
- **Essence & Alloy Steering:** *Omen of Sinistral/Dextral Crystallisation* (forces Perfect Essence, Corrupted Essence, or Alloy removal onto Prefix/Suffix).
- **High-End Finish / Min-Max:** *Omen of Sanctification* (next Divine Orb Sanctifies a Rare, rolling each mod independently to **80–120%** of its usual range — high-variance min-max gamble), *Omen of Chance* (protects base on failed Chance Orb), *Omen of the Blessed*, *Omen of the Ancients*.
- **Map / Tablet Chaos Omens:** *Omen of Chaotic Quantity*, *Omen of Chaotic Rarity*, *Omen of Chaotic Effectiveness*, *Omen of Chaotic Monsters* (for high-end Waystone/Tablet juice crafts).

## Abyss Desecration (Well of Souls) `[VERIFIED 1.0]`

- **Bone Tiers:**
  - *Gnawed Bones* (`Gnawed Jawbone/Rib/Collarbone`): Low-tier campaign bones (`Maximum Item Level: 64`) — skip in endgame crafting.
  - *Preserved Bones*: Standard endgame pool (`Preserved Jawbone` = Weapons/Quivers, `Preserved Rib` = Armour **incl. Focus**, `Preserved Collarbone` = Jewellery, `Preserved Cranium` = Jewels).
  - ***Ancient* Bones** (`Ancient Jawbone`, `Ancient Rib`, `Ancient Collarbone`): High-end boss-sourced bones imposing a **minimum modifier level 40+** floor (`Rib` covers Armour **incl. Focus**) — consider for T15+/Pinnacle bases when ROI justifies cost.
  - ***Altered Collarbone*** (`AbyssalBenchTicketBreach`) `[VERIFIED 1.0]` — Otherworldly Jewellery Desecration pools:
    - **Amulet (4 Mods — 2P / 2S):** Prefixes: `Tul's` (`Gain 10–20% of Physical Damage as Extra Cold Damage`), `Uul-Netol's` (`Inflict Anaemia on Hit, increasing additional Life Loss from Corrupted Blood by 2–3%`). Suffixes: `of Xoph` (`+4–5% to Fire Spell Critical Hit Chance`), `of Esh` (`Sealed Skills have +1 to maximum Seals`).
    - **Ring (16 Mods — 8P / 8S):** Key Prefixes: `Storm Chaser's / Fire Breather's / Tempest Rider's` (`Gain 8–12% of Damage as Extra Lightning/Fire/Cold Damage with Spells`), `Soul Stealer's` (`Spells Gain 8–12% of Damage as extra Chaos Damage`), `Burdensome` (`8–12% of Damage is taken from Mana before Life`), `Dedicated` (`23–30%` Offering Buff effect), `Scratching` (Minions Break Armour `2–4%`), `Contaminating` (Minions Damaging Ailment Magnitude `35–45%`). Key Suffixes: `of Amplification` (`+1 max Elemental Infusions`), `of Multitudes` (`+1 Temp Minion Limit`), `of Punctuality` (`20–30%` Minion Command Skill Speed), `of Invigoration` (`21–29%` Minion CDR), `of the Cabal` (`40–50%` Surpassing Puppet Master), `of Drenching` (`25–35%` Exposure Effect), `of Vastness` (`25–35%` Invocated Max Energy), `of Lancing` (`20–30%` Spell Impale Magnitude).
    - **Belt (16 Mods — 7P / 9S):** Key Prefixes: `Erupting / Energising / Glacial` (`41–59%` Fire/Lightning/Cold Damage after collecting matching Infusion in past 8s), `Unshackling` (`20–39%` Archon Buff effect), `Instructor's` (`7–12%` Minion Damage per Command Skill), `Monstrous` (Gigantic Revived Minions), `Underling's` (`5%` Hit Damage taken from Spectres' Life). Key Suffixes: `of Scattering` (`+50–100%` Minion extra Projectile), `of Expectation` (`21–35%` Seal gain frequency), `of Reverberation` (`40–50%` not remove Elemental Infusions), `of Imbuing` (`30–40%` Spell Ele Ailment Magnitude), `of Exertion` (`40–50%` Archon Buff duration), `of Unending` (`35–50%` Archon of Undeath on Offering), `of Coherence` (`7–10%` Minion Reservation Efficiency), `of Ravaging` (Minions' Strikes Melee Splash), `of Binding` (`35–49%` Minion Duration).
- **Abyss Steering & Utility Omens:**
  - *Omen of Sinistral/Dextral Necromancy* (forces Desecrated mod onto Prefix/Suffix — fills the last slot on one side deterministically so later Exalts hit the opposite side).
  - *Omen of Abyssal Echoes* (rerolls the 3 unveil choices once at the Well of Souls).
  - *Omen of Light* (**modifies your next `Orb of Annulment`** to remove **only Desecrated modifiers** — `Omen of Light + Orb of Annulment` is a 100% safe removal without risking other mods; very expensive, strictly check ROI against item value).
  - *Omen of Putrefaction* (replaces **all** modifiers on an item with up to 6 unrevealed Desecrated modifiers and **Corrupts** it — strong `ilvl 65+` profit craft. **CRITICAL PRE-FLIGHT WARNING:** Always apply **20% Quality and all Artificer's Sockets BEFORE** using *Omen of Putrefaction*, as corruption locks them permanently!).
- **5-Mod → 4-Mod Fracture Prep & Safe Mid-Craft Reset (`Essence of the Abyss + Crystallisation`) `[VERIFIED 1.0]`:**
  - **Fracture Prep:** Because Desecrated mods **cannot be fractured** in 1.0 (and `Fracturing Orb` requires 4+ fracturable mods), never gamble a raw `Orb of Annulment` on a 5-mod base with a target Prefix (e.g., `165%+ Phys` Dagger). Instead, apply **`Omen of Dextral Crystallisation` + `Essence of the Abyss`** (+ `Preserved Jawbone`) to convert a disposable Suffix into a Desecrated mod — cleanly turning 1-in-5 (20%) odds into **risk-free 1-in-4 (25%)** fracture odds. (Works symmetrically with `Sinistral Crystallisation` for a target Suffix.)
  - **Mid-Craft Reset (`Mark of the Abyssal Lord`):** If an opposite-side Exalt slam misses while building a 2–3-mod item, **`Omen of Sinistral/Dextral Crystallisation` + `Essence of the Abyss`** cleanly strips the missed mod without risking your keeper mod and parks *Mark of the Abyssal Lord* on the side you plan to finish last via `Ancient Bone + Omen of Abyssal Echoes` (which automatically replaces the Mark).
- **Double-Fracture Essence Cycle Tech („Free `Omen of Light`“ Loop) `[VERIFIED 1.0]`:**
  - When a 6-mod item has **2 Fractured mods on the target side** (e.g., 2 Fractured Suffixes via Forgemark + Fracturing Orb) and `3/3` full mods on the opposite side, only **1 non-fractured slot** remains on the target side.
  - Cycle cheaply (~3–5c/cycle instead of expensive `Omen of Light`): apply `Omen of Dextral/Sinistral Necromancy` + `Preserved/Ancient Bone` → unveil (3 options). On miss, apply **whichever matching-side Perfect Essence or Alloy is cheapest on the market** (many interchangeable options at ~2–3c each) — because all other 5 mods are locked/full, it **must** overwrite the Desecrated mod with the Crafted mod. Then apply `Necromancy + Bone` again to convert the Crafted mod straight back into a fresh Desecrated mod. Repeat until the rare target mod (e.g., `+2 Projectile Skills` on Gloves) hits.
- **Endgame Weight-Blocking Loop `[VERIFIED 1.0]`:**
  1. Finish one affix side (`3/3` Suffixes or Prefixes) so the open side needs zero side-steering Omens.
  2. Apply a cheap `Preserved` Bone (+ optional *Omen of Abyssal Echoes*) and **deliberately unveil the highest-weight junk mod** in that pool (e.g., Mana on Wands, Accuracy on Attack Weapons) as a temporary blocker.
  3. Slam the other 2 slots via *Omen of Greater Exaltation* + *Perfect Exalted Orb* (junk mod blocked from rolling).
  4. Cleanly strip **only** the blocker with **`Omen of Light + Orb of Annulment`**.
  5. Finish the last slot with **`Ancient Bone + Omen of Abyssal Echoes`** (repeatable loop until T1/T2 hit).
- **Lich-Specific Desecration Omens (Weapons & Jewellery, ilvl 65+):**
  - *Omen of the Blackblooded* → guarantees a random **Kurgal** modifier.
  - *Omen of the Liege* → guarantees a random **Amanamu** modifier.
  - *Omen of the Sovereign* → guarantees a random **Ulaman** modifier.
  - *(Verify exact Lich modifier pool on `poe2db.tw` per Step 0b before recommending Phase B spend!)*
- On Wands in 1.0, Desecrated Prefix includes `74-89% increased Damage over Time` `[VERIFIED 1.0]`.

## Additional 1.0 High-End Crafting Families (`poe.ninja` Categories)

Always weigh these against `<currency_rates>` ROI (especially when `roi_tier` is promoted upward to `lategame_mapping` or `endgame_pinnacle`):

- **Alloys (`Verisium`):** Remove a random modifier and add a guaranteed special modifier (counts toward the **1 Crafted Mod limit**; steer removal with *Omen of Sinistral/Dextral Crystallisation*). Verified 1.0 high-end Alloy rolls `[VERIFIED 1.0]` (PoE2DB):
  - ***Celestial Alloy***: Staff / Wand → `+(142–188) to maximum Mana` + `+1 to Level of all Spell Skills`.
  - ***Sovereign Alloy***: Weapons → `(20–30)% increased effect of Socketed Augment Items` (high-end socket stacking).
  - ***Transcendent Alloy*** (Suffix): Wands/Foci (`7–11%` Extra Cold + `26–31%` Cast Speed), Staves (`11–16%` Extra Cold + `39–47%` Cast Speed), Martial Weapons (`15–20%` Phys + `7–10` All Attributes).
    - **Deterministic 4-Mod Caster Staff Pattern (`Astrid's Creativity` + `Transcendent Alloy`) `[VERIFIED 1.0]`:** Buy a cheap Magic Staff with `+4 All Spell Skills` → `Perfect Augment` (if 1-mod) → `Greater Essence of Sorcery` (guarantees `% more Spell Damage`) → fill Suffixes to `3/3` (`Omen of Dextral Exaltation` + `Omen of Greater Exaltation` + `Perfect Exalted Orb`) → add 2 Sockets + socket **`Astrid's Creativity`** + apply **`Transcendent Alloy`** (overwrites 1 random Suffix safely, preserving both Prefixes 100%) → 3rd Prefix via `Preserved Jawbone + Omen of Abyssal Echoes` → optional `Bloodvial of Komaki` on dead Suffix → finish socket with **`Hedgewitch Assandra's Rune of Wisdom`** (`+1 to Level of all Skills`).
  - ***The Runebinder's Alloy*** (Suffix): Wands (`+1 to Limit for Elemental Skills`), Sceptres (`+(3–4) maximum stacks of Puppet Master`), Crossbows (`+2 to Ballista Totem Limit`), Bows (`40–50% increased Effect of Mark Skills`), Staves (`25–50% chance to gain Nature's Archon when Plants Overgrow`).
  - ***The Runefather's Alloy*** (Suffix): Maces (`60–75% chance for Skills to retain 40% of Glory on use`), Quarterstaves (`Tempest Bells destroyed after +4–5 Hits`), Spears (`+(8–10) to Weapon Range`), Talismans (`Lightning Damage from Hits also Contributes to Flammability and Ignite Magnitudes`).
  - *(Live-verify other Alloys like `Swift/Runic/Protective/Mystic/Expansive/Prismatic/Adaptive/Cyclonic` on `poe2db.tw` before spending.)*
- **Fluxes (`Expedition`):**
  - Resistance swaps, **„Mini-Divine“ Pre-Fracture** & **`Void Flux` Order Trap `[VERIFIED 1.0]`:** *Blazing Flux*, *Chilling Flux*, *Crackling Flux*, *Void Flux* (converts only **one** modifier — no stacking same type).
    - **Pre-Fracture „Mini-Divine“:** Swapping a Resistance back and forth with cheap Elemental Fluxes (`Blazing` ↔ `Crackling` ↔ `Chilling`) **rerolls its numeric value** each time — use this to roll a Resistance up to `40–45%` for a few Chaos before fracturing instead of burning a `Divine Orb`.
    - **`Void Flux` Chaos-Res Weighting Trick & Trap:** Because T1 Elemental Res (weight `1,000`) rolls far more often than T1 Chaos Res (weight `250`), hit **one** T1 Elemental Res first and convert it via **`Void Flux`** into T1 Chaos Res **before** adding a second Elemental Res. **Trap:** Once converted to Chaos Res, it **cannot** be Fluxed back to an Elemental Resistance!
  - ***Perfect Flux***: Upgrades an item's **inherent granted skill** straight to **Level 20** — huge ROI check on high-end Wands/Staves/Uniques with `Grants Skill:`.
  - *Thaumaturgic Flux*: Upgrades Kalguuran skill gem levels.
- **Catalysts (`Breach`):** Standard & *Refined* Catalysts (*Reaver*, *Sibilant*, *Xoph's*, *Tul's*, *Esh's*, *Chayula's*, *Uul-Netol's*, *Necrotic*, *Flesh*, *Neural*, *Carapace*, *Adaptive*, *Skittering*) add Jewellery quality and fuel *Omen of Catalysing Exaltation*.
  - **Amulet `+3 → +4` Skill Breakpoint (`34%` Quality!) & Double-Scaling `[VERIFIED 1.0]`:** Because `3 × 1.34 = 4.02`, **`34%` Quality** (`Sibilant` for Spell Skills, `Reaver` for Melee Skills) is already enough to upgrade **`+3 → +4` Skills**! Push to `40%` (via *Essence of the Breach* — permanently **Fractured** in 1.0) only if you also want to scale a second matching mod (e.g., `Cast Speed` with `Sibilant`, or `Attack Damage` with `Reaver`). **Warning:** Overwriting the Catalyst type drops `+4` immediately back to `+3`.
  - **Jewellery High-End Deterministic Patterns (Amulets & Rings) `[VERIFIED 1.0]`:**
    1. **Breach-Essence Prefix-Lock (`Dextral Crystallisation`):** After locking 1 Fractured mod + 1 Chaos-spammed Prefix (e.g., `+3 Skills` fractured + `T1 Spirit` on Amulet, or `T1 Life` fractured + `T1 Flat Phys` on Ring), slam a disposable Suffix (`Omen of Dextral Exaltation`), then apply **`Essence of the Breach` + `Omen of Dextral Crystallisation`** — eats the dummy Suffix safely and locks the `+20% max Quality` Prefix. On Rings, Prefixes are now `3/3` done; on Amulets, park the 3rd Prefix unrevealed with **`Omen of Sinistral Necromancy` + `Ancient Collarbone`** while finishing Suffixes (`0-Omen` side guarantee!).
    2. **Double-Catalysed Exalt Combo:** With 2 open Suffixes, apply 40% Catalysts (e.g., `Skittering` for Cast Speed), then activate **`Omen of Catalysing Exaltation` + `Omen of Dextral Exaltation` + `Omen of Greater Exaltation`** + 1× `Perfect Exalted Orb` — **both** Exalt slams inherit the 40% Catalyst bias from one Catalyst application!
    3. **Suffix Escalation + Flux Finish:** With Prefixes `3/3` full, roll Suffix #1 with `40× Catalyst + Catalysing Exaltation + Greater Exalt` (safe reset via `Omen of Dextral Annulment`), switch to **`Perfect Exalted Orb`** for Suffix #2 (avoids 50/50 Annul risk), and use **Resistance Fluxes** (`Blazing/Chilling/Crackling/Void`) at the end to convert a large single resistance into the needed element/Chaos Res.
    4. **Budget Base Prep:** Annul cheap 6-mod `+3` Amulets down to **4 mods** before `Fracturing Orb` (or buy pre-fractured if price ≈ `4× fracture cost`); avoid Amulet bases with `-1 Prefix Modifier allowed`. On 1-mod Fractured Jewellery, Annul down to 1 normal mod before Chaos-spamming (`T1 Spirit` ~200c).
- **Liquid Emotions (`Delirium`):** *Diluted / Liquid / Potent / Concentrated* (+ *Ancient* variants) for Amulet anoints and Waystone instilling.
- **Pinnacle Vaal & Mirror-Tier Finishes (`Currency`):**
  - *Hinekora's Lock* (previews next currency outcome — only for mirror/multi-dozen-divine bases).
  - *Vaal Catalysing / Blacksmith's / Armourer's / Arcanist's Infuser* (pushes quality up to +10% past cap with a corruption risk; the **first infuser never corrupts**). **Timing Rule `[VERIFIED 1.0]`:** On **cheap white bases** (e.g., 5c `Abyssal Cuirass` / `Warlord Cuirass`), over-quality to **24–25% FIRST** before crafting (bricking only loses a 5c base instead of a 200-Div item!). Only use Vaal Infusers at the very end when crafting on an already-expensive or pre-fractured base.
  - *Architect's Orb* (50/50 double-corrupt on already-corrupted gear/jewels: poof or 2nd implicit).
  - *Essence of Insanity + Vaal Orb* & *Orb of Sacrifice* (Belt Double-Corrupt & Boost) `[VERIFIED 1.0]`: On mid-hit Rare Belts (e.g., Purity aura or `+1 Charm` instead of a Mage's Legacy), `Essence of Insanity + Vaal Orb` yields a 2-line double corruption; on strong double-corrupted belts, **`Orb of Sacrifice`** repeatedly removes 1 random explicit mod while **boosting the corrupted modifier values**.
  - *Omen of the Blessed + Divine Orb* (Implicit-Only Finish) `[VERIFIED 1.0]`: Finish Divining explicit modifiers first, then activate `Omen of the Blessed` + `Divine Orb` to roll **only the Implicit / Legacy value** to max without touching finished explicits.
  - *Vaal Cultivation Orb* (replaces up to 2 mods on Corrupted Vaal Uniques or transforms non-Vaal Uniques).
  - *Crystallised Corruption* (modifies corrupted skill gems with brick/destroy risk).
- **Socketables (`Runes`, `SoulCores`, `Idols`, `Abyssal Gazes`):** *Greater*/*Ancient* Runes, *Soul Cores*, *Idols*, and Abyssal Gazes (*Tecrod's Gaze*, *Amanamu's Gaze*, *Ulaman's Gaze*, *Kurgal's Gaze*) for final socket optimization.

## 1.0 Forgemarks and Bloodvials (Varric's Reforging Bench) `[VERIFIED 1.0]`

Do not confuse **Varric's Reforging Bench** (unlocked in **Act 1 — Mausoleum of the Praetor**, Conquerors of Wraeclast Fractured Reforging) with the **Forgemaster's Bench** (Act 3, 3-to-1 combiner, which outputs the lowest ilvl of the 3 inputs).

- **How it works:** Unequip a Rare item with **zero Fractured modifiers**. Mark every unwanted modifier with a replacement Forgemark (and optionally 1 unwanted Suffix with a Bloodvial). Reforge once at Varric's Reforging Bench: **only the marked modifiers** reroll randomly and become **Fractured**; unmarked modifiers stay normal and remain craftable (e.g., **Forgemark-Fracture + Chaos Orb spam** works even on **2–3-mod Rares**, unlike `Fracturing Orb` which requires 4+ mods).
- **Critical one-shot rule:** An item gets **only one reforge** because any resulting fractured modifier permanently blocks all further marks. Always mark **all** desired targets/bad modifiers before clicking Reforge.
- **Upgrading Forgemarks** (*Sanguar Resin* = Weapons/Quivers, *Sanguar Thread* = Armour/Belts/Focus, *Sanguar Oil* = Amulets/Rings — renamed in 1.0.0c from legacy *Crimson Copper / Leather / Silver*):
  - Raise the tier of a chosen existing modifier by `+1` at Varric's Reforging Bench and only work up to **`ilvl 35`** (campaign & twink/leveling profit crafts such as `+2 → +3` Skill bases with low `Requires Level`).
  - Also work on **Essence modifiers** and **Desecrated / Unveiled modifiers**, and can be **combined with Replacement Forgemarks in the same Reforge**.
  - **Replacement vs. Upgrading trap:** Never apply a standard/Greater/Perfect Forgemark (Iron/Hide/Gold) to a keeper mod — it deletes and rerolls it instead of upgrading its tier! `[VERIFIED 1.0]`.

### Forgemark Matrix `[VERIFIED 1.0]`

| Item Group | Base (Max ilvl 64) | Greater (Mod Level 35+) | Perfect (Mod Level 50+) |
| :--- | :--- | :--- | :--- |
| Weapon or Quiver | Crimson Iron | Sanguine Iron | Sovereign Iron |
| Armour or Belt (incl. Focus) | Scarlet Hide | Incurable Hide | Undying Hide |
| Amulet or Ring | Vermilion Gold | Auric Gold | Eternal Gold |
| Rare Jewel | Raw Bloodstone | None | None |

> **Hard cap:** Base Forgemarks (`Crimson Iron`, `Scarlet Hide`, `Vermilion Gold`) have **`Maximum Item Level: 64`** and **cannot be used on `ilvl 65+` items** — use Greater or Perfect variants there.

- **3-to-1 Forgemaster's Bench Recycling Loop (Bloodvials & Forgemarks):** Do not vendor failed Bloodvial/Forgemark crafts on expensive high-ilvl bases (Amulets, Rings, Weapons). Combine **3 identical bases** at the Act 3 **Forgemaster's Bench** to recycle them into a **fresh, unfractured base** (remember: output `ilvl` equals the **lowest `ilvl`** of the 3 inputs, so only combine equal high-ilvl bases!).
- **Forgemark Starter-Base Flipping:** On strong 2–3-mod Rares (e.g., Daggers, Wands, Amulets), marking unwanted lines with Forgemarks creates clean **Fractured starter bases** that flip profitably on Trade (works before 4 mods, unlike `Fracturing Orb`).

### Bloodvials (Endgame Sanguar Bosses)

- Limit: **1 Bloodmark per item**, **Suffix only**, reveals a fractured Bloodforged mod with **minimum modifier level 65** from that vial's exclusive pool `[VERIFIED 1.0]`.
- Verified slot mapping & pool focus `[VERIFIED 1.0]` (live-verify exact numeric rolls on `poe2db.tw` before spending):
  - ***Bloodvial of Komaki*** (Weapons & Quivers): Offensive/weapon mechanics (guaranteed Poison on Hit, repeating attacks chance, Bleed on Physical Spell hits, final Crossbow bolt enhancements).
  - ***Bloodvial of Eldra*** (Armour & Belts, **incl. Focus**): Defensive layers, utility, movement & survivability scaling.
  - ***Bloodvial of Rithva*** (Amulets & Rings): Skill gem levels (e.g., `+1 to Level of all Wind Skill Gems`), storm/penetration scaling, unique skill unlocks (`Spellslinger`, `Sigil of Power`).
  - ***Bloodvial of Sevira*** (DropLevel 75: **Amulet or Belt** — note GGG tooltip typo saying "amulet or ring"): Trigger skills (`Unleash`, `Impurity`), cooldown & slot modifications, and **on Belts: the ~14 „Mage's Legacy“ (Mini-Mageblood) mods** (`Diamond`, `Skill Speed`, `Quicksilver`, `Granite`/`Basalt`, `Bismuth`, `Sulphur`, `Gold`, `Jade`/`Stibnite`), Purity auras, and `+1 Charm Slot`! **Budget-Batch-Flip:** Buy cheap Rare Belts (<1 Div) with 2 good Suffixes + 1 dead Suffix + solid Prefixes and apply `Bloodvial of Sevira` to the dead Suffix (jackpot Legacies flip for 20–150+ Div).

## Jewel Profit Crafting (`Ruby`, `Sapphire`, `Emerald`, `Diamond` & `Time-Lost`) `[VERIFIED 1.0]`

Regular Jewels are **tierless** (max 4 mods: 2P/2S; 5-mod jewels and Critical Hit Chance were removed in 1.0; never waste Greater/Perfect orbs on them):

- **Diamond Jewel Bench Recipe:** Combine **1× Ruby + 1× Emerald + 1× Sapphire** at the **Forgemaster's Bench** to create a **Diamond** jewel base.
- **Liquid Emotions on Regular Rare Jewels (50/50 Suffix-Finisher):** Delirium Liquid Emotions work directly on uncorrupted, unfractured, uncrafted Rare Jewels (`Ruby`, `Sapphire`, `Emerald`) as deterministic Crafted Suffixes:
  - **`Potent Liquid Melancholy` 50/50 Finish:** On a 4-mod jewel with **2 good Prefixes + 1 good Suffix + 1 dead Suffix**, applying a Suffix Liquid removes 1 of the 2 Suffixes (`50/50`) without risking Prefixes.
  - **`Liquid Disgust` (Sapphire Flip):** Adds unweighted `1–2% Maximum Mana on Kill` (`50/50`) on cheap `Elemental Damage + Max ES` Sapphires (`2%` rolls sell for multiples of `1%`).
- **`Refined Catalysts` on Rare Jewels (2 ROI Traps):**
  - Rare Jewels can take **20% Catalyst Quality** (e.g., `Refined Carapace Catalyst` boosts `17% → 20% Maximum Energy Shield`).
  - **Integer Rounding Trap:** Before buying expensive Catalysts (e.g., `Reaver Catalyst`), verify that `+20%` actually crosses an integer threshold (`4% Attack Speed × 1.20 = 4.8% → stays 4%` = wasted currency!).
  - **Cheapest Elemental Catalyst Arbitrage:** Generic `% increased Elemental Damage` carries **all three** Fire/Cold/Lightning tags — always buy whichever Elemental Catalyst is cheapest on the market.
- **3+1 Desecration Batch-Loop (Regular Rare Jewels only — 32 exclusive Desecrated mods, NOT Time-Lost):**
  1. Buy or roll Rare Jewels (`Ruby`, `Sapphire`, `Emerald`, `Diamond`) in batches (5–10 units to smooth 50/50 variance) with **3 strong synergistic meta mods + 1 junk mod**.
  2. Apply **`Preserved Cranium`** + **`Omen of Sinistral/Dextral Necromancy`** targeting the side with the junk mod (50/50 chance to overwrite the junk mod cleanly).
  3. Unveil with **`Omen of Abyssal Echoes`** to maximize hit rate on the 4th synergistic mod. *(Note: Repeated desecration on special Unique Jewels like `Undying Hate` triggers **Unstable Desecration** with rising destruction risk.)*
- **`Raw Bloodstone` (Jewel Forgemark):** On unfractured Rare Jewels with 2–3 strong mods, mark the junk line(s) with `Raw Bloodstone` and reforge at Varric's Bench to replace & fracture them without risking the keeper lines.
- **Time-Lost Jewels (`Ancient Liquid` 1.0 Rules):**
  - **`Ancient (Potent) Liquid Contempt` (`+1 Prefix/Suffix Modifier allowed`):** Now **permanently Fractured** in 1.0 — cannot be annulled off for 5 mods (and blocks `Raw Bloodstone`), but enables intentional **asymmetric 3-Suffix / 1-Prefix or 3-Prefix / 1-Suffix** Time-Lost builds.
  - **`Ancient Potent Liquid Melancholy` (Large Radius):** Upgrades Radius to Large, but now carries **`25% reduced Effect of Small Passive Skills in Radius`** — weigh extra Notables vs. the `-25%` Small Passive penalty.
- **`Pale Sovereign's Demand` (Sevira Unique Diamond Jewel):** First quest kill drops a **2-mod Corrupted** version (cannot be Divined). Repeat kills drop an **uncorrupted 3-mod** (`Lesser + Moderate + Greater Affinity`) version that **CAN be Divined** to reroll all 3 Affinities (high-value hits like Greater `Molten` / `Glacial` or Moderate `Berserk` = gain 2 Rage on any hit). Never dump an uncorrupted 3-mod at floor price without checking Affinities / Divine EV.
- **Color Meta Demand:** *Emerald* (Projectile/Area/Attack/Speed for Dex/Deadeye/Shadow), *Sapphire* (ES/Cast Speed/Spell/Ele/Chaos Damage/Mana for Caster/Monk/ES), *Ruby* (Melee/Phys/Fire/Life/Armour/Block/Rage), *Diamond & Time-Lost* (radius passive scaling — still high-ticket despite the `-30%` 1.0 radius nerf).
