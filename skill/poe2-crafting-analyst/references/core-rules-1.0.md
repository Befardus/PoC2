# PoE2 1.0 Core Crafting Rules

- **Baseline Patch:** `1.0.0` (Conquerors of Wraeclast, launched 2026-12-11)
- **Last Verified:** `2026-12-31`

Rules tagged `[VERIFIED 1.0]` are confirmed against 1.0 patch notes and datamining. Live-verify anything untagged per Step 0b before Phase A.

## 1.0 Breaking Changes vs. Early Access `[VERIFIED 1.0]`

| Area / Slot | Outdated EA (WRONG) | Verified 1.0 Behavior `[VERIFIED 1.0]` |
| :--- | :--- | :--- |
| Focus / Wand / Staff (`+Spell`) | Suffix (`+2` / `+4-5` / `+6-7`) | **Prefix**: Focus **`+1`** (ilvl 33), Wand **`+3` All / `+4` type**, Staff **`+4` All / `+5` type** |
| Amulet (`+Spell Skills`) | Suffix up to `+3` | Remains **Suffix**, up to **`+3` All** (T1 ilvl 75) |
| Caster Weapon/Focus Damage | `% increased Spell/Ele/Chaos` | Damage prefixes roll **`% more Damage`** of that type |
| Crafted & Desecrated Cap | Stacking multiple Essences | Max **1 Crafted** (Essence/Alloy; **2** with `Astrid's Creativity`) + max **1 Desecrated** |
| Fracturing Orb & Desecration | 1-in-3 trick with Desecrated | Needs **4+ fracturable mods**; **Desecrated cannot be fractured** (1-in-4 odds) |
| `Essence of the Breach` | Removable `+20%` Quality; 40% cap | **Rings & Amulets ONLY**; `+20% max Quality` is **Fractured** (blocks Forgemarks); Quality cap **50%** |
| Elemental / Void Fluxes | Stackable same mod type | Converts **1** random mod into its type (no stacking) |
| Jewels | 5-mod Jewels; Crit Chance | **5-mod removed** (extra slot **Fractured**, cap 4); **no Crit Chance** (also no single-weapon AS, Bleed/Blind/Daze/Incision); radius `-30%` |
| Gloves | Critical Damage Bonus | **Crit Damage Bonus removed**; **Critical Hit Chance** now rolls on Gloves |
| Martial Weapons | Flat local Crit; 2H ~1.4× 1H | Local Crit = **`% increased local Crit Chance`** (T1 57–66%); 2H added dmg ~1.3× 1H |
| Roll & Base Tweaks | Body Life ~214; Amu Spell ~30%; Ring Ele ~30%; Cast Spd 28% | Body T1 Life **`225–250`**; Amulet Spell **`39–45%`**; Ring Ele/Chaos **`35–40%`**; Jewellery Cast Speed **`21–24%`**; *Swift Alloy* removed Flask Charges/s on Belts |
| Benches & Omens | Act 3 Reforge; Homogenising | Act 1 **Varric's Reforging Bench** (Forgemarks/Bloodvials), Act 3 **Forgemaster's Bench** (3-to-1); *Crystallisation* works with **Alloys**; ***Omen of Homogenising* removed in 0.4** |

## Core Structural Limits & Order Rules `[VERIFIED 1.0]`

- **Upward rarity only:** No Scouring/Alteration Orbs. Normal → Magic (1P/1S) → Rare (3P/3S; Jewels 2P/2S). **`Orb of Alchemy`** works on **Magic** items too (wipes both mods → fresh 4-mod Rare for bricked top/wishlist Magic bases).
- **1 Crafted Mod (+ `Astrid's Creativity`):** `Regal Orb` does **not** use the Crafted slot. Lesser/Normal/Greater Essences upgrade Magic → Rare (consume Crafted slot). Perfect/Special Essences & Alloys apply to Rare (remove 1 random mod, add guaranteed Crafted mod). Socketing **`Astrid's Creativity`** (Augment, Drop Level 65) legally unlocks **2 Crafted Mods** on one item.
- **1 Desecrated Mod:** Coexists with Crafted mods. On normal Rares, `Omen of Light + Orb of Annulment` can loop without a per-item cap.
- **Fractured & Corrupted Locks:** Fractured mods cannot be altered and block all Forgemarks/Bloodvials. Corrupted items block standard crafting orbs.
- **Deterministic 0-Omen Side Blocking:**
  - 1-mod Magic: `Orb of Augmentation` guarantees the open side (never Regal a 1-mod Magic).
  - Rare `3/3` side full: next `Exalted Orb` or `Abyssal Bone` deterministically hits the open side with 0 Omens.
  - **`5/6` rule:** At 5 mods, the opposite side is always `3/3` full — **never** include `Sinistral/Dextral Exaltation` or `Necromancy` in Phase B or ROI math.
  - Full `6/6` Rare Desecration: overwrites 1 random existing mod.
- **Socket Caps (`Artificer's Orb`):** **1 Socket** (1H Weapons, Foci, Shields, Helmets, Gloves, Boots); **2 Sockets** (2H Weapons, Body Armours). Higher only via Exceptional Drops or Vaal Corruption.
- **Quality & Chance:** `Blacksmith's Whetstone` scales **local Physical Damage only**. `Orb of Chance` is `ilvl`-independent.
- **Pre-Fracture & Divine EV Stop-Rule:** `Divine Orb` anchor mods (e.g., T1 Spirit) to max **before** fracturing. Post-craft, estimate Divine EV as the product of remaining variable roll ranges (e.g., `1/6 × 1/7 ≈ 42 Div` avg); once headline rolls hit max/near-max, **settle** secondary rolls.
- **Pre-Corrupt Sequence:**
  - **Rares:** `20% Quality → Artificer's Sockets → Verisium/Alloy/Enchant → Divine → Corrupt` (Runes socketable after).
  - **`Grants Skill:` Uniques:** `Sockets/Links → Quality → Perfect Flux (Lv 20) → Corrupt`.
- **Mid-Craft Settle-and-Sell Bailout:** On strong off-target T1/T2 hits (e.g., T2 32% MS), evaluate selling the half-finished piece instead of burning Annuls/Whittling. Apply Quality + Sockets/Runes before listing on Trade.

## Tiered Currencies (Min Mod Level Floors) `[VERIFIED 1.0]`

Item `ilvl` remains the ceiling. Only use on high-ilvl T15+ bases (never on tierless regular Jewels):

| Currency Family | Greater Floor | Perfect Floor |
| :--- | :---: | :---: |
| Transmutation / Augmentation | 44 | 70 |
| Regal / Exalted / Chaos | 35 | 50 |

## Essences & Directional Omens (`Ritual`) `[VERIFIED 1.0]`

- **Essence rules:** Duplicate mod types are blocked (no `Essence of Flames` if flat Fire exists; no `Greater Essence of Sorcery` if `% Spell Damage` exists). High-value Magic upgrades: high `% Phys` → `Essence of Abrasion`; high flat Defence → `Essence of Enhancement`; `+Skills`/`Gain Extra` → `Greater Essence of Sorcery`. Essences can raise `Requires Level` (Campaign warning). If planning `Perfect Essence of Battle` later, Regal Magic → Rare instead of burning the Crafted slot early.
- **Cross-Side Crystallisation:** `Sinistral` = Prefix, `Dextral` = Suffix (works with Perfect/Corrupted Essences & Alloys). With 2/3 finished Suffixes + 1 open Suffix, place disposable Prefixes and apply a Suffix Essence (e.g., `Essence of Horror`) + **`Omen of Sinistral Crystallisation`** → removes a Prefix safely and closes `3/3` Suffixes (symmetrical with `Dextral` + Prefix Essence).
- **Exaltation Omens:** *Sinistral/Dextral Exaltation*; ***Omen of Greater Exaltation*** (adds 2 mods if `>= 2` open — **arbitrage:** whenever `price(Omen) < price(Greater/Perfect Exalt)`, use `1× Omen + 1× Exalt` over `2× Exalt`); *Catalysing Exaltation* (consumes Jewellery Catalyst quality to bias tags — not 100%).
- **Removal / Reroll & Whittling Traps:**
  - **Magic-Base Sniping:** `Omen of Sinistral/Dextral Annulment` + `Perfect Augment` rerolls a dead side on a Magic base while keeping a rare keeper mod.
  - **Annul vs. Erasure Pivot:** Compare live `<currency_rates>` for `Sinistral/Dextral Annulment` vs. `Sinistral/Dextral Erasure` (+ Chaos) when finishing 2–3-mod sides.
  - **`Omen of Whittling` Tie Trap:** Removes the lowest mod-level modifier. Always verify the junk mod has a **strictly lower** mod level than all keeper mods (including Essence mods!); ties (e.g., `60 vs. 60`) become a **50/50** gamble.
  - **Price-Dynamic Desecration Reroll:** Compare live prices before clearing a bad unveil: if `price(Whittling) + Chaos < price(Omen of Light) + Annul + Bone` *and* keepers have strictly higher mod levels, unveil the lowest-level junk mod and strip it with `Whittling + Greater Chaos`; otherwise use `Omen of Light + Orb of Annulment`.

## Abyss Desecration (Well of Souls) `[VERIFIED 1.0]`

- **Bones:** *Gnawed* (`Max ilvl 64`, campaign only); *Preserved* (`Jawbone` = Weapons/Quivers, `Rib` = Armour **incl. Focus**, `Collarbone` = Jewellery, `Cranium` = Jewels); ***Ancient*** (`Min Mod Level 40+`, boss-drop, T15+/Pinnacle ROI); ***Altered Collarbone*** (Otherworldly Jewellery — see Jewellery playbook).
- **Abyss Omens:** *Sinistral/Dextral Necromancy* (force side); *Abyssal Echoes* (1 unveil reroll); ***Omen of Light + Orb of Annulment*** (100% safe Desecrated removal — verify ROI); ***Omen of Putrefaction*** (replaces all mods with up to 6 unrevealed Desecrated mods & **Corrupts** — finish 20% Quality + Sockets FIRST!).
- **5→4 Fracture Prep & Mid-Craft Reset (`Essence of the Abyss + Crystallisation`):** On a 5-mod base with a keeper Prefix, apply `Omen of Dextral Crystallisation` + `Essence of the Abyss` (+ `Preserved Bone`) to turn a junk Suffix Desecrated → risk-free **1-in-4 (25%)** fracture odds instead of 1-in-5 or risky Annul. Symmetrically strips a missed opposite-side Exalt and parks *Mark of the Abyssal Lord* until replaced by `Ancient Bone + Abyssal Echoes`.
- **Endgame Weight-Blocking Loop:** (1) Close one side `3/3`, (2) `Preserved` Bone → deliberately unveil highest-weight junk (Mana on Wands, Accuracy on Weapons), (3) `Greater Exaltation + Perfect Exalt` for the other 2 slots, (4) `Omen of Light + Orb of Annulment` to remove blocker, (5) `Ancient Bone + Abyssal Echoes` until hit.
- **Lich Omens (ilvl 65+ Weapons/Jewellery):** *Blackblooded* (Kurgal), *Liege* (Amanamu), *Sovereign* (Ulaman) — live-verify Lich pools on `poe2db.tw` before spending.

## Forgemarks & Bloodvials (`Varric's Reforging Bench`, Act 1) `[VERIFIED 1.0]`

Unequip an unfractured Rare, mark **all** unwanted mods (+ optional 1 Bloodvial Suffix), then Reforge **once**: only marked mods reroll & become **Fractured**; unmarked mods stay craftable (enables **Forgemark-Fracture + Chaos spam** even on 2–3-mod Rares, and profitable Starter-Base Flipping).

| Item Group | Base (`Max ilvl 64`!) | Greater (Lvl 35+) | Perfect (Lvl 50+) | Bloodvial (Suffix, Lvl 65+, max 1) |
| :--- | :--- | :--- | :--- | :--- |
| Weapon / Quiver | Crimson Iron | Sanguine Iron | Sovereign Iron | *Bloodvial of Komaki* |
| Armour / Belt / **Focus** | Scarlet Hide | Incurable Hide | Undying Hide | *Bloodvial of Eldra* (+ *Sevira* on Belt) |
| Amulet / Ring | Vermilion Gold | Auric Gold | Eternal Gold | *Bloodvial of Rithva* (+ *Sevira* on Amulet) |
| Rare Jewel | Raw Bloodstone | — | — | — |

- **Upgrading Forgemarks (`<= ilvl 35` only):** *Sanguar Resin* (Weapons/Quivers), *Sanguar Thread* (Armour/Belts/Focus), *Sanguar Oil* (Amulets/Rings) — upgrade a chosen mod by `+1` tier (works on Essence & Desecrated mods; combinable with Replacement Forgemarks). **Never** apply Iron/Hide/Gold to a keeper mod!
- **3-to-1 Recycling (`Forgemaster's Bench`, Act 3):** Combine 3 failed fractured bases of equal high ilvl into 1 fresh unfractured base (output ilvl = lowest input).

## Fluxes & Pinnacle Finishes `[VERIFIED 1.0]`

- **Elemental & Void Fluxes (`Expedition`):** *Blazing / Chilling / Crackling / Void Flux* convert 1 mod. **Pre-Fracture „Mini-Divine“:** toggling cheap Ele Fluxes rerolls the Resistance value (hit `40–45%` before fracturing without a Divine). **`Void Flux` Order Trap:** T1 Ele Res (weight `1,000`) is 4× easier than Chaos Res (`250`) → hit 1 T1 Ele Res, convert with `Void Flux` **before** adding a 2nd Ele Res (cannot Flux Chaos Res back to Ele!). ***Perfect Flux*** upgrades `Grants Skill:` straight to Lv 20. *Thaumaturgic Flux* upgrades Kalguuran gems.
- **Pinnacle Finishes:** *Omen of Sanctification* (Divine rolls each mod 80–120% — high variance); *Omen of the Blessed + Divine Orb* (rerolls **Implicit/Legacy only**, keeping finished explicits); *Vaal Infusers* (+10% over-quality, 1st never corrupts — **on cheap white bases over-quality to 24–25% FIRST** before crafting; on expensive/pre-fractured bases do last); *Architect's Orb* (50/50 2nd corrupt implicit or poof); *Hinekora's Lock* (mirror-tier preview); *Vaal Cultivation Orb*; *Crystallised Corruption*; *Omen of Chance*.
- **Socketables:** Greater/Ancient Runes, Soul Cores, Idols, Abyssal Gazes (*Tecrod's / Amanamu's / Ulaman's / Kurgal's Gaze*).

## Core T15+ Breakpoints & Triage Heuristics

| Slot / Modifier | Critical ilvl | Notes |
| :--- | :---: | :--- |
| Focus `+1 All Spell Skills` `[VERIFIED 1.0]` | **33** | Hard cap `+1`; ilvl 81+ still needed for top ES / `% more` |
| Amulet T1 `+3 All Spell Skills` `[VERIFIED 1.0]` | **75** | Major caster price driver (Suffix) |
| Boots T2 (30%) / T1 (35%) MS | **65 / 82** | Verify exact 1.0 cutoff if borderline |
| Armour / Jewellery T1 Chaos / Ele Res | **81 / 81–82** | Verify exact slot cutoff if borderline |
| Wands / Staves Top Caster Tiers | **81** | Target ilvl 81+ for T15+ projects |

- **Instant Discard:** Weak base, 0–1-mod weak Magic, or 1 good + 2+ dead Rare (never Forgemark-save a 1-mod item).
- **Salvage First:** Any rejected item with Quality or Sockets → Salvage Bench; Rares → Disenchant.
- **Forgemark Rescue:** Only on strong endgame Rares with 2–3 synergistic high-tier mods where sale value beats Greater/Perfect Forgemark cost and open/rerolled slots can hit headline mods.
- **Clean 3–4 Mod Flips:** 30–35% MS + 2 Res Boots, High-ES + `+1` Focus, or Life/ES/Spirit + Res Jewellery often flip better as-is than over-crafting.
