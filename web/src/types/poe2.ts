export type BaseProgressionStageId =
  | 'early_campaign'
  | 'late_campaign'
  | 'early_mapping'
  | 'progression_mapping'
  | 'lategame_mapping'
  | 'endgame_pinnacle';

export type ProgressionStageId = BaseProgressionStageId | 'custom_filter';

export type PlayMode = 'trade' | 'ssf';

export type InspectorMode = 'triage' | 'reverse_craft';

export type PromptStyle = 'detailed' | 'rapid_fire';

export type CurrencyPromptMode = 'auto' | 'custom';

export type EquipSlot =
  | 'weapon1'
  | 'offhand'
  | 'weapon2'
  | 'helmet'
  | 'body_armour'
  | 'gloves'
  | 'boots'
  | 'amulet'
  | 'ring1'
  | 'ring2'
  | 'belt'
  | 'jewel';

export type SlotStatus = 'wanted' | 'locked_unique' | 'satisfied';

export type ItemRarity = 'Normal' | 'Magic' | 'Rare' | 'Unique' | 'Currency' | 'Unknown';

export type ModKind = 'prefix' | 'suffix' | 'unique' | 'implicit' | 'enchant' | 'rune' | 'unknown';

export interface ParsedModifier {
  rawText: string;
  cleanText: string;
  kind: ModKind;
  tier: number | null;
  modName: string | null;
  tags: string[];
  crafted: boolean;
  desecrated: boolean;
  unrevealed?: boolean;
  fractured: boolean;
  inferredKind?: boolean;
  values: number[];
  ranges: Array<[number, number]>;
}

export interface ParsedItem {
  id: string;
  fingerprint: string;
  rawText: string;
  hasAdvancedCopy: boolean;
  itemClass: string;
  rarity: ItemRarity;
  name: string;
  baseType: string;
  itemLevel: number | null;
  stackSize?: number;
  currencyDescription?: string;
  mapMeta?: {
    waystoneTier?: number;
    usesRemaining?: number;
  };
  quality: number;
  sockets: number;
  grantedSkills: string[];
  defences: {
    armour?: number;
    evasion?: number;
    energyShield?: number;
  };
  requirementsText: string | null;
  listedPrice?: {
    raw: string;
    amount: number;
    currency: string;
  };
  fracturedItem?: boolean;
  corrupted: boolean;
  mirrored: boolean;
  unidentified: boolean;
  implicits: ParsedModifier[];
  enchants: ParsedModifier[];
  runes: ParsedModifier[];
  explicits: ParsedModifier[];
  parseWarnings: string[];
  source: 'paste' | 'companion' | 'sample';
  addedAt: number;
}

export interface WishlistSlotRule {
  slot: EquipSlot;
  status: SlotStatus;
  lockedUniqueName?: string;
  targetBases: string[];
  mustHaveMods: string[];
  niceToHaveMods: string[];
  minIlvl: number;
}

export interface ChanceBaseRule {
  id: string;
  baseType: string;
  targetUnique: string;
  enabled: boolean;
  minIlvl?: number;
}

export interface BuildWishlist {
  id: string;
  name: string;
  archetype: string;
  isPreset?: boolean;
  slots: Record<EquipSlot, WishlistSlotRule>;
  chanceBases: ChanceBaseRule[];
}

export type TriageVerdict =
  | 'chance_base'
  | 'currency_keep'
  | 'craft_candidate'
  | 'sell_as_is'
  | 'self_use_stash'
  | 'salvage_bench'
  | 'vendor_disenchant';

export interface ModSlotAudit {
  isJewel: boolean;
  maxPrefixes: number;
  maxSuffixes: number;
  prefixCount: number;
  suffixCount: number;
  unknownAffixCount: number;
  openPrefixes: number;
  openSuffixes: number;
  craftedCount: number;
  desecratedCount: number;
  fracturedCount: number;
  craftedSlotFree: boolean;
  desecratedSlotFree: boolean;
  hasUnrevealedDesecrated: boolean;
  hasInferredAffixes: boolean;
  forgemarkEligible: boolean;
  forgemarkBlockReason: string | null;
  ruleWarnings: string[];
}

export interface WishlistMatchResult {
  matchedSlots: EquipSlot[];
  lockedSlotBlocked: EquipSlot | null;
  lockedUniqueName: string | null;
  baseMatched: boolean;
  mustHaveHits: string[];
  niceToHaveHits: string[];
  totalTargetCount: number;
  chanceBaseHit: ChanceBaseRule | null;
}

export interface TradeFilterSuggestion {
  baseType: string | null;
  minIlvl: number | null;
  mods: Array<{
    text: string;
    suggestedMinValue: number | null;
    selectedByDefault: boolean;
  }>;
  fluffModsIgnored: string[];
}

export interface FilterCraftingBaseRule {
  baseType: string;
  minIlvl: number;
  tier: 'excellent' | 'good';
}

export interface FilterCustomRule {
  baseType: string;
  ruleLabel: string;
}

export interface ImportedLootFilterProfile {
  fileName: string;
  importedAt: number;
  generator: 'poe2filter.com' | 'generic';
  modTierStrictness: BaseProgressionStageId;
  inferredMinIlvl: number;
  hidesGenericGear: boolean;
  chanceBases: string[];
  customRuleBases: FilterCustomRule[];
  favouriteBases: string[];
  craftingNormalBases: FilterCraftingBaseRule[];
  exceptionalQualityThreshold: number;
  exceptionalSocketThreshold1H: number;
  exceptionalSocketThreshold2H: number;
  excellentUniqueBases: string[];
  goodUniqueBases: string[];
  hiddenUniqueBases: string[];
  stats: {
    totalRules: number;
    showRules: number;
    hideRules: number;
    favouriteBaseCount: number;
    craftingBaseCount: number;
    chanceBaseCount: number;
    excellentUniqueCount: number;
    hiddenUniqueCount: number;
  };
}

export interface FilterMatchInfo {
  matched: boolean;
  badge: string;
  category:
    | 'chance_base'
    | 'custom_rule'
    | 'favourite_base'
    | 'crafting_base'
    | 'exceptional_base'
    | 'excellent_unique'
    | 'good_unique'
    | 'hidden_unique'
    | 'not_highlighted';
  detail: string;
}

export interface ItemEvaluation {
  item: ParsedItem;
  verdict: TriageVerdict;
  perspective: 'Market' | 'Build Wishlist' | 'Market + Wishlist' | 'Chance Watchlist' | 'SSF Self-Use';
  confidenceNote: string;
  oneLineReason: string;
  detailedReasons: string[];
  audit: ModSlotAudit;
  wishlistMatch: WishlistMatchResult;
  filterMatch?: FilterMatchInfo | null;
  topBaseCategory: string | null;
  ilvlStatus: 'meets_stage' | 'below_stage' | 'unknown';
  craftingGuidance: {
    phaseATitle: string;
    phaseASteps: string[];
    killSwitch: string;
    recommendedOrbs: string[];
  };
  tradeFilter: TradeFilterSuggestion | null;
}

export interface ProgressionStage {
  id: ProgressionStageId;
  label: string;
  shortLabel: string;
  actOrTier: string;
  typicalIlvlRange: [number, number];
  minIlvlForCraft: number;
  minSynergyHitsForCraft: number;
  minTopBaseTierRequired: boolean;
  bootsMsTarget: number;
  strictnessSummary: string;
  craftingBudgetNote: string;
}

export type PriceCategoryId =
  | 'Currency'
  | 'Ritual'
  | 'Abyss'
  | 'Forgemarks'
  | 'Verisium'
  | 'Expedition'
  | 'Essences'
  | 'Breach'
  | 'Delirium'
  | 'Runes'
  | 'SoulCores'
  | 'Idols'
  | 'Fragments';

export type UniquePriceCategoryId =
  | 'UniqueWeapons'
  | 'UniqueArmours'
  | 'UniqueAccessories'
  | 'UniqueJewels'
  | 'UniqueFlasks';

export type AnyPriceCategoryId = PriceCategoryId | UniquePriceCategoryId;

export interface CurrencyRate {
  name: string;
  chaosEquivalent: number;
  divineEquivalent?: number;
}

export interface CurrencyPriceSnapshot {
  league: string;
  fetchedAt: number;
  rates: CurrencyRate[];
}

export type PriceCatalog = Partial<Record<PriceCategoryId, CurrencyPriceSnapshot>>;

export interface EvaluationContext {
  stage: ProgressionStageId;
  playMode: PlayMode;
  wishlist: BuildWishlist;
  customFilter?: ImportedLootFilterProfile | null;
  prices?: CurrencyPriceSnapshot | null;
  uniquePrices?: CurrencyPriceSnapshot | null;
}
