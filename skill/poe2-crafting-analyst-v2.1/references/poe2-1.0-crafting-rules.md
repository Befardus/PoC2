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
- **One Crafted Mod limit:** Maximum one Crafted modifier (light-blue line from an Essence or Alloy). You cannot apply a second Perfect Essence without removing the existing Crafted mod first.
- **One Desecrated Mod limit:** Maximum one Desecrated modifier (Abyss / Well of Souls), which coexists alongside the 1 Crafted modifier.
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
- **Removal / Reroll (Cost Pivot & Whittling Traps):**
  - *Omen of Sinistral/Dextral Annulment*, *Omen of Sinistral/Dextral Erasure* (Chaos Orb removes only Prefix/Suffix), *Omen of Whittling* (Chaos Orb removes lowest-level mod).
  - **Dynamic Annul vs. Chaos Pivot:** In multi-divine Prefix/Suffix finishing, compare live prices of `Sinistral/Dextral Annulment` vs. `Sinistral/Dextral Erasure` (+ Chaos) — if Annuls are overpriced, pivot to directional Chaos (`Erasure`) until hitting 1 keeper mod, then `Omen of Whittling` for the 2nd mod, then `5/6` Desecrate + `Omen of Light` for the 3rd.
  - **`Omen of Whittling` Mod-Level Tie & Essence Trap `[VERIFIED 1.0]`:** Before clicking `Omen of Whittling`, verify that the unwanted mod has a **strictly lower** modifier level than all keeper mods (including any applied **Essence** mod!). Equal minimum modifier levels (e.g., `60 vs. 60`) turn Whittling into a **50/50** gamble instead of deterministic removal.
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

- **Alloys (`Verisium`):** Remove a random modifier and add a guaranteed special modifier (counts toward the **1 Crafted Mod limit**; steer removal with *Omen of Sinistral/Dextral Crystallisation*). Key types: *Celestial Alloy*, *The Runefather's Alloy*, *Transcendent Alloy*, *Sovereign Alloy*, *The Runebinder's Alloy*, *Swift Alloy*, *Runic/Protective/Mystic/Expansive/Prismatic/Adaptive/Cyclonic Alloy*.
  - *Transcendent Alloy* verified Suffix rolls `[VERIFIED 1.0]` (PoE2DB): Wands/Foci (`7–11%` Extra Cold + `26–31%` Cast Speed), Staves (`11–16%` Extra Cold + `39–47%` Cast Speed), Martial Weapons (`15–20%` Phys + `7–10` All Attributes). (Live-verify other Alloys on `poe2db.tw` before spending.)
- **Fluxes (`Expedition`):**
  - Resistance swaps: *Blazing Flux*, *Chilling Flux*, *Crackling Flux*, *Void Flux* (converts only **one** modifier — no stacking same type).
  - ***Perfect Flux***: Upgrades an item's **inherent granted skill** straight to **Level 20** — huge ROI check on high-end Wands/Staves/Uniques with `Grants Skill:`.
  - *Thaumaturgic Flux*: Upgrades Kalguuran skill gem levels.
- **Catalysts (`Breach`):** Standard & *Refined* Catalysts (*Reaver*, *Sibilant*, *Xoph's*, *Tul's*, *Esh's*, *Chayula's*, *Uul-Netol's*, *Necrotic*, *Flesh*, *Neural*, *Carapace*, *Adaptive*, *Skittering*) add Jewellery quality and fuel *Omen of Catalysing Exaltation*.
  - **Amulet `+3 → +4` Spell Skills & Double-Scaling `[VERIFIED 1.0]`:** *Sibilant* (Caster) Quality pushed to `40%+` (via *Essence of the Breach* — note its `+20% max Quality` is permanently **Fractured** in 1.0!) scales **`+3 → +4 to Level of all Spell Skills`** AND simultaneously scales **`Cast Speed`** (carries both `Speed` and `Caster` tags). **Warning:** Overwriting the Catalyst type drops `+4` immediately back to `+3`.
- **Liquid Emotions (`Delirium`):** *Diluted / Liquid / Potent / Concentrated* (+ *Ancient* variants) for Amulet anoints and Waystone instilling.
- **Pinnacle Vaal & Mirror-Tier Finishes (`Currency`):**
  - *Hinekora's Lock* (previews next currency outcome — only for mirror/multi-dozen-divine bases).
  - *Vaal Catalysing / Blacksmith's / Armourer's / Arcanist's Infuser* (pushes quality up to +10% past cap with a corruption risk — only at the very end!).
  - *Architect's Orb* (50/50 double-corrupt on already-corrupted gear/jewels: poof or 2nd implicit).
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

### Bloodvials (Endgame Sanguar Bosses)

- Limit: **1 Bloodmark per item**, **Suffix only**, reveals a fractured Bloodforged mod with **minimum modifier level 65** from that vial's exclusive pool `[VERIFIED 1.0]`.
- Slot mapping: *Bloodvial of Komaki* (Weapons & Quivers), *Bloodvial of Eldra* (Armour & Belts, **incl. Focus**), *Bloodvial of Rithva* (Amulets & Rings), *Bloodvial of Sevira* (DropLevel 75: **Amulet or Belt** — note GGG tooltip typo in usage text saying "amulet or ring"). Live-verify exact Bloodforged mod pools of all 4 Bloodvials on `poe2db.tw` before spending.
