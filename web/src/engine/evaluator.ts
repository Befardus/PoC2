import {
  HIGH_VALUE_MOD_PATTERNS,
  TABLET_MOD_PATTERNS,
  TOP_BASES_BY_CATEGORY,
  WAYSTONE_MOD_PATTERNS,
  resolveEffectiveStage,
  type MapModPattern,
} from '../data/presets';
import type {
  BaseProgressionStageId,
  BuildWishlist,
  CurrencyRate,
  EquipSlot,
  EvaluationContext,
  FilterMatchInfo,
  ImportedLootFilterProfile,
  ItemEvaluation,
  ModSlotAudit,
  ParsedItem,
  ParsedModifier,
  TradeFilterSuggestion,
  TriageVerdict,
  UniquePriceCategoryId,
  WishlistMatchResult,
} from '../types/poe2';

function findPriceChaos(
  prices: EvaluationContext['prices'],
  currencyName: string,
): number | null {
  if (!prices?.rates.length) return null;
  const lower = currencyName.toLowerCase();
  const hit = prices.rates.find((r) => r.name.toLowerCase() === lower);
  return hit && hit.chaosEquivalent > 0 ? hit.chaosEquivalent : null;
}

export function mapUniqueItemClassToCategory(itemClass: string): UniquePriceCategoryId | null {
  const c = itemClass.trim().toLowerCase();
  if (!c) return null;
  if (c.includes('jewel')) return 'UniqueJewels';
  if (c.includes('flask') || c.includes('charm')) return 'UniqueFlasks';
  if (c.includes('ring') || c.includes('amulet') || c.includes('belt')) return 'UniqueAccessories';
  if (
    c.includes('wand') ||
    c.includes('stave') ||
    c.includes('staff') ||
    c.includes('quartersta') ||
    c.includes('bow') ||
    c.includes('crossbow') ||
    c.includes('sword') ||
    c.includes('dagger') ||
    c.includes('mace') ||
    c.includes('sceptre') ||
    c.includes('spear') ||
    c.includes('talisman') ||
    c.includes('axe') ||
    c.includes('claw') ||
    c.includes('flail')
  ) {
    return 'UniqueWeapons';
  }
  if (
    c.includes('helmet') ||
    c.includes('body') ||
    c.includes('glove') ||
    c.includes('boot') ||
    c.includes('shield') ||
    c.includes('buckler') ||
    c.includes('foci') ||
    c.includes('focus') ||
    c.includes('quiver')
  ) {
    return 'UniqueArmours';
  }
  return null;
}

function formatUniquePriceLabel(rate: CurrencyRate): string {
  if (rate.divineEquivalent !== undefined && rate.divineEquivalent >= 1) {
    const divVal =
      rate.divineEquivalent >= 10
        ? Math.round(rate.divineEquivalent * 10) / 10
        : Math.round(rate.divineEquivalent * 100) / 100;
    return `~${divVal} div (~${Math.round(rate.chaosEquivalent)}c)`;
  }
  return `~${rate.chaosEquivalent}c`;
}

export function mapItemClassToSlots(itemClass: string): EquipSlot[] {
  const c = itemClass.trim().toLowerCase();
  if (c.includes('wand') || c.includes('stave') || c.includes('staff') || c.includes('quartersta') || c.includes('bow') || c.includes('crossbow') || c.includes('sword') || c.includes('dagger') || c.includes('mace') || c.includes('sceptre') || c.includes('spear') || c.includes('talisman') || c.includes('axe') || c.includes('claw') || c.includes('flail')) {
    return ['weapon1', 'weapon2'];
  }
  if (c.includes('foci') || c.includes('focus') || c.includes('shield') || c.includes('buckler') || c.includes('quiver')) {
    return ['offhand'];
  }
  if (c.includes('helmet')) return ['helmet'];
  if (c.includes('body')) return ['body_armour'];
  if (c.includes('glove')) return ['gloves'];
  if (c.includes('boot')) return ['boots'];
  if (c.includes('amulet')) return ['amulet'];
  if (c.includes('ring')) return ['ring1', 'ring2'];
  if (c.includes('belt')) return ['belt'];
  if (c.includes('jewel')) return ['jewel'];
  return [];
}

function findTopBaseCategory(baseType: string): string | null {
  const lower = baseType.toLowerCase();
  for (const group of TOP_BASES_BY_CATEGORY) {
    if (group.bases.some((b) => lower.includes(b.toLowerCase()))) {
      return group.category;
    }
  }
  return null;
}

export function buildModSlotAudit(item: ParsedItem): ModSlotAudit {
  const isJewel = item.itemClass.toLowerCase().includes('jewel');
  const isTablet = isTabletItem(item);
  const isWaystone = isWaystoneItem(item);
  const isMagic = item.rarity === 'Magic';
  const maxPrefixes = isMagic ? 1 : isJewel || isTablet ? 2 : 3;
  const maxSuffixes = isMagic ? 1 : isJewel || isTablet ? 2 : 3;

  let prefixCount = 0;
  let suffixCount = 0;
  let unknownAffixCount = 0;
  let craftedCount = 0;
  let desecratedCount = 0;
  let fracturedCount = 0;

  for (const mod of item.explicits) {
    if (mod.kind === 'prefix') prefixCount++;
    else if (mod.kind === 'suffix') suffixCount++;
    else unknownAffixCount++;

    if (mod.crafted) craftedCount++;
    if (mod.desecrated) desecratedCount++;
    if (mod.fractured) fracturedCount++;
  }

  const openPrefixes = Math.max(0, maxPrefixes - prefixCount);
  const openSuffixes = Math.max(0, maxSuffixes - suffixCount);
  const craftedSlotFree = craftedCount === 0;
  const desecratedSlotFree = desecratedCount === 0;
  const hasUnrevealedDesecrated = item.explicits.some((m) => Boolean(m.unrevealed));
  const hasInferredAffixes = item.explicits.some((m) => Boolean(m.inferredKind));

  let forgemarkEligible = false;
  let forgemarkBlockReason: string | null = null;
  if (isTablet || isWaystone) {
    forgemarkBlockReason = 'Forgemarks apply to equipment, not Tablets/Waystones.';
  } else if (item.corrupted) {
    forgemarkBlockReason = 'Corrupted items cannot be modified or Forgemarked.';
  } else if (fracturedCount > 0) {
    forgemarkBlockReason = 'Existing Fractured modifier permanently blocks Forgemarks & Bloodvials (1.0 rule).';
  } else if (item.rarity !== 'Rare') {
    forgemarkBlockReason = 'Varric Forgemarks require a Rare item.';
  } else {
    forgemarkEligible = true;
  }

  const ruleWarnings: string[] = [];
  const lowerClass = item.itemClass.toLowerCase();

  // 1.0 Focus / Wand / Staff Prefix conflict check
  if (
    !lowerClass.includes('quartersta') &&
    (lowerClass.includes('foci') ||
      lowerClass.includes('focus') ||
      lowerClass.includes('wand') ||
      lowerClass.includes('stave') ||
      lowerClass.includes('staff'))
  ) {
    const hasPlusSpell = item.explicits.some((m) =>
      /\+\d+ to level of all (?:[a-z]+\s+){0,3}spell skills/i.test(m.cleanText),
    );
    if (prefixCount >= 3 && !hasPlusSpell) {
      ruleWarnings.push(
        '1.0 Slot-Conflict: Alle 3 Prefixe voll ohne +Spell Skills (+Spell ist in PoE2 1.0 ein Prefix — ohne Prefix-Removal blockiert!).',
      );
    }
  }

  if (isJewel) {
    ruleWarnings.push(
      '1.0 Jewel-Regel: Hartes 4-Mod-Limit (2P/2S), tierloser Mod-Pool — niemals Greater/Perfect Orbs verschwenden; Crit Chance rollt nicht auf Jewels.',
    );
  }

  if (lowerClass.includes('glove')) {
    ruleWarnings.push(
      '1.0 Gloves-Hinweis: Gloves rollen in 1.0 Critical Hit Chance (kein Critical Damage Bonus mehr).',
    );
  }

  if (item.rarity === 'Magic' && (item.itemLevel ?? 99) > 35) {
    // Check upgrading forgemark reminder only if low ilvl
  } else if ((item.itemLevel ?? 99) <= 35 && item.rarity === 'Rare') {
    ruleWarnings.push(
      'Upgrading Forgemarks (Sanguar Resin / Thread / Oil — früher Crimson Copper / Leather / Silver) funktionieren nur bis ilvl 35 (auch auf Essence- & Desecrated-Mods; mit Replacement-Forgemarks kombinierbar).',
    );
  }

  if (
    !item.corrupted &&
    !isTablet &&
    !isWaystone &&
    item.rarity === 'Rare' &&
    unknownAffixCount === 0 &&
    openPrefixes === 0 &&
    openSuffixes === 0 &&
    desecratedSlotFree
  ) {
    ruleWarnings.push(
      'Desecration-Risiko (6/6 Mods voll): Ein Abyssal Bone löscht bei vollen Slots 1 zufälligen bestehenden Mod — besser vorher 1 Slot freihalten.',
    );
  }

  return {
    isJewel,
    maxPrefixes,
    maxSuffixes,
    prefixCount,
    suffixCount,
    unknownAffixCount,
    openPrefixes,
    openSuffixes,
    craftedCount,
    desecratedCount,
    fracturedCount,
    craftedSlotFree,
    desecratedSlotFree,
    hasUnrevealedDesecrated,
    hasInferredAffixes,
    forgemarkEligible,
    forgemarkBlockReason,
    ruleWarnings,
  };
}

function evaluateWishlistMatch(item: ParsedItem, wishlist: BuildWishlist): WishlistMatchResult {
  // Check Chance Base Watchlist first (specifically Normal rarity bases like Heavy Belt, Stellar Amulet)
  let chanceBaseHit: WishlistMatchResult['chanceBaseHit'] = null;
  if (item.rarity === 'Normal') {
    const lowerBase = item.baseType.toLowerCase();
    for (const rule of wishlist.chanceBases) {
      if (!rule.enabled) continue;
      if (lowerBase === rule.baseType.toLowerCase() || lowerBase.includes(rule.baseType.toLowerCase())) {
        if (!rule.minIlvl || (item.itemLevel ?? 0) >= rule.minIlvl) {
          chanceBaseHit = rule;
          break;
        }
      }
    }
  }

  const candidateSlots = mapItemClassToSlots(item.itemClass);
  const isWeaponCandidate = candidateSlots.includes('weapon1');
  const slotsToCheck: EquipSlot[] =
    isWeaponCandidate && !candidateSlots.includes('offhand')
      ? [...candidateSlots, 'offhand']
      : candidateSlots;
  const allModText = [...item.implicits, ...item.explicits, ...item.enchants]
    .map((m) => m.cleanText.toLowerCase())
    .join('\n');

  let lockedSlotBlocked: EquipSlot | null = null;
  let lockedUniqueName: string | null = null;
  const matchedSlots: EquipSlot[] = [];
  let baseMatched = false;
  const mustHaveHits = new Set<string>();
  const niceToHaveHits = new Set<string>();

  for (const slot of slotsToCheck) {
    const rule = wishlist.slots[slot];
    if (!rule) continue;

    const isDualWieldOffhandCheck = isWeaponCandidate && slot === 'offhand';

    if (rule.status === 'locked_unique') {
      if (!isDualWieldOffhandCheck) {
        lockedSlotBlocked = slot;
        lockedUniqueName = rule.lockedUniqueName ?? 'Locked Unique';
      }
      continue;
    }

    if (rule.status === 'satisfied') {
      continue;
    }

    const hasExplicitBases = rule.targetBases.length > 0;
    // Dual-wield weapons may only match `offhand` via an explicit matching base type
    // so pure mod matches never assign a weapon to a Focus/Shield offhand slot.
    if (isDualWieldOffhandCheck && !hasExplicitBases) {
      continue;
    }

    const slotBaseMatch =
      !hasExplicitBases ||
      rule.targetBases.some((b) => item.baseType.toLowerCase().includes(b.toLowerCase()));

    // Strict base matching: if the slot defines explicit target bases, other bases never match this slot
    if (hasExplicitBases && !slotBaseMatch) {
      continue;
    }

    const slotMustHits = rule.mustHaveMods.filter((mod) =>
      allModText.includes(mod.toLowerCase()),
    );
    const slotNiceHits = rule.niceToHaveMods.filter((mod) =>
      allModText.includes(mod.toLowerCase()),
    );

    if ((hasExplicitBases && slotBaseMatch) || slotMustHits.length > 0 || slotNiceHits.length > 0) {
      matchedSlots.push(slot);
      if (hasExplicitBases && slotBaseMatch) {
        baseMatched = true;
      }
      for (const h of slotMustHits) mustHaveHits.add(h);
      for (const h of slotNiceHits) niceToHaveHits.add(h);
    }
  }

  return {
    matchedSlots,
    lockedSlotBlocked,
    lockedUniqueName,
    baseMatched,
    mustHaveHits: Array.from(mustHaveHits),
    niceToHaveHits: Array.from(niceToHaveHits),
    totalTargetCount: mustHaveHits.size + niceToHaveHits.size,
    chanceBaseHit,
  };
}

function getTierWeightFactor(tier: number | null, stageId: BaseProgressionStageId): number {
  if (tier === null) return 1;
  if (stageId === 'early_campaign' || stageId === 'late_campaign') return 1;
  if (stageId === 'early_mapping') {
    if (tier <= 4) return 1;
    if (tier === 5) return 0.5;
    return 0;
  }
  if (stageId === 'progression_mapping') {
    if (tier <= 3) return 1;
    if (tier === 4) return 0.5;
    return 0;
  }
  // lategame_mapping & endgame_pinnacle: T1 is best, T5+ is dead roll
  if (tier <= 3) return 1;
  if (tier === 4) return 0.35;
  return 0;
}

function isLocalDefenceArmourClass(itemClass: string): boolean {
  const c = itemClass.toLowerCase();
  return (
    c.includes('helmet') ||
    c.includes('body') ||
    c.includes('glove') ||
    c.includes('boot') ||
    c.includes('shield') ||
    c.includes('buckler') ||
    c.includes('foci') ||
    c.includes('focus')
  );
}

function analyzeModSynergy(
  item: ParsedItem,
  stageId: BaseProgressionStageId,
): {
  synergyScore: number;
  highValueHits: Array<{ mod: ParsedModifier; label: string; weight: number }>;
  coreCombatHits: number;
  topTierCount: number;
  t1HitCount: number;
  valuableImplicitText: string | null;
  movementSpeedValue: number;
} {
  const highValueHits: Array<{ mod: ParsedModifier; label: string; weight: number }> = [];
  const isArmourItem = isLocalDefenceArmourClass(item.itemClass);
  let synergyScore = 0;
  let coreCombatHits = 0;
  let topTierCount = 0;
  let t1HitCount = 0;
  let movementSpeedValue = 0;

  for (const mod of item.explicits) {
    const tierFactor = getTierWeightFactor(mod.tier, stageId);
    if (tierFactor <= 0) {
      continue;
    }

    let matched = false;
    let isCoreCategory = false;
    for (const pattern of HIGH_VALUE_MOD_PATTERNS) {
      if (pattern.armourOnly && !isArmourItem) continue;
      if (pattern.regex.test(mod.cleanText)) {
        const effectiveWeight =
          tierFactor < 1 ? Math.min(1, Math.round(pattern.weight * tierFactor)) : pattern.weight;
        if (effectiveWeight <= 0) break;

        highValueHits.push({ mod, label: pattern.label, weight: effectiveWeight });
        synergyScore += effectiveWeight;
        matched = true;
        isCoreCategory = pattern.category !== 'utility';
        if (pattern.label === 'Movement Speed' && mod.values[0]) {
          movementSpeedValue = Math.max(movementSpeedValue, mod.values[0]);
        }
        break;
      }
    }
    if (matched) {
      if (isCoreCategory && tierFactor >= 1) {
        coreCombatHits++;
      }
      if (mod.tier === 1) {
        t1HitCount++;
      }
      if (mod.tier !== null && mod.tier <= 2) {
        topTierCount++;
        synergyScore += 1;
      }
    }
  }

  let valuableImplicitText: string | null = null;
  const lowerClass = item.itemClass.toLowerCase();
  const isJewellery =
    lowerClass.includes('ring') ||
    lowerClass.includes('amulet') ||
    lowerClass.includes('belt');
  if (isJewellery) {
    const strongImplicitRegex =
      /to (fire|cold|lightning|all elemental|chaos) resistance|\+\d+ to spirit|\+\d+ to maximum (life|energy shield)|\+\d+ to all attributes/i;
    const hit = item.implicits.find((imp) => strongImplicitRegex.test(imp.cleanText));
    if (hit) {
      valuableImplicitText = hit.cleanText;
      if (highValueHits.length >= 2) {
        synergyScore += 1;
      }
    }
  }

  return {
    synergyScore,
    highValueHits,
    coreCombatHits,
    topTierCount,
    t1HitCount,
    valuableImplicitText,
    movementSpeedValue,
  };
}

function buildTradeFilterSuggestion(
  item: ParsedItem,
  stageId: BaseProgressionStageId,
): TradeFilterSuggestion | null {
  if (item.rarity === 'Normal' || item.rarity === 'Currency') return null;

  const scored: Array<{ mod: ParsedModifier; score: number }> = [];
  const fluff: string[] = [];
  const isArmourItem = isLocalDefenceArmourClass(item.itemClass);

  for (const mod of item.explicits) {
    const tierFactor = getTierWeightFactor(mod.tier, stageId);
    if (tierFactor <= 0) {
      fluff.push(mod.cleanText);
      continue;
    }
    let score = 0;
    for (const p of HIGH_VALUE_MOD_PATTERNS) {
      if (p.armourOnly && !isArmourItem) continue;
      if (p.regex.test(mod.cleanText)) {
        score = Math.round(p.weight * tierFactor) + (mod.tier !== null && mod.tier <= 2 ? 2 : 0);
        break;
      }
    }
    if (score > 0) {
      scored.push({ mod, score });
    } else {
      fluff.push(mod.cleanText);
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 4);
  if (top.length === 0) return null;

  return {
    baseType: item.itemClass.toLowerCase().includes('wand') ||
      item.baseType.toLowerCase().includes('breach ring')
      ? item.baseType
      : null,
    minIlvl: item.itemLevel && item.itemLevel >= 75 ? item.itemLevel : null,
    mods: top.map((entry, idx) => {
      const val = entry.mod.values[0];
      const suggestedMin =
        typeof val === 'number' && val > 1
          ? Math.max(1, Math.floor(val * 0.8))
          : val ?? null;
      return {
        text: entry.mod.cleanText,
        suggestedMinValue: suggestedMin,
        selectedByDefault: idx < 3,
      };
    }),
    fluffModsIgnored: fluff,
  };
}

function isCurrencyMaterial(item: ParsedItem): boolean {
  if (item.rarity === 'Currency') return true;
  const c = item.itemClass.toLowerCase();
  return (
    c.includes('currency') ||
    c.includes('omen') ||
    c.includes('essence') ||
    c.includes('rune') ||
    c.includes('fragment') ||
    c.includes('socketable')
  );
}

function isTabletItem(item: ParsedItem): boolean {
  const c = item.itemClass.toLowerCase();
  const b = item.baseType.toLowerCase();
  return c.includes('tablet') || b.includes('tablet');
}

function isWaystoneItem(item: ParsedItem): boolean {
  const c = item.itemClass.toLowerCase();
  const b = item.baseType.toLowerCase();
  return c.includes('waystone') || b.includes('waystone');
}

function analyzeMapMods(
  item: ParsedItem,
  patterns: MapModPattern[],
): {
  chaseHits: Array<{ mod: ParsedModifier; label: string; weight: number }>;
  juiceHits: Array<{ mod: ParsedModifier; label: string; weight: number }>;
  fluff: string[];
} {
  const chaseHits: Array<{ mod: ParsedModifier; label: string; weight: number }> = [];
  const juiceHits: Array<{ mod: ParsedModifier; label: string; weight: number }> = [];
  const fluff: string[] = [];

  for (const mod of [...item.implicits, ...item.explicits]) {
    let matched: MapModPattern | null = null;
    for (const p of patterns) {
      if (p.regex.test(mod.cleanText)) {
        matched = p;
        break;
      }
    }
    if (matched) {
      if (matched.chase) {
        chaseHits.push({ mod, label: matched.label, weight: matched.weight });
      } else {
        juiceHits.push({ mod, label: matched.label, weight: matched.weight });
      }
    } else {
      fluff.push(mod.cleanText);
    }
  }

  return { chaseHits, juiceHits, fluff };
}

function evaluateTabletOrWaystone(
  item: ParsedItem,
  ctx: EvaluationContext,
  audit: ModSlotAudit,
  wishlistMatch: WishlistMatchResult,
  filterMatch: FilterMatchInfo | null,
): ItemEvaluation {
  const isTablet = isTabletItem(item);
  const patterns = isTablet ? TABLET_MOD_PATTERNS : WAYSTONE_MOD_PATTERNS;
  const { chaseHits, juiceHits, fluff } = analyzeMapMods(item, patterns);
  const allHits = [...chaseHits, ...juiceHits].sort((a, b) => b.weight - a.weight);

  const detailedReasons: string[] = [];
  const usesRemaining = item.mapMeta?.usesRemaining;
  const waystoneTier = item.mapMeta?.waystoneTier;

  if (chaseHits.length > 0) {
    detailedReasons.push(
      `Chase-Mods erkannt: ${chaseHits.map((h) => h.label).join(', ')}.`,
    );
  }
  if (juiceHits.length > 0) {
    detailedReasons.push(
      `Juice-Mods: ${juiceHits.map((h) => h.label).join(', ')}.`,
    );
  }
  if (isTablet && usesRemaining !== undefined) {
    detailedReasons.push(
      usesRemaining >= 10
        ? `Volle 10 Uses (${usesRemaining}x) — ideal für Trade/Crafting.`
        : `Nur noch ${usesRemaining} Uses übrig (Markt sucht primär 10 Uses — eher selbst laufen oder kombinieren).`,
    );
  }
  if (!isTablet && waystoneTier !== undefined) {
    detailedReasons.push(`Waystone Tier T${waystoneTier}.`);
  }

  let verdict: TriageVerdict = 'self_use_stash';
  const perspective: ItemEvaluation['perspective'] =
    ctx.playMode === 'ssf' ? 'SSF Self-Use' : 'Market';
  const recommendedOrbs: string[] = [];
  const phaseASteps: string[] = [];
  let killSwitch = 'Niemals vendorn — als Map-Material behalten oder neu rollen.';
  let oneLineReason = 'Map-Material / Behalten — nicht beim Vendor verkaufen.';

  if (isTablet) {
    const canCraft = !item.corrupted && (item.rarity === 'Normal' || item.rarity === 'Magic' || (item.rarity === 'Rare' && (audit.openPrefixes > 0 || audit.openSuffixes > 0)));
    if (chaseHits.length > 0 && item.rarity === 'Rare' && allHits.length >= 2) {
      verdict = ctx.playMode === 'ssf' ? 'self_use_stash' : 'sell_as_is';
      oneLineReason =
        usesRemaining !== undefined && usesRemaining < 10
          ? `Starkes Chase-Tablet (${chaseHits[0]!.label}), aber ${usesRemaining} Uses — selbst laufen oder günstig listen.`
          : `High-Value Chase-Tablet (${chaseHits.map((h) => h.label).join(' + ')}) — unbedingt auf Trade prüfen!`;
      phaseASteps.push(
        'Trade-Preischeck über die markierten Chase-Mods + Uses machen, bevor du es im Atlas verbrauchst.',
        'Besonders wertvoll: +1 Modifier on Rare Monsters, Additional Random Modifiers, Ritual Reroll, Logbook/Verisium/Breach Rares.',
      );
    } else if (
      (chaseHits.length > 0 && canCraft) ||
      (item.rarity === 'Normal' && !item.corrupted) ||
      (item.rarity === 'Magic' && !item.corrupted && allHits.length >= 1)
    ) {
      verdict = 'craft_candidate';
      if (item.rarity === 'Normal') {
        oneLineReason = 'Map-Material / Tablet-Craft-Base — mit Transmute/Augment/Alchemy auf Chase-Mods rollen.';
        phaseASteps.push(
          'Mit Orb of Transmutation + Augmentation starten (oder Alchemy Orb auf 4 Mods).',
          'Gesuchte Ziel-Mods: +1 Modifier on Rare Monsters, Map has 1–2 Additional Random Modifiers, Ritual Extra-Reroll, Quantity / Rare Monsters.',
        );
        recommendedOrbs.push('Orb of Transmutation', 'Orb of Augmentation', 'Orb of Alchemy');
      } else {
        oneLineReason =
          chaseHits.length > 0
            ? `Chase-Mod getroffen (${chaseHits[0]!.label}) — per Regal/Atlas-Passives hochziehen!`
            : `Guter Tablet-Ansatz (${allHits[0]?.label ?? 'Mod'}) — mit Augment/Regal auf Chase-Combo testen.`;
        phaseASteps.push(
          'Bei 1 Mod zuerst Orb of Augmentation ergänzen.',
          'Bei starkem Magic-Pair per Regal Orb (+ Atlas-Passive für Rare Tablets auf 4 Mods) upgraden oder direkt als Map-Material nutzen.',
        );
        recommendedOrbs.push('Orb of Augmentation', 'Regal Orb');
      }
      killSwitch = 'Kein Treffer nach Transmute/Aug? Mit Alchemy rerollen oder für Atlas-Runs im Stash behalten.';
    } else {
      verdict = 'self_use_stash';
      oneLineReason =
        'Map-Material / Tablet behalten (kein Vendor) — für eigene Maps laufen oder per Alchemy/Reforging neu rollen.';
      phaseASteps.push(
        'Als Map-Material im Tablet-Stash behalten (niemals vendorn).',
        'Bei Bedarf per Orb of Alchemy / Reforging Bench neu auf Chase-Mods rollen.',
      );
      recommendedOrbs.push('Orb of Alchemy');
    }
  } else {
    // Waystone triage & crafting
    const highTier = (waystoneTier ?? 15) >= 14;
    if ((chaseHits.length > 0 && allHits.length >= 2) || allHits.length >= 3) {
      if (item.rarity === 'Rare' && item.explicits.length >= 4) {
        verdict = ctx.playMode === 'ssf' ? 'self_use_stash' : 'sell_as_is';
        oneLineReason = `High-Juice Waystone${waystoneTier ? ` (T${waystoneTier})` : ''} (${allHits.slice(0, 2).map((h) => h.label).join(' + ')}) — laufen oder handeln!`;
        phaseASteps.push(
          '5-Mod Sweet-Spot beachten (erlaubt Revives; 6. Mod nur mit 1-Portal-Risiko hinzufügen).',
          'Vor dem Start auf build-brechende Brick-Mods prüfen (Recovery/Penetration).',
        );
      } else if (!item.corrupted) {
        verdict = 'craft_candidate';
        oneLineReason = `Starker Waystone-Ansatz (${allHits[0]!.label}) — auf 5 Mods hochcraften.`;
        phaseASteps.push(
          'Mit Regal / Exalted Orbs gezielt auf max. 5 Mods ausbauen (Revives bleiben erhalten).',
          'Top-Synergien: +1 Modifier on Rare Monsters + Item Quantity + Item Rarity + More Rare Monsters.',
        );
        recommendedOrbs.push('Regal Orb', 'Exalted Orb');
      }
    } else if ((item.rarity === 'Normal' || item.rarity === 'Magic') && !item.corrupted && highTier) {
      verdict = 'craft_candidate';
      oneLineReason = `Map-Material / High-Tier Waystone${waystoneTier ? ` (T${waystoneTier})` : ''} — mit Alchemy/Exalt juicen.`;
      phaseASteps.push(
        item.rarity === 'Normal'
          ? 'Mit Orb of Alchemy auf 4 Mods bringen und auf Quantity / Rarity / Rare Monsters / +1 Rare-Mod rollen.'
          : 'Mit Augment/Regal/Exalt bis zum 5-Mod Sweet-Spot ausbauen, sofern kein Brick-Mod stört.',
      );
      recommendedOrbs.push(item.rarity === 'Normal' ? 'Orb of Alchemy' : 'Regal Orb', 'Exalted Orb');
      killSwitch = 'Bei unspielbarem Brick-Mod per Chaos Orb / Vaal oder 3-zu-1 Reforging Bench umwandeln.';
    } else {
      verdict = 'self_use_stash';
      oneLineReason = `Map-Material / Waystone${waystoneTier ? ` (T${waystoneTier})` : ''} behalten (nicht vendorn).`;
      phaseASteps.push(
        'Im Map-Stash behalten (zum Laufen, Alchemy-Rolling oder 3-zu-1 Upgrade an der Reforging Bench).',
      );
    }
  }

  const tradeFilter: TradeFilterSuggestion | null =
    ctx.playMode === 'trade' && item.rarity !== 'Normal' && allHits.length > 0
      ? {
          baseType: isTablet ? item.baseType : null,
          minIlvl: null,
          mods: allHits.slice(0, 4).map((entry, idx) => {
            const val = entry.mod.values[0];
            const suggestedMin =
              typeof val === 'number' && val > 1
                ? Math.max(1, Math.floor(val * 0.8))
                : val ?? null;
            return {
              text: entry.mod.cleanText,
              suggestedMinValue: suggestedMin,
              selectedByDefault: idx < 3,
            };
          }),
          fluffModsIgnored: fluff,
        }
      : null;

  return {
    item,
    verdict,
    perspective,
    confidenceNote: isTablet ? 'Precursor / Atlas Tablet' : 'Waystone / Map-Material',
    oneLineReason,
    detailedReasons,
    audit,
    wishlistMatch,
    filterMatch,
    topBaseCategory: isTablet ? 'Atlas Tablet' : 'Atlas Waystone',
    ilvlStatus: 'meets_stage',
    craftingGuidance: {
      phaseATitle: isTablet ? 'Tablet Craft & Preis-Check' : 'Waystone Craft & 5-Mod Sweet-Spot',
      phaseASteps,
      killSwitch,
      recommendedOrbs,
    },
    tradeFilter,
  };
}

function matchesFilterBase(
  itemBaseLower: string,
  candidateBase: string,
  allowWordBoundaryFallback: boolean,
): boolean {
  const cand = candidateBase.toLowerCase();
  if (!cand) return false;
  if (itemBaseLower === cand) return true;
  if (!allowWordBoundaryFallback) return false;

  const idx = itemBaseLower.indexOf(cand);
  if (idx === -1) return false;
  const prevOk = idx === 0 || itemBaseLower[idx - 1] === ' ';
  const endIdx = idx + cand.length;
  const nextOk = endIdx === itemBaseLower.length || itemBaseLower[endIdx] === ' ';
  return prevOk && nextOk;
}

function matchLootFilter(
  item: ParsedItem,
  filter: ImportedLootFilterProfile,
): FilterMatchInfo | null {
  if (isCurrencyMaterial(item)) {
    return null;
  }

  const lowerBase = item.baseType.toLowerCase();
  const ilvl = item.itemLevel ?? 0;
  const isMagic = item.rarity === 'Magic';

  if (item.rarity === 'Unique') {
    if (filter.excellentUniqueBases.some((b) => matchesFilterBase(lowerBase, b, false))) {
      return {
        matched: true,
        category: 'excellent_unique',
        badge: 'Filter: Excellent Unique',
        detail: `Base "${item.baseType}" ist in deinem .filter als Excellent Unique markiert.`,
      };
    }
    if (filter.goodUniqueBases.some((b) => matchesFilterBase(lowerBase, b, false))) {
      return {
        matched: true,
        category: 'good_unique',
        badge: 'Filter: Good/Potential Unique',
        detail: `Base "${item.baseType}" ist in deinem .filter als Good/Potential Unique markiert.`,
      };
    }
    if (filter.hiddenUniqueBases.some((b) => matchesFilterBase(lowerBase, b, false))) {
      return {
        matched: false,
        category: 'hidden_unique',
        badge: 'Filter: Hidden Unique',
        detail: `Laut deinem .filter (${filter.fileName}) ein Hidden Unique — in der Regel Disenchant/Vendor.`,
      };
    }
    return null;
  }

  if (
    item.rarity === 'Normal' &&
    filter.chanceBases.some((b) => matchesFilterBase(lowerBase, b, false))
  ) {
    return {
      matched: true,
      category: 'chance_base',
      badge: 'Filter: Chance Base',
      detail: `Base "${item.baseType}" steht in deinem .filter unter Chance Bases.`,
    };
  }

  const customHit = filter.customRuleBases.find((c) =>
    matchesFilterBase(lowerBase, c.baseType, isMagic),
  );
  if (customHit) {
    return {
      matched: true,
      category: 'custom_rule',
      badge: 'Filter: Custom Rule',
      detail: `Custom Rule aus .filter: ${customHit.ruleLabel}`,
    };
  }

  const lowerClass = item.itemClass.toLowerCase();
  const is2HOrBody =
    lowerClass.includes('bow') ||
    lowerClass.includes('stave') ||
    lowerClass.includes('staff') ||
    lowerClass.includes('two hand') ||
    lowerClass.includes('body');
  const socketThreshold = is2HOrBody
    ? filter.exceptionalSocketThreshold2H
    : filter.exceptionalSocketThreshold1H;

  if (
    item.rarity === 'Normal' &&
    !item.corrupted &&
    (item.quality >= filter.exceptionalQualityThreshold || item.sockets >= socketThreshold)
  ) {
    return {
      matched: true,
      category: 'exceptional_base',
      badge: 'Filter: Exceptional Base',
      detail: `Exceptional Base laut .filter (Quality >= ${filter.exceptionalQualityThreshold}% oder Sockets >= ${socketThreshold}).`,
    };
  }

  if (item.rarity === 'Normal') {
    const craftRule = filter.craftingNormalBases.find(
      (r) => matchesFilterBase(lowerBase, r.baseType, false) && ilvl >= r.minIlvl,
    );
    if (craftRule) {
      return {
        matched: true,
        category: 'crafting_base',
        badge: `Filter: Crafting Base (ilvl ${craftRule.minIlvl}+)`,
        detail: `Normale ${craftRule.tier === 'excellent' ? 'Excellent-' : ''}Crafting-Base aus deinem .filter (min ilvl ${craftRule.minIlvl}).`,
      };
    }
  }

  if (filter.favouriteBases.some((b) => matchesFilterBase(lowerBase, b, isMagic))) {
    return {
      matched: true,
      category: 'favourite_base',
      badge: 'Filter: Favourite Base',
      detail: `Base "${item.baseType}" ist in deinem .filter als Favourite Base hervorgehoben.`,
    };
  }

  if (filter.hidesGenericGear) {
    return {
      matched: false,
      category: 'not_highlighted',
      badge: 'Filter: Nicht hervorgehoben',
      detail: `Base "${item.baseType}" ist in "${filter.fileName}" nicht in den Show-Listen hervorgehoben.`,
    };
  }

  return null;
}

interface HeadlineBlock {
  reason: string;
  warning: string;
  killSwitch: string;
  alsoBlockTradeFlip: boolean;
}

function evaluateChanceBaseItem(
  item: ParsedItem,
  targetLabel: string,
  detailedReasons: string[],
  audit: ModSlotAudit,
  wishlistMatch: WishlistMatchResult,
  filterMatch: ItemEvaluation['filterMatch'],
  topBaseCategory: string | null,
  ilvlStatus: ItemEvaluation['ilvlStatus'],
): ItemEvaluation {
  detailedReasons.unshift(`CHANCE BASE – NICHT VENDORN! Ziel: ${targetLabel}.`);
  return {
    item,
    verdict: 'chance_base',
    perspective: 'Chance Watchlist',
    confidenceNote: item.hasAdvancedCopy ? 'Advanced Copy' : 'Standard Copy',
    oneLineReason: `Chance Base für ${targetLabel} (${item.baseType}) — behalten / Orb of Chance.`,
    detailedReasons,
    audit,
    wishlistMatch,
    filterMatch,
    topBaseCategory,
    ilvlStatus,
    craftingGuidance: {
      phaseATitle: 'Chance-Base Watchlist',
      phaseASteps: [
        `Als normale (weiße) Base für "${targetLabel}" sichern.`,
        'Nicht versehentlich beim Vendor oder an der Salvage Bench vernichten.',
      ],
      killSwitch: 'Kein Crafting nötig — mit Orb of Chance testen oder im Bulk verkaufen.',
      recommendedOrbs: ['Orb of Chance'],
    },
    tradeFilter: null,
  };
}

function evaluateCurrencyMaterialItem(
  item: ParsedItem,
  ctx: EvaluationContext,
  perspective: ItemEvaluation['perspective'],
  audit: ModSlotAudit,
  wishlistMatch: WishlistMatchResult,
): ItemEvaluation {
  const qty = item.stackSize ?? 1;
  const rate = ctx.prices?.rates.find(
    (r) =>
      r.name.toLowerCase() === item.baseType.toLowerCase() ||
      r.name.toLowerCase() === item.name.toLowerCase(),
  );

  let priceText = 'Currency / Crafting-Material — im Stash behalten.';
  if (rate) {
    const stackVal = Math.round(rate.chaosEquivalent * qty * 100) / 100;
    priceText =
      qty > 1
        ? `Currency (${qty}x) — ~${rate.chaosEquivalent}c / Stück (Stack ~${stackVal}c).`
        : `Currency — ~${rate.chaosEquivalent}c / Stück (im Stash behalten).`;
  }

  return {
    item,
    verdict: 'currency_keep',
    perspective,
    confidenceNote: 'Currency / Stackable',
    oneLineReason: priceText,
    detailedReasons: [
      priceText,
      ...(item.currencyDescription ? [item.currencyDescription] : []),
    ],
    audit,
    wishlistMatch,
    filterMatch: null,
    topBaseCategory: null,
    ilvlStatus: 'unknown',
    craftingGuidance: {
      phaseATitle: 'Currency & Material',
      phaseASteps: [
        'Im Currency-Tab / Stash behalten oder über Currency Exchange handeln.',
        'Niemals beim NPC-Vendor verkaufen.',
      ],
      killSwitch: 'Kein Item-Craft nötig.',
      recommendedOrbs: [],
    },
    tradeFilter: null,
  };
}

function evaluateUniqueItem(
  item: ParsedItem,
  ctx: EvaluationContext,
  effectiveTierStageId: BaseProgressionStageId,
  useCustomFilterRules: boolean,
  perspective: ItemEvaluation['perspective'],
  detailedReasons: string[],
  audit: ModSlotAudit,
  wishlistMatch: WishlistMatchResult,
  filterMatch: ItemEvaluation['filterMatch'],
  topBaseCategory: string | null,
  ilvlStatus: ItemEvaluation['ilvlStatus'],
): ItemEvaluation {
  const uniqueRate = ctx.uniquePrices?.rates.find(
    (r) => r.name.toLowerCase() === item.name.toLowerCase(),
  );
  const priceLabel = uniqueRate ? formatUniquePriceLabel(uniqueRate) : null;

  if (priceLabel) {
    detailedReasons.unshift(
      `poe.ninja Richtwert (${ctx.uniquePrices?.league ?? 'Live'}): ${priceLabel} (Basis-Durchschnitt — Top-Rolls / Corrupts können deutlich abweichen).`,
    );
  }

  if (useCustomFilterRules && filterMatch?.category === 'hidden_unique' && ctx.playMode === 'trade') {
    const verdict: TriageVerdict =
      item.quality > 0 || item.sockets > 0 ? 'salvage_bench' : 'vendor_disenchant';
    return {
      item,
      verdict,
      perspective,
      confidenceNote: 'Unique (.filter Hidden)',
      oneLineReason: priceLabel
        ? `Hidden Unique laut .filter (poe.ninja ${priceLabel}) — Roll/Corrupt vor Disenchant prüfen.`
        : 'Laut deinem .filter ein Hidden Unique (Disenchant/Vendor, außer Sonder-Roll).',
      detailedReasons,
      audit,
      wishlistMatch,
      filterMatch,
      topBaseCategory,
      ilvlStatus,
      craftingGuidance: {
        phaseATitle: 'Hidden Unique (.filter)',
        phaseASteps: [
          item.quality > 0 || item.sockets > 0
            ? 'An der Salvage Bench zerlegen oder disenchanten.'
            : 'Disenchanten für Chance/Regal Shards (außer perfekter/korrupter Sonder-Roll).',
        ],
        killSwitch: 'Standardmäßig vom .filter ausgeblendet.',
        recommendedOrbs: [],
      },
      tradeFilter: buildTradeFilterSuggestion(item, effectiveTierStageId),
    };
  }

  const verdict: TriageVerdict = ctx.playMode === 'ssf' ? 'self_use_stash' : 'sell_as_is';
  detailedReasons.push('Unique Item — auf Roll-Qualität und Marktpreis/Build-Nutzen prüfen.');
  const hasUncorruptedGrantedSkill = !item.corrupted && item.grantedSkills.length > 0;
  const uniqueSteps: string[] = [
    'Rolls mit Trade vergleichen (Vaal Orb nur bei entbehrlichen Spares).',
  ];
  const uniqueOrbs: string[] = [];
  if (hasUncorruptedGrantedSkill) {
    uniqueSteps.push(
      'Granted Skill Pre-Corrupt / Flip-Check: Vor einem Vaal Orb zuerst Sockets/Links → Quality → Perfect Flux (hebt den Granted Skill auf Lvl 20; auf gefragten Uniques oft eigener Trade-Profit).',
    );
    uniqueOrbs.push('Perfect Flux');
  }
  if (!item.corrupted && item.name.toLowerCase().includes("pale sovereign's demand")) {
    uniqueSteps.push(
      'Uncorrupted 3-Mod Pale Sovereign\'s Demand: Affinities lassen sich per Divine Orb neu rollen! Niemals blind zum Floor-Preis verkaufen — Top-Affinities (z. B. Greater Molten/Glacial + Moderate Berserk) prüfen.',
    );
    uniqueOrbs.push('Divine Orb');
  }
  const oneLineReason =
    filterMatch?.category === 'excellent_unique'
      ? priceLabel
        ? `Excellent Unique laut .filter — poe.ninja ${priceLabel} — unbedingt auf Trade prüfen!`
        : 'Excellent Unique laut .filter — unbedingt auf Trade prüfen!'
      : priceLabel
        ? ctx.playMode === 'ssf'
          ? `Unique (poe.ninja ${priceLabel}) — für Build/Alts bunkern.`
          : `Unique — poe.ninja ${priceLabel} — direkt auf Trade prüfen!`
        : 'Unique — direkt auf Trade prüfen oder für Build/Alts bunkern.';

  return {
    item,
    verdict,
    perspective,
    confidenceNote: 'Unique',
    oneLineReason,
    detailedReasons,
    audit,
    wishlistMatch,
    filterMatch,
    topBaseCategory,
    ilvlStatus,
    craftingGuidance: {
      phaseATitle: 'Unique Check',
      phaseASteps: uniqueSteps,
      killSwitch: 'Keine Standard-Orbs auf Uniques möglich.',
      recommendedOrbs: uniqueOrbs,
    },
    tradeFilter: buildTradeFilterSuggestion(item, effectiveTierStageId),
  };
}

function detectMissingHeadlineBlock(params: {
  item: ParsedItem;
  ctx: EvaluationContext;
  stage: ReturnType<typeof resolveEffectiveStage>;
  effectiveTierStageId: BaseProgressionStageId;
  audit: ModSlotAudit;
  isMappingOrHigher: boolean;
  isStrictEndgame: boolean;
  isBoots: boolean;
  isCasterWeapon: boolean;
  isFocus: boolean;
  isSceptre: boolean;
  isAttackWeapon: boolean;
  movementSpeedValue: number;
}): HeadlineBlock | null {
  const {
    item,
    ctx,
    stage,
    effectiveTierStageId,
    audit,
    isMappingOrHigher,
    isStrictEndgame,
    isBoots,
    isCasterWeapon,
    isFocus,
    isSceptre,
    isAttackWeapon,
    movementSpeedValue,
  } = params;

  if (!isMappingOrHigher) return null;

  if (isBoots) {
    if (item.rarity === 'Rare') {
      if (movementSpeedValue === 0) {
        const prefixStatus =
          audit.openPrefixes === 0
            ? 'Alle 3 Prefixe voll ohne Movement Speed'
            : 'Offener Prefix hat nur sehr geringe MS-Trefferchance';
        return {
          reason: `Boots ohne Movement Speed (Ziel ≥ ${stage.bootsMsTarget}% MS) — ohne High-MS kein sinnvoller Craft / kaum verkäuflich.`,
          warning: `Fehlender Pflicht-Mod (Boots): 0% Movement Speed (${prefixStatus}; Ziel ≥ ${stage.bootsMsTarget}% MS).`,
          killSwitch: `Kill-Switch (Boots): 0% Movement Speed — ohne High-MS (Ziel ≥ ${stage.bootsMsTarget}% MS) kein Currency-Investment; direkt Disenchant/Salvage.`,
          alsoBlockTradeFlip: ctx.playMode === 'trade',
        };
      }
      if (isStrictEndgame && movementSpeedValue < Math.min(25, stage.bootsMsTarget)) {
        return {
          reason: `Boots mit nur ${movementSpeedValue}% Movement Speed (Ziel ≥ ${stage.bootsMsTarget}% MS) — kein Endgame-Craft-Kandidat.`,
          warning: `Low Movement Speed (${movementSpeedValue}% < Ziel ${stage.bootsMsTarget}% MS) — MS-Prefix ist blockiert; kein lohnender Endgame-Craft.`,
          killSwitch: `Kill-Switch (Boots): Nur ${movementSpeedValue}% MS (Ziel ≥ ${stage.bootsMsTarget}% MS) — MS-Prefix belegt, nicht weiter craften.`,
          alsoBlockTradeFlip: false,
        };
      }
    } else if (
      item.rarity === 'Magic' &&
      isStrictEndgame &&
      movementSpeedValue === 0 &&
      audit.prefixCount >= 1
    ) {
      return {
        reason: `Magic Boots ohne Movement Speed mit belegtem Prefix (Ziel ≥ ${stage.bootsMsTarget}% MS) — PoE2 No-Scour-Regel.`,
        warning: `Fehlender Pflicht-Mod (Boots): Magic-Prefix ohne Movement Speed belegt (Ziel ≥ ${stage.bootsMsTarget}% MS).`,
        killSwitch: `Kill-Switch (Boots): Einziger Magic-Prefix ohne Movement Speed belegt — nicht weiter craften; direkt Disenchant/Salvage.`,
        alsoBlockTradeFlip: true,
      };
    }
  } else if ((isCasterWeapon || isFocus) && item.rarity === 'Rare') {
    const hasPlusSkills = item.explicits.some((m) =>
      /\+\d+ to level of all .*skills/i.test(m.cleanText),
    );
    if (!hasPlusSkills && (isStrictEndgame || audit.openPrefixes === 0)) {
      const slotLabel = isFocus ? 'Focus' : 'Caster-Waffe';
      return {
        reason: `${slotLabel} ohne +Level of Spell/Elemental/Chaos Skills — ohne +Skills kein lohnender Craft-Kandidat.`,
        warning: `Fehlender Pflicht-Mod (${slotLabel}): Kein +Level of Spell/Elemental/Chaos Skills — ohne +Skills im Mapping/Endgame kein Craft-Kandidat.`,
        killSwitch: `Kill-Switch (${slotLabel}): Kein +Level of Spell/Elemental/Chaos Skills — kein Currency-Investment ohne +Skills (direkt Sell As-Is oder Disenchant).`,
        alsoBlockTradeFlip: false,
      };
    }
  } else if (isSceptre && item.rarity === 'Rare') {
    const hasSceptreHeadline = item.explicits.some((m) =>
      /\+\d+ to level of all .*skills|\+\d+ to spirit|increased spirit|allies in your presence/i.test(
        m.cleanText,
      ),
    );
    if (!hasSceptreHeadline && (isStrictEndgame || audit.openPrefixes === 0)) {
      return {
        reason: 'Sceptre ohne +Level of Skills / Spirit / Allies-Buff — kein lohnender Craft-Kandidat.',
        warning: 'Fehlender Pflicht-Mod (Sceptre): Weder +Level of Skills noch Spirit/Allies-Buff — im Mapping/Endgame kein Craft-Kandidat.',
        killSwitch: 'Kill-Switch (Sceptre): Kein +Skills / Spirit / Allies-Buff — kein Currency-Investment (direkt Sell As-Is oder Disenchant).',
        alsoBlockTradeFlip: false,
      };
    }
  } else if (isAttackWeapon && item.rarity === 'Rare') {
    const hasPlusAttackSkills = item.explicits.some((m) =>
      /\+\d+ to level of all .*skills/i.test(m.cleanText),
    );
    const hasStrongLocalWeaponDmg = item.explicits.some(
      (m) =>
        getTierWeightFactor(m.tier, effectiveTierStageId) >= 1 &&
        /(increased physical damage|adds \d+ to \d+ (physical|fire|cold|lightning|chaos) damage)/i.test(
          m.cleanText,
        ),
    );
    if (!hasPlusAttackSkills && !hasStrongLocalWeaponDmg && (isStrictEndgame || audit.openPrefixes === 0)) {
      return {
        reason: 'Waffe ohne +Level of Melee/Projectile/Attack Skills und ohne starken lokalen Phys/Ele-Damage — im Mapping/Endgame praktisch tot.',
        warning: 'Fehlender Pflicht-Mod (Waffe): Weder +Level of Melee/Projectile/Attack Skills noch starker lokaler Phys/Ele-Damage — kein Craft-Kandidat.',
        killSwitch: 'Kill-Switch (Waffe): Weder +Skills noch starker lokaler Schaden — kein Currency-Investment; direkt Disenchant/Salvage.',
        alsoBlockTradeFlip: ctx.playMode === 'trade',
      };
    }
  }

  return null;
}

function buildEquipmentCraftingGuidance(params: {
  item: ParsedItem;
  ctx: EvaluationContext;
  stage: ReturnType<typeof resolveEffectiveStage>;
  effectiveTierStageId: BaseProgressionStageId;
  verdict: TriageVerdict;
  audit: ModSlotAudit;
  wishlistMatch: WishlistMatchResult;
  topBaseCategory: string | null;
  ilvl: number;
  lowerClass: string;
  isJewel: boolean;
  isFocus: boolean;
  isCasterWeapon: boolean;
  isAttackWeapon: boolean;
  isMappingOrHigher: boolean;
  isStrictEndgame: boolean;
  isFinishedFullRare: boolean;
  openAffixes: number;
  synergyScore: number;
  topTierCount: number;
  highValueHits: ReadonlyArray<unknown>;
  unrevealedSide: string;
  unrevealedDeadInStrictTrade: boolean;
  promotedForUnveil: boolean;
  missingHeadlineBlock: HeadlineBlock | null;
}): ItemEvaluation['craftingGuidance'] {
  const {
    item,
    ctx,
    stage,
    effectiveTierStageId,
    verdict,
    audit,
    wishlistMatch,
    topBaseCategory,
    ilvl,
    lowerClass,
    isJewel,
    isFocus,
    isCasterWeapon,
    isAttackWeapon,
    isMappingOrHigher,
    isStrictEndgame,
    isFinishedFullRare,
    openAffixes,
    synergyScore,
    topTierCount,
    highValueHits,
    unrevealedSide,
    unrevealedDeadInStrictTrade,
    promotedForUnveil,
    missingHeadlineBlock,
  } = params;

  const recommendedOrbs: string[] = [];
  const phaseASteps: string[] = [];
  let killSwitch = 'Stopp bei Fehl-Roll — nicht mit blindem Exalt/Chaos weiterjagen.';
  const allExplicitLower = item.explicits.map((m) => m.cleanText.toLowerCase()).join('\n');

  if (verdict === 'craft_candidate') {
    if (isJewel) {
      phaseASteps.push('Standard Augment/Regal/Exalt nutzen (Jewels sind tierlos, max 4 Mods).');
      recommendedOrbs.push('Orb of Augmentation', 'Regal Orb', 'Exalted Orb');
      killSwitch = 'Wenn Mod 3 völlig off-build ist -> verkaufen/behalten, keine teuren Rettungsversuche.';
    } else if (item.rarity === 'Normal') {
      const orbTier =
        ilvl >= 75 && (effectiveTierStageId === 'lategame_mapping' || effectiveTierStageId === 'endgame_pinnacle')
          ? 'Perfect / Greater Orb of Transmutation'
          : 'Orb of Transmutation';
      phaseASteps.push(`Mit ${orbTier} + Augmentation auf 1–2 Zielmods testen.`);
      recommendedOrbs.push(orbTier, 'Orb of Augmentation');
      killSwitch = 'Wenn nach Transmute+Aug kein T1/T2 Zielmod trifft -> Base verwerfen / Salvage.';
    } else if (item.rarity === 'Magic') {
      if (item.explicits.length === 1 && audit.unknownAffixCount === 0) {
        if (audit.prefixCount === 1 && audit.suffixCount === 0) {
          phaseASteps.push(
            '1-Mod Magic (1P/0S): Zuerst Orb of Augmentation nutzen — trifft zu 100 % einen Suffix! Niemals vor dem Augment regalen (sonst nur 2-Mod-Rare statt 3-Mod-Rare).',
          );
          recommendedOrbs.push('Orb of Augmentation');
        } else if (audit.suffixCount === 1 && audit.prefixCount === 0) {
          phaseASteps.push(
            '1-Mod Magic (0P/1S): Zuerst Orb of Augmentation nutzen — trifft zu 100 % einen Prefix! Niemals vor dem Augment regalen (sonst nur 2-Mod-Rare statt 3-Mod-Rare).',
          );
          recommendedOrbs.push('Orb of Augmentation');
        }
      }

      const isArmourOrFocus =
        isFocus ||
        lowerClass.includes('helmet') ||
        lowerClass.includes('body') ||
        lowerClass.includes('glove') ||
        lowerClass.includes('boot') ||
        lowerClass.includes('shield') ||
        lowerClass.includes('buckler');
      const isPureEsArmour =
        isArmourOrFocus &&
        (item.defences.energyShield ?? 0) > 0 &&
        !(item.defences.armour ?? 0) &&
        !(item.defences.evasion ?? 0);
      const isArmourOrEvArmour =
        isArmourOrFocus &&
        ((item.defences.armour ?? 0) > 0 || (item.defences.evasion ?? 0) > 0);

      if (
        isAttackWeapon &&
        /increased physical damage/i.test(allExplicitLower) &&
        !/adds \d+ to \d+ physical damage/i.test(allExplicitLower)
      ) {
        phaseASteps.push(
          'Essence-Synergie: Essence of Abrasion garantiert Flat Physical Damage (skaliert lokal multiplikativ mit % Increased Physical). Hinweis: Falls später Perfect Essence of Battle (+3 Attack Skills) geplant ist, Magic → Rare per Regal upgraden (1-Crafted-Mod-Limit).',
        );
        recommendedOrbs.push('Essence of Abrasion');
      } else if (
        isArmourOrFocus &&
        /\+\d+ to (armour|evasion rating|maximum energy shield)/i.test(allExplicitLower) &&
        !/\d+% increased (armour|evasion|energy shield)/i.test(allExplicitLower)
      ) {
        phaseASteps.push(
          'Essence-Synergie: Essence / Greater Essence of Enhancement (+% lokale Defence) skaliert stark mit vorhandenem Flat-Defence-Mod.',
        );
        recommendedOrbs.push('Greater Essence of Enhancement');
      } else if (
        isCasterWeapon &&
        /\+\d+ to level of all .*skills|gain \d+% of damage as extra/i.test(allExplicitLower) &&
        !/spell damage/i.test(allExplicitLower)
      ) {
        phaseASteps.push(
          'Essence-Synergie: Greater Essence of Sorcery für garantierten Spell-Damage-Prefix (funktioniert nur, solange noch kein Spell-Damage-Mod drauf ist).',
        );
        recommendedOrbs.push('Greater Essence of Sorcery');
      } else if (isPureEsArmour) {
        phaseASteps.push(
          'Pure-ES-Hinweis: Keine Life-Essence nutzen — stattdessen ES-/Defence- oder Resistance-Essence für Magic → Rare wählen.',
        );
        recommendedOrbs.push(
          effectiveTierStageId === 'early_campaign' || effectiveTierStageId === 'late_campaign'
            ? 'Lesser/Normal Essence'
            : 'Greater Essence',
        );
      } else if (isArmourOrEvArmour) {
        phaseASteps.push(
          effectiveTierStageId === 'early_campaign' || effectiveTierStageId === 'late_campaign'
            ? 'Armour/Evasion-Gear: Life- oder Resistance-Essence (Lesser/Normal) statt blindem Regal nutzen.'
            : 'Armour/Evasion-Gear: Greater Life- oder Resistance-Essence deterministisch statt blindem Regal nutzen.',
        );
        recommendedOrbs.push('Greater Essence');
      } else {
        const duplicateNote =
          (isAttackWeapon || isCasterWeapon) && /(fire|cold|lightning) damage/i.test(allExplicitLower)
            ? ' (Essences können keinen bereits vorhandenen Elementar-/Mod-Typ doppelt auftragen.)'
            : '';
        phaseASteps.push(
          (effectiveTierStageId === 'early_campaign' || effectiveTierStageId === 'late_campaign'
            ? 'Lesser/Normal Essence passend zum Build statt blindem Regal nutzen.'
            : 'Greater Essence auf passenden Slot nutzen (deterministisch statt blindem Regal).') +
            duplicateNote,
        );
        recommendedOrbs.push('Greater Essence');
      }

      if (
        ctx.playMode === 'trade' &&
        item.explicits.length === 2 &&
        isMappingOrHigher &&
        (topTierCount >= 2 || (highValueHits.length >= 2 && synergyScore >= 5))
      ) {
        phaseASteps.push(
          'Trade-Option (Magic-Base): Starke 2-Mod-Magic-Bases verkaufen sich auch direkt ungecraftet gut an Crafter — vor dem Invest kurz Preis checken.',
        );
      }

      if (effectiveTierStageId === 'early_campaign' || effectiveTierStageId === 'late_campaign') {
        phaseASteps.push('Campaign-Hinweis: Essences können das benötigte Level (Requires Level) anheben.');
      }

      killSwitch = 'Wenn nach dem Upgrade auf Rare weniger als 2 starke Synergie-Mods stehen -> Abbruch.';
    } else {
      const exactAffixes = audit.unknownAffixCount === 0;
      const freePrefixOnly = exactAffixes && audit.openSuffixes === 0 && audit.openPrefixes > 0;
      const freeSuffixOnly = exactAffixes && audit.openPrefixes === 0 && audit.openSuffixes > 0;
      const allSixFull = exactAffixes && audit.openPrefixes === 0 && audit.openSuffixes === 0;

      if (freePrefixOnly) {
        phaseASteps.push(
          'Deterministische 0-Omen-Garantie (3/3 Suffixes voll): Der nächste Exalted Orb oder Abyssal Bone trifft zu 100 % einen Prefix — kein teures Omen of Sinistral Exaltation / Necromancy nötig!',
        );
        if (audit.desecratedSlotFree && (effectiveTierStageId === 'lategame_mapping' || effectiveTierStageId === 'endgame_pinnacle')) {
          phaseASteps.push(
            'Offener Desecration-Slot: Abyssal Bone direkt (ohne Sinistral-Omen) für garantierte Prefix-Unveil-Auswahl am Well of Souls.',
          );
          recommendedOrbs.push('Abyssal Bone');
        } else {
          phaseASteps.push(
            'Gezieltes Exalting auf offenen Prefix (ab T15+ mit Greater/Perfect Exalted Orb, ohne Sinistral-Omen).',
          );
          recommendedOrbs.push('Greater Exalted Orb');
        }
      } else if (freeSuffixOnly) {
        phaseASteps.push(
          'Deterministische 0-Omen-Garantie (3/3 Prefixes voll): Der nächste Exalted Orb oder Abyssal Bone trifft zu 100 % einen Suffix — kein teures Omen of Dextral Exaltation / Necromancy nötig!',
        );
        if (audit.desecratedSlotFree && (effectiveTierStageId === 'lategame_mapping' || effectiveTierStageId === 'endgame_pinnacle')) {
          phaseASteps.push(
            'Offener Desecration-Slot: Abyssal Bone direkt (ohne Dextral-Omen) für garantierte Suffix-Unveil-Auswahl am Well of Souls.',
          );
          recommendedOrbs.push('Abyssal Bone');
        } else {
          phaseASteps.push(
            'Gezieltes Exalting auf offenen Suffix (ab T15+ mit Greater/Perfect Exalted Orb, ohne Dextral-Omen).',
          );
          recommendedOrbs.push('Greater Exalted Orb');
        }
      } else if (allSixFull && audit.desecratedSlotFree) {
        phaseASteps.push(
          'Alle 6 Affix-Slots voll: Ein Abyssal Bone würde 1 zufälligen bestehenden Mod löschen — nur nutzen, wenn ein Mod entbehrlich ist (oder erst Annul/Omen einplanen).',
        );
      } else if (audit.desecratedSlotFree && (effectiveTierStageId === 'lategame_mapping' || effectiveTierStageId === 'endgame_pinnacle')) {
        phaseASteps.push(
          'Offenen Desecration-Slot prüfen (Omen of Sinistral/Dextral Necromancy + Bone -> Well of Souls).',
        );
        recommendedOrbs.push('Abyssal Bone', 'Omen of Sinistral/Dextral Necromancy');
      } else if (audit.openPrefixes > 0 || audit.openSuffixes > 0) {
        phaseASteps.push('Gezieltes Exalting (ab T15+ nur mit Greater/Perfect Exalt + Directional Omen).');
        recommendedOrbs.push('Greater Exalted Orb');
      }

      if (isMappingOrHigher && openAffixes >= 2) {
        const omenGreaterExPrice = findPriceChaos(ctx.prices, 'Omen of Greater Exaltation');
        const greaterExPrice = findPriceChaos(ctx.prices, 'Greater Exalted Orb');
        const perfectExPrice = findPriceChaos(ctx.prices, 'Perfect Exalted Orb');

        if (omenGreaterExPrice !== null) {
          if (isStrictEndgame && perfectExPrice !== null && omenGreaterExPrice < perfectExPrice) {
            const savings = Math.round((perfectExPrice - omenGreaterExPrice) * 100) / 100;
            phaseASteps.push(
              `Live-Spar-Trick (${openAffixes} freie Slots): 1× Omen of Greater Exaltation (${omenGreaterExPrice}c) + 1× Perfect Exalted Orb (${perfectExPrice}c) spart ~${savings}c gegenüber 2× Perfect Exalted Orb!`,
            );
            if (!recommendedOrbs.includes('Omen of Greater Exaltation')) {
              recommendedOrbs.push('Omen of Greater Exaltation');
            }
          } else if (greaterExPrice !== null && omenGreaterExPrice < greaterExPrice) {
            const savings = Math.round((greaterExPrice - omenGreaterExPrice) * 100) / 100;
            phaseASteps.push(
              `Live-Spar-Trick (${openAffixes} freie Slots): 1× Omen of Greater Exaltation (${omenGreaterExPrice}c) + 1× Greater Exalted Orb (${greaterExPrice}c) spart ~${savings}c gegenüber 2× Greater Exalted Orb!`,
            );
            if (!recommendedOrbs.includes('Omen of Greater Exaltation')) {
              recommendedOrbs.push('Omen of Greater Exaltation');
            }
          }
        }
      }

      if (audit.forgemarkEligible && highValueHits.length >= 2) {
        if (ilvl > 0 && ilvl <= 35) {
          phaseASteps.push(
            'Optional Varric Forgemark (ilvl ≤ 35): Gute Mods mit Upgrading Forgemark (Sanguar Resin/Thread/Oil, früher Crimson Copper/Leather/Silver) + schlechte Mods mit Base-Forgemark im selben Reforge markieren (Achtung: Iron/Hide/Gold ersetzt statt upzugraden!).',
          );
        } else if (ilvl >= 36 && ilvl <= 64) {
          phaseASteps.push(
            'Optional Varric Forgemark (ilvl 36–64): Item ablegen, ALLE ungewollten Mods markieren (Base bis ilvl 64 oder Greater 35+); nur markierte Mods werden Fractured (One-Shot!).',
          );
        } else {
          phaseASteps.push(
            'Optional Varric Forgemark Rescue: Item ablegen, ALLE ungewollten Mods mit Greater (35+) / Perfect (50+) Forgemarks markieren (Base-Forgemarks max. ilvl 64; Focus nutzt Armour-Hide/Eldra). Nur markierte Mods werden Fractured (One-Shot!).',
          );
        }
        if (item.explicits.length <= 3) {
          phaseASteps.push(
            '2–3-Mod-Rare-Tipp: Anders als Fracturing Orbs (min. 4 Mods) funktionieren Forgemarks schon ab 2–3 Mods — danach lassen sich unmarkierte Mods per Chaos-Spam um den gefractureten Anchor-Mod weiterrollen.',
          );
        }
      }

      if (
        isAttackWeapon &&
        (effectiveTierStageId === 'early_campaign' || effectiveTierStageId === 'late_campaign') &&
        /(fire|cold|lightning) damage/i.test(allExplicitLower) &&
        !/physical damage/i.test(allExplicitLower)
      ) {
        phaseASteps.push(
          "Quality-Hinweis: Blacksmith's Whetstone erhöht nur lokalen Physical Damage (auf reinen Elemental-Waffen wirkungslos).",
        );
      }

      killSwitch = 'Falls Phase A den Block nicht löst oder keine 3. Synergie trifft -> Sell As-Is / Salvage.';
    }
  } else if (verdict === 'sell_as_is' || verdict === 'self_use_stash') {
    if (isFinishedFullRare) {
      phaseASteps.push(
        ctx.playMode === 'ssf'
          ? `Fertiges 6/6 Rare (${highValueHits.length} starke Mods): Direkt nutzen oder stashen (Self-Use) — kein unnötiges Annul/Forgemark-Risiko.`
          : `Fertiges 6/6 Rare (${highValueHits.length} starke Mods): Direkt listen (Sell As-Is) statt durch Annul/Forgemark Risiko einzugehen. Quality & Sockets vor Verkauf prüfen.`,
      );
      if (!item.corrupted) {
        phaseASteps.push(
          'Pre-Corrupt-Checkliste (falls Vaal Orb geplant): Quality → Sockets → Verisium/Alloy → Divine (EV der Roll-Spannen beachten) → erst ganz am Ende Corrupt (Runes gehen auch danach).',
        );
      }
      killSwitch = 'Kein weiterer Craft nötig — Item ist 6/6 fertig.';
    }
  } else if (verdict === 'salvage_bench') {
    phaseASteps.push('An der Salvage Bench zerlegen, um Quality/Artificer Shards zu sichern.');
  } else if (verdict === 'vendor_disenchant') {
    phaseASteps.push(
      item.rarity === 'Rare'
        ? 'Disenchant für Regal Shards (oder Gold beim Vendor, falls Regal Shards egal sind).'
        : 'Direkt beim Vendor verkaufen.',
    );
    if (
      item.rarity === 'Magic' &&
      !item.corrupted &&
      (topBaseCategory !== null || wishlistMatch.baseMatched)
    ) {
      phaseASteps.push(
        'Optional (gute Base): Orb of Alchemy wirkt in PoE2 auch auf Magic-Items — löscht beide schlechten Mods und rollt ein frisches 4-Mod-Rare.',
      );
    }
  }

  if (audit.hasUnrevealedDesecrated && !item.corrupted) {
    if (unrevealedDeadInStrictTrade) {
      phaseASteps.push(
        `Hinweis (Well of Souls): Enthält unrevealed Desecrated ${unrevealedSide} — kostenlos aufdeckbar, aber die restlichen Mods lohnen im T15+-Trade nicht.`,
      );
    } else {
      phaseASteps.unshift(
        `Unrevealed Desecrated ${unrevealedSide} (0 Currency): Zuerst kostenlos am Well of Souls aufdecken und Item danach neu scannen.`,
      );
      if (promotedForUnveil) {
        killSwitch = 'Nach kostenlosem Unveil am Well of Souls neu scannen — bei Fehl-Roll direkt Disenchant/Salvage.';
      }
    }
  }

  if (missingHeadlineBlock && !promotedForUnveil) {
    killSwitch = missingHeadlineBlock.killSwitch;
  }

  return {
    phaseATitle:
      verdict === 'craft_candidate'
        ? `Phase A Empfehlung (${stage.shortLabel})`
        : 'Aktion',
    phaseASteps,
    killSwitch,
    recommendedOrbs,
  };
}

export function evaluateItem(item: ParsedItem, ctx: EvaluationContext): ItemEvaluation {
  const stage = resolveEffectiveStage(ctx.stage, ctx.customFilter);
  const effectiveTierStageId: BaseProgressionStageId =
    ctx.stage === 'custom_filter'
      ? (ctx.customFilter?.modTierStrictness ?? 'lategame_mapping')
      : ctx.stage;
  const useCustomFilterRules = ctx.stage === 'custom_filter' && Boolean(ctx.customFilter);

  const audit = buildModSlotAudit(item);
  const wishlistMatch = evaluateWishlistMatch(item, ctx.wishlist);
  const filterMatch = ctx.customFilter ? matchLootFilter(item, ctx.customFilter) : null;

  let topBaseCategory = findTopBaseCategory(item.baseType);
  if (
    !topBaseCategory &&
    useCustomFilterRules &&
    filterMatch &&
    (filterMatch.category === 'favourite_base' ||
      filterMatch.category === 'crafting_base' ||
      filterMatch.category === 'exceptional_base' ||
      filterMatch.category === 'custom_rule')
  ) {
    topBaseCategory = filterMatch.badge;
  }

  const {
    synergyScore,
    highValueHits,
    coreCombatHits,
    topTierCount,
    t1HitCount,
    valuableImplicitText,
    movementSpeedValue,
  } = analyzeModSynergy(item, effectiveTierStageId);

  const ilvl = item.itemLevel ?? 0;
  const ilvlStatus: ItemEvaluation['ilvlStatus'] =
    item.itemLevel === null
      ? 'unknown'
      : ilvl >= stage.minIlvlForCraft
        ? 'meets_stage'
        : 'below_stage';

  const detailedReasons: string[] = [];
  let verdict: TriageVerdict;
  let perspective: ItemEvaluation['perspective'] =
    ctx.playMode === 'ssf' ? 'SSF Self-Use' : 'Market';

  if (filterMatch && useCustomFilterRules && filterMatch.category !== 'not_highlighted') {
    detailedReasons.push(filterMatch.detail);
  }

  // 1. Chance-Base Watchlist (or .filter Chance Base) ALWAYS wins for Normal items
  const filterChanceHit =
    useCustomFilterRules && filterMatch?.category === 'chance_base' ? item.baseType : null;
  if (wishlistMatch.chanceBaseHit || filterChanceHit) {
    const targetLabel = wishlistMatch.chanceBaseHit?.targetUnique ?? 'Filter Chance Base';
    return evaluateChanceBaseItem(
      item,
      targetLabel,
      detailedReasons,
      audit,
      wishlistMatch,
      filterMatch,
      topBaseCategory,
      ilvlStatus,
    );
  }

  // 1b. Currency / Crafting Materials -> NEVER vendor!
  if (isCurrencyMaterial(item)) {
    return evaluateCurrencyMaterialItem(item, ctx, perspective, audit, wishlistMatch);
  }

  // 1c. Precursor / Atlas Tablets & Waystones -> dedicated Map-Material / Chase-Craft triage (NEVER vendor!)
  if (isTabletItem(item) || isWaystoneItem(item)) {
    return evaluateTabletOrWaystone(item, ctx, audit, wishlistMatch, filterMatch);
  }

  // 2. Uniques -> Sell / Self-Use (or Hidden Unique via .filter)
  if (item.rarity === 'Unique') {
    return evaluateUniqueItem(
      item,
      ctx,
      effectiveTierStageId,
      useCustomFilterRules,
      perspective,
      detailedReasons,
      audit,
      wishlistMatch,
      filterMatch,
      topBaseCategory,
      ilvlStatus,
    );
  }

  const isJewel = audit.isJewel;
  const isWantedByWishlist =
    wishlistMatch.matchedSlots.length > 0 &&
    (wishlistMatch.baseMatched || wishlistMatch.totalTargetCount > 0);

  if (wishlistMatch.lockedSlotBlocked && wishlistMatch.lockedUniqueName) {
    detailedReasons.push(
      `Slot "${wishlistMatch.lockedSlotBlocked}" ist auf Unique "${wishlistMatch.lockedUniqueName}" gelockt — rein nach Market-Profit bewerten.`,
    );
  }

  if (isWantedByWishlist) {
    perspective = ctx.playMode === 'ssf' ? 'SSF Self-Use' : 'Market + Wishlist';
    if (wishlistMatch.mustHaveHits.length > 0) {
      detailedReasons.push(`Wishlist Must-Haves: ${wishlistMatch.mustHaveHits.join(', ')}`);
    }
    if (wishlistMatch.baseMatched) {
      detailedReasons.push(`Ziel-Base aus Wishlist erkannt (${item.baseType}).`);
    }
  }

  if (topBaseCategory) {
    detailedReasons.push(`Starke Meta-Base (${topBaseCategory}).`);
  }

  if (valuableImplicitText && highValueHits.length >= 2) {
    detailedReasons.push(
      `Starker Jewellery-Implicit (${valuableImplicitText}) unterstützt die Mod-Synergie.`,
    );
  }

  // Critical ilvl checks
  const lowerClass = item.itemClass.toLowerCase();
  const isAmulet = lowerClass.includes('amulet');
  const isBoots = lowerClass.includes('boot');
  const isQuarterstaff = lowerClass.includes('quartersta');
  const isCasterWeapon =
    !isQuarterstaff &&
    (lowerClass.includes('wand') || lowerClass.includes('stave') || lowerClass.includes('staff'));
  const isFocus = lowerClass.includes('foci') || lowerClass.includes('focus');
  const isSceptre = lowerClass.includes('sceptre');
  const isAttackWeapon =
    isQuarterstaff ||
    lowerClass.includes('bow') ||
    lowerClass.includes('crossbow') ||
    lowerClass.includes('mace') ||
    lowerClass.includes('sword') ||
    lowerClass.includes('dagger') ||
    lowerClass.includes('spear') ||
    lowerClass.includes('axe') ||
    lowerClass.includes('claw') ||
    lowerClass.includes('flail') ||
    lowerClass.includes('talisman');

  if (isAmulet && ilvl >= 75) {
    detailedReasons.push(`ilvl ${ilvl} >= 75: kann T1 +3 Spell Skills (Suffix) rollen.`);
  }
  if (isBoots && movementSpeedValue >= stage.bootsMsTarget) {
    detailedReasons.push(
      `Boots mit ${movementSpeedValue}% Movement Speed erfüllen Stage-Ziel (${stage.bootsMsTarget}%).`,
    );
  }

  // 3. Evaluate Craft Candidate / Sell As-Is / Self-Use vs Salvage / Vendor
  const isStrictEndgame =
    effectiveTierStageId === 'lategame_mapping' || effectiveTierStageId === 'endgame_pinnacle';
  const isMappingOrHigher =
    effectiveTierStageId !== 'early_campaign' && effectiveTierStageId !== 'late_campaign';

  const missingHeadlineBlock = detectMissingHeadlineBlock({
    item,
    ctx,
    stage,
    effectiveTierStageId,
    audit,
    isMappingOrHigher,
    isStrictEndgame,
    isBoots,
    isCasterWeapon,
    isFocus,
    isSceptre,
    isAttackWeapon,
    movementSpeedValue,
  });

  if (missingHeadlineBlock) {
    if (!audit.ruleWarnings.some((w) => w.includes('1.0 Slot-Conflict') && w.includes('+Spell'))) {
      audit.ruleWarnings.push(missingHeadlineBlock.warning);
    }
    detailedReasons.unshift(missingHeadlineBlock.reason);
  }

  const hasHighMarketPotential =
    !item.corrupted &&
    ((isJewel && synergyScore >= (effectiveTierStageId === 'endgame_pinnacle' ? 5 : 4)) ||
      (!isJewel &&
        synergyScore >= stage.minSynergyHitsForCraft * 2 &&
        (!isStrictEndgame || coreCombatHits >= 2) &&
        (ilvlStatus === 'meets_stage' || ilvl === 0) &&
        (!stage.minTopBaseTierRequired ||
          topBaseCategory !== null ||
          topTierCount >= 2 ||
          wishlistMatch.baseMatched)));

  const openAffixes = audit.openPrefixes + audit.openSuffixes;
  const hasT1OpenAffixCraftBase =
    !item.corrupted &&
    !isJewel &&
    item.rarity === 'Rare' &&
    t1HitCount >= 2 &&
    coreCombatHits >= 1 &&
    synergyScore >= 5 &&
    openAffixes >= 2 &&
    (ilvlStatus === 'meets_stage' || ilvl === 0) &&
    (!stage.minTopBaseTierRequired ||
      topBaseCategory !== null ||
      wishlistMatch.baseMatched);

  const hasCleanTradeFlip =
    !missingHeadlineBlock?.alsoBlockTradeFlip &&
    item.rarity === 'Rare' &&
    synergyScore >= (effectiveTierStageId === 'endgame_pinnacle' ? 6 : 4) &&
    (!isStrictEndgame || coreCombatHits >= 2) &&
    (highValueHits.length >= 3 || (isBoots && movementSpeedValue >= 30 && highValueHits.length >= 2));

  const magicBrickedByLowTiers =
    item.rarity === 'Magic' &&
    isMappingOrHigher &&
    item.explicits.length > 0 &&
    synergyScore < 2 &&
    coreCombatHits === 0;

  if (magicBrickedByLowTiers) {
    if (topBaseCategory !== null || wishlistMatch.baseMatched) {
      detailedReasons.push(
        'Magic-Rolls zu schwach für Regal/Essence. Hinweis: Orb of Alchemy funktioniert in PoE2 auch auf Magic-Items (löscht beide Mods und rollt ein frisches 4-Mod-Rare).',
      );
    } else {
      detailedReasons.push(
        'PoE2 No-Scour-Regel: Magic Item hat nur Low-Tier-/Off-Stats und keinen brauchbaren High-Tier-Roll.',
      );
    }
  }

  const isUsefulWishlistCraft =
    isWantedByWishlist &&
    !item.corrupted &&
    !magicBrickedByLowTiers &&
    (ctx.playMode === 'ssf'
      ? wishlistMatch.baseMatched || wishlistMatch.totalTargetCount >= 1
      : (wishlistMatch.baseMatched && (ilvl >= stage.minIlvlForCraft || isJewel)) ||
        (wishlistMatch.mustHaveHits.length >= 2 && (!isStrictEndgame || coreCombatHits >= 1)));

  const filterCraftingOrExceptionalHit =
    useCustomFilterRules &&
    !item.corrupted &&
    item.rarity === 'Normal' &&
    (filterMatch?.category === 'crafting_base' || filterMatch?.category === 'exceptional_base');

  const filterCustomRuleHit =
    useCustomFilterRules && !item.corrupted && filterMatch?.category === 'custom_rule';

  const isNormalOrMagicCandidate =
    !item.corrupted &&
    !magicBrickedByLowTiers &&
    ((item.rarity === 'Normal' &&
      (filterCraftingOrExceptionalHit ||
        filterCustomRuleHit ||
        (topBaseCategory !== null && ilvl >= Math.max(isStrictEndgame ? 81 : 65, stage.minIlvlForCraft)) ||
        (isWantedByWishlist && (ilvl >= stage.minIlvlForCraft || effectiveTierStageId === 'early_campaign')))) ||
      (item.rarity === 'Magic' &&
        ((isWantedByWishlist && (ilvl >= stage.minIlvlForCraft || effectiveTierStageId === 'early_campaign')) ||
          (synergyScore >= 3 && ilvl >= stage.minIlvlForCraft))));

  const isFinishedFullRare =
    !isJewel &&
    !audit.hasUnrevealedDesecrated &&
    item.rarity === 'Rare' &&
    audit.unknownAffixCount === 0 &&
    audit.openPrefixes === 0 &&
    audit.openSuffixes === 0 &&
    highValueHits.length >= 5;

  if (
    !missingHeadlineBlock &&
    !isFinishedFullRare &&
    (isUsefulWishlistCraft ||
      filterCraftingOrExceptionalHit ||
      (hasHighMarketPotential &&
        (audit.openPrefixes > 0 ||
          audit.openSuffixes > 0 ||
          audit.forgemarkEligible ||
          item.rarity === 'Magic')) ||
      hasT1OpenAffixCraftBase ||
      isNormalOrMagicCandidate)
  ) {
    verdict = 'craft_candidate';
    if (hasT1OpenAffixCraftBase && !hasHighMarketPotential) {
      detailedReasons.push(
        `Starke Doppel-T1 Basis (${t1HitCount}× T1 Mods) mit ${openAffixes} freien Affix-Slots (Desecration / Exalt-Potenzial).`,
      );
    }
  } else if (hasCleanTradeFlip || isFinishedFullRare || filterCustomRuleHit || (ctx.playMode === 'ssf' && wishlistMatch.totalTargetCount >= 2)) {
    verdict = ctx.playMode === 'ssf' ? 'self_use_stash' : 'sell_as_is';
    if (isFinishedFullRare) {
      detailedReasons.unshift(
        `Fertiges 6/6 Rare (${highValueHits.length} starke Mods, 0P/0S frei) — direkt ${ctx.playMode === 'ssf' ? 'nutzen (Self-Use)' : 'verkaufen (Sell As-Is)'} statt weiter zu riskieren.`,
      );
    }
  } else if (item.quality > 0 || item.sockets > 0) {
    verdict = 'salvage_bench';
    detailedReasons.push(
      `Abgelehnt für Craft/Trade, aber Quality (${item.quality}%) / Sockets (${item.sockets}) vorhanden -> zuerst an die Salvage Bench!`,
    );
  } else {
    verdict = 'vendor_disenchant';
    if (ilvlStatus === 'below_stage') {
      detailedReasons.push(
        `ilvl ${ilvl} liegt unter dem aktuellen Stage-Minimum (${stage.minIlvlForCraft}) für "${stage.label}".`,
      );
    }
    if (highValueHits.length <= 1) {
      detailedReasons.push('Zu wenig synergetische Endgame-Mods — kein Sunk-Cost-Investment wert.');
    } else if (isStrictEndgame && coreCombatHits < 2) {
      detailedReasons.push(
        `Nur ${highValueHits.length} erkannte Mod(s) (${coreCombatHits} Core-Mod) — unter ${stage.shortLabel}-Schwelle.`,
      );
    }
  }

  // Differentiated Well-of-Souls rule for unrevealed Desecrated mods (free unveil, 0 currency)
  const unrevealedMod = item.explicits.find((m) => m.unrevealed);
  const unrevealedSide =
    unrevealedMod?.kind === 'prefix'
      ? 'Prefix'
      : unrevealedMod?.kind === 'suffix'
        ? 'Suffix'
        : 'Mod';
  let unrevealedDeadInStrictTrade = false;
  let promotedForUnveil = false;

  if (audit.hasUnrevealedDesecrated && !item.corrupted) {
    const isRejected = verdict === 'vendor_disenchant' || verdict === 'salvage_bench';
    if (isRejected) {
      unrevealedDeadInStrictTrade =
        ctx.playMode === 'trade' &&
        isStrictEndgame &&
        (missingHeadlineBlock !== null || highValueHits.length === 0);

      if (unrevealedDeadInStrictTrade) {
        detailedReasons.push(
          `Enthält unrevealed Desecrated ${unrevealedSide} — kostenlos am Well of Souls aufdeckbar, aber Rest-Mods lohnen im T15+-Trade nicht.`,
        );
      } else {
        verdict = 'craft_candidate';
        promotedForUnveil = true;
        detailedReasons.unshift(
          `Unrevealed Desecrated ${unrevealedSide} vorhanden — zuerst kostenlos am Well of Souls aufdecken und danach neu scannen.`,
        );
      }
    }
  }

  const craftingGuidance = buildEquipmentCraftingGuidance({
    item,
    ctx,
    stage,
    effectiveTierStageId,
    verdict,
    audit,
    wishlistMatch,
    topBaseCategory,
    ilvl,
    lowerClass,
    isJewel,
    isFocus,
    isCasterWeapon,
    isAttackWeapon,
    isMappingOrHigher,
    isStrictEndgame,
    isFinishedFullRare,
    openAffixes,
    synergyScore,
    topTierCount,
    highValueHits,
    unrevealedSide,
    unrevealedDeadInStrictTrade,
    promotedForUnveil,
    missingHeadlineBlock,
  });

  const priorityCraftReason = detailedReasons.find(
    (r) =>
      r.startsWith('Unrevealed Desecrated ') ||
      r.startsWith('Wishlist Must-Haves:') ||
      r.startsWith('Ziel-Base aus Wishlist') ||
      r.startsWith('Starke Doppel-T1 Basis') ||
      r.startsWith('Custom Rule aus .filter:') ||
      r.startsWith('Normale ') ||
      r.startsWith('Exceptional Base laut .filter'),
  );
  const oneLineReason = missingHeadlineBlock && !promotedForUnveil
    ? missingHeadlineBlock.reason
    : verdict === 'craft_candidate'
      ? (priorityCraftReason ??
        `${highValueHits.length} starke Mod(s) auf passender Base (ilvl ${item.itemLevel ?? '?'}, ${audit.openPrefixes}P/${audit.openSuffixes}S frei).`)
      : (detailedReasons[0] ??
        (verdict === 'sell_as_is'
          ? `Solides ${highValueHits.length}-Mod Rare — direkt listen statt Currency zu riskieren.`
          : 'Unter aktuellem Stage-Threshold.'));

  if (filterMatch && useCustomFilterRules && filterMatch.category === 'not_highlighted') {
    detailedReasons.push(filterMatch.detail);
  }

  return {
    item,
    verdict,
    perspective,
    confidenceNote: item.hasAdvancedCopy
      ? 'Advanced Copy (Tiers & P/S verifiziert)'
      : 'Standard Ctrl+C (Tiers/P-S unvollständig)',
    oneLineReason,
    detailedReasons,
    audit,
    wishlistMatch,
    filterMatch,
    topBaseCategory,
    ilvlStatus,
    craftingGuidance,
    tradeFilter: ctx.playMode === 'trade' ? buildTradeFilterSuggestion(item, effectiveTierStageId) : null,
  };
}
