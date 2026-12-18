import { z } from 'zod';
import type {
  BaseProgressionStageId,
  FilterCraftingBaseRule,
  FilterCustomRule,
  ImportedLootFilterProfile,
} from '../types/poe2';
import { safeJsonParse, sanitizeGameString } from '../utils/security';

const MAX_FILTER_BYTES = 2 * 1024 * 1024;
const MAX_FILTER_LINES = 25_000;

interface RawFilterRule {
  action: 'Show' | 'Hide';
  comment: string;
  classes: string[];
  baseTypes: string[];
  rarities: string[];
  minIlvl: number | null;
  minQuality: number | null;
  minSockets: number | null;
  hasAlertOrIcon: boolean;
  alertSoundId: number | null;
}

/**
 * Extracts quoted string tokens linearly without regex backtracking (ReDoS-safe).
 */
function extractQuotedTokens(input: string): string[] {
  const tokens: string[] = [];
  let inQuote = false;
  let current = '';

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    if (ch === '"') {
      if (inQuote) {
        const clean = sanitizeGameString(current, 80);
        if (clean) tokens.push(clean);
        current = '';
        inQuote = false;
      } else {
        inQuote = true;
      }
    } else if (inQuote) {
      current += ch;
    }
  }
  return tokens;
}

function parseValuesAfterDirective(rest: string): string[] {
  const quoted = extractQuotedTokens(rest);
  if (quoted.length > 0) return quoted;

  const stripped = rest
    .replace(/^(==|=|>=|<=|>|<)\s*/, '')
    .trim();
  if (!stripped) return [];
  return stripped
    .split(/\s+/)
    .map((s) => sanitizeGameString(s, 60))
    .filter(Boolean);
}

function parseNumericComparison(rest: string): { op: string; value: number } | null {
  const parts = rest.trim().split(/\s+/);
  if (parts.length === 1) {
    const num = Number.parseInt(parts[0]!, 10);
    return Number.isFinite(num) ? { op: '=', value: num } : null;
  }
  const op = parts[0]!;
  const num = Number.parseInt(parts[1]!, 10);
  if (!Number.isFinite(num)) return null;
  return { op, value: num };
}

function extractShowLevelingConfig(lines: string[]): boolean | null {
  let inConfig = false;
  const jsonLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.includes('[[Config Start]]')) {
      inConfig = true;
      continue;
    }
    if (trimmed.includes('[[Config End]]')) {
      inConfig = false;
      break;
    }
    if (inConfig && trimmed.startsWith('#')) {
      jsonLines.push(trimmed.slice(1));
    }
  }

  if (jsonLines.length === 0) return null;
  try {
    const parsed = safeJsonParse(jsonLines.join('\n'), 512 * 1024) as {
      showLevelingGear?: unknown;
    };
    return typeof parsed?.showLevelingGear === 'boolean' ? parsed.showLevelingGear : null;
  } catch {
    return null;
  }
}

export function parseLootFilter(rawText: string, fileName = 'custom.filter'): ImportedLootFilterProfile {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    throw new Error('Die .filter-Datei ist leer.');
  }
  if (new TextEncoder().encode(rawText).byteLength > MAX_FILTER_BYTES) {
    throw new Error('Die .filter-Datei überschreitet das Limit von 2 MB.');
  }

  const lines = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  if (lines.length > MAX_FILTER_LINES) {
    throw new Error(`Die .filter-Datei hat zu viele Zeilen (max. ${MAX_FILTER_LINES}).`);
  }

  const safeFileName = sanitizeGameString(fileName, 80) || 'custom.filter';
  const generator: ImportedLootFilterProfile['generator'] = lines
    .slice(0, 20)
    .some((l) => l.toLowerCase().includes('poe2filter.com'))
    ? 'poe2filter.com'
    : 'generic';

  const showLevelingGear = extractShowLevelingConfig(lines);

  const rules: RawFilterRule[] = [];
  let current: RawFilterRule | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    // Strip trailing inline comment for directive lines, preserve comment on Show/Hide header
    if (
      trimmed === 'Show' ||
      trimmed.startsWith('Show ') ||
      trimmed.startsWith('Show\t') ||
      trimmed.startsWith('Show#')
    ) {
      if (current) rules.push(current);
      const hashIdx = trimmed.indexOf('#');
      const comment = hashIdx >= 0 ? sanitizeGameString(trimmed.slice(hashIdx + 1), 120) : '';
      current = {
        action: 'Show',
        comment,
        classes: [],
        baseTypes: [],
        rarities: [],
        minIlvl: null,
        minQuality: null,
        minSockets: null,
        hasAlertOrIcon: false,
        alertSoundId: null,
      };
      continue;
    }

    if (
      trimmed === 'Hide' ||
      trimmed.startsWith('Hide ') ||
      trimmed.startsWith('Hide\t') ||
      trimmed.startsWith('Hide#')
    ) {
      if (current) rules.push(current);
      const hashIdx = trimmed.indexOf('#');
      const comment = hashIdx >= 0 ? sanitizeGameString(trimmed.slice(hashIdx + 1), 120) : '';
      current = {
        action: 'Hide',
        comment,
        classes: [],
        baseTypes: [],
        rarities: [],
        minIlvl: null,
        minQuality: null,
        minSockets: null,
        hasAlertOrIcon: false,
        alertSoundId: null,
      };
      continue;
    }

    if (!current) continue;

    // Strip inline comment outside quotes
    const hashIdx = trimmed.indexOf('#');
    const directiveLine =
      hashIdx >= 0 && !trimmed.slice(0, hashIdx).includes('"')
        ? trimmed.slice(0, hashIdx).trim()
        : trimmed;

    const firstSpace = directiveLine.search(/\s/);
    const keyword = firstSpace === -1 ? directiveLine : directiveLine.slice(0, firstSpace);
    const rest = firstSpace === -1 ? '' : directiveLine.slice(firstSpace + 1).trim();

    switch (keyword) {
      case 'Class':
        current.classes.push(...parseValuesAfterDirective(rest));
        break;
      case 'BaseType':
        current.baseTypes.push(...parseValuesAfterDirective(rest));
        break;
      case 'Rarity':
        current.rarities.push(...parseValuesAfterDirective(rest).map((r) => r.toLowerCase()));
        break;
      case 'ItemLevel': {
        const cmp = parseNumericComparison(rest);
        if (cmp && (cmp.op === '>=' || cmp.op === '=' || cmp.op === '==' || cmp.op === '>')) {
          const effectiveMin = cmp.op === '>' ? cmp.value + 1 : cmp.value;
          current.minIlvl =
            current.minIlvl === null ? effectiveMin : Math.max(current.minIlvl, effectiveMin);
        }
        break;
      }
      case 'Quality': {
        const cmp = parseNumericComparison(rest);
        if (cmp && (cmp.op === '>=' || cmp.op === '=' || cmp.op === '==' || cmp.op === '>')) {
          const effectiveMin = cmp.op === '>' ? cmp.value + 1 : cmp.value;
          current.minQuality =
            current.minQuality === null ? effectiveMin : Math.max(current.minQuality, effectiveMin);
        }
        break;
      }
      case 'Sockets': {
        const cmp = parseNumericComparison(rest);
        if (cmp && (cmp.op === '>=' || cmp.op === '=' || cmp.op === '==' || cmp.op === '>')) {
          const effectiveMin = cmp.op === '>' ? cmp.value + 1 : cmp.value;
          current.minSockets =
            current.minSockets === null ? effectiveMin : Math.max(current.minSockets, effectiveMin);
        }
        break;
      }
      case 'PlayAlertSound':
      case 'PlayAlertSoundPositional': {
        current.hasAlertOrIcon = true;
        const soundId = Number.parseInt(rest.split(/\s+/)[0] ?? '', 10);
        if (Number.isFinite(soundId)) current.alertSoundId = soundId;
        break;
      }
      case 'MinimapIcon':
      case 'PlayEffect':
        current.hasAlertOrIcon = true;
        break;
      default:
        break;
    }
  }
  if (current) rules.push(current);

  if (rules.length === 0) {
    throw new Error('Keine gültigen Show/Hide-Regeln in der .filter-Datei gefunden.');
  }

  const chanceBasesSet = new Set<string>();
  const customRuleMap = new Map<string, string>();
  const favouriteBasesSet = new Set<string>();
  const craftingMap = new Map<string, FilterCraftingBaseRule>();
  const excellentUniquesSet = new Set<string>();
  const goodUniquesSet = new Set<string>();
  const hiddenUniquesSet = new Set<string>();

  let hidesGenericGear = false;
  let minExceptionalQuality: number | null = null;
  let minSocket1H: number | null = null;
  let minSocket2H: number | null = null;

  const is2HOrBodyClass = (classes: string[]) =>
    classes.some((c) =>
      ['Bows', 'Crossbows', 'Two Hand Swords', 'Staves', 'Quarterstaves', 'Two Hand Maces', 'Body Armours'].includes(c),
    );

  for (const rule of rules) {
    const lowerComment = rule.comment.toLowerCase();
    const isCharmOnly = rule.classes.length === 1 && rule.classes[0] === 'Charms';
    const hasNormal = rule.rarities.includes('normal');
    const hasMagicOrRare = rule.rarities.includes('magic') || rule.rarities.includes('rare');
    const hasUnique = rule.rarities.includes('unique');

    if (rule.action === 'Hide') {
      if (hasUnique && rule.baseTypes.length > 0) {
        for (const b of rule.baseTypes) hiddenUniquesSet.add(b);
      }
      if (
        (hasNormal || hasMagicOrRare) &&
        rule.baseTypes.length === 0 &&
        (lowerComment.includes('gear-hide') || rule.classes.length >= 3)
      ) {
        hidesGenericGear = true;
      }
      continue;
    }

    // Show rules
    if (lowerComment.includes('chance-base') || lowerComment.includes('chance base')) {
      for (const b of rule.baseTypes) chanceBasesSet.add(b);
    }

    if (lowerComment.includes('custom-rule') || lowerComment.includes('custom rule')) {
      for (const b of rule.baseTypes) {
        if (!customRuleMap.has(b)) {
          customRuleMap.set(b, rule.comment || 'Custom Filter Rule');
        }
      }
    }

    if (
      lowerComment.includes('favourite') ||
      lowerComment.includes('gear-my-') ||
      lowerComment.includes('jewellery-my-') ||
      (!hasUnique && hasMagicOrRare && rule.hasAlertOrIcon && rule.baseTypes.length > 0)
    ) {
      for (const b of rule.baseTypes) favouriteBasesSet.add(b);
    }

    if (
      hasNormal &&
      rule.baseTypes.length > 0 &&
      rule.minIlvl !== null &&
      rule.minIlvl >= 60 &&
      !isCharmOnly
    ) {
      const tier: 'excellent' | 'good' =
        lowerComment.includes('excellent') || rule.alertSoundId === 6 ? 'excellent' : 'good';
      for (const b of rule.baseTypes) {
        const existing = craftingMap.get(b);
        if (!existing) {
          craftingMap.set(b, { baseType: b, minIlvl: rule.minIlvl, tier });
        } else {
          craftingMap.set(b, {
            baseType: b,
            minIlvl: Math.min(existing.minIlvl, rule.minIlvl),
            tier: existing.tier === 'excellent' || tier === 'excellent' ? 'excellent' : 'good',
          });
        }
      }
    }

    if (!hasUnique && !isCharmOnly && rule.minQuality !== null && rule.minQuality >= 15) {
      minExceptionalQuality =
        minExceptionalQuality === null
          ? rule.minQuality
          : Math.min(minExceptionalQuality, rule.minQuality);
    }

    if (!hasUnique && !isCharmOnly && rule.minSockets !== null && rule.minSockets >= 2) {
      if (is2HOrBodyClass(rule.classes) && rule.minSockets >= 3) {
        minSocket2H =
          minSocket2H === null ? rule.minSockets : Math.min(minSocket2H, rule.minSockets);
      } else if (!is2HOrBodyClass(rule.classes)) {
        minSocket1H =
          minSocket1H === null ? rule.minSockets : Math.min(minSocket1H, rule.minSockets);
      }
    }

    if (hasUnique && rule.baseTypes.length > 0) {
      if (lowerComment.includes('uniques-excellent') || rule.alertSoundId === 6) {
        for (const b of rule.baseTypes) excellentUniquesSet.add(b);
      } else if (
        lowerComment.includes('uniques-good') ||
        lowerComment.includes('uniques-potential') ||
        lowerComment.includes('uniques-restricted') ||
        rule.hasAlertOrIcon
      ) {
        for (const b of rule.baseTypes) goodUniquesSet.add(b);
      }
    }
  }

  // Remove any bases from hiddenUniques that also appear in excellent/good Show rules
  for (const b of excellentUniquesSet) {
    goodUniquesSet.delete(b);
    hiddenUniquesSet.delete(b);
  }
  for (const b of goodUniquesSet) {
    hiddenUniquesSet.delete(b);
  }

  const craftingNormalBases = Array.from(craftingMap.values());
  const maxCraftingIlvl = craftingNormalBases.reduce(
    (max, r) => Math.max(max, r.minIlvl),
    0,
  );

  let inferredMinIlvl = 65;
  let modTierStrictness: BaseProgressionStageId = 'early_mapping';
  if (showLevelingGear === true) {
    inferredMinIlvl = 45;
    modTierStrictness = 'late_campaign';
  } else if (hidesGenericGear && maxCraftingIlvl >= 81) {
    inferredMinIlvl = 79;
    modTierStrictness = 'lategame_mapping';
  } else if (hidesGenericGear) {
    inferredMinIlvl = 73;
    modTierStrictness = 'progression_mapping';
  }

  const showRules = rules.filter((r) => r.action === 'Show').length;
  const hideRules = rules.length - showRules;
  const customRuleBases: FilterCustomRule[] = Array.from(customRuleMap.entries()).map(
    ([baseType, ruleLabel]) => ({ baseType, ruleLabel }),
  );

  return {
    fileName: safeFileName,
    importedAt: Date.now(),
    generator,
    modTierStrictness,
    inferredMinIlvl,
    hidesGenericGear,
    chanceBases: Array.from(chanceBasesSet),
    customRuleBases,
    favouriteBases: Array.from(favouriteBasesSet),
    craftingNormalBases,
    exceptionalQualityThreshold: minExceptionalQuality ?? 24,
    exceptionalSocketThreshold1H: minSocket1H ?? 2,
    exceptionalSocketThreshold2H: minSocket2H ?? 3,
    excellentUniqueBases: Array.from(excellentUniquesSet),
    goodUniqueBases: Array.from(goodUniquesSet),
    hiddenUniqueBases: Array.from(hiddenUniquesSet),
    stats: {
      totalRules: rules.length,
      showRules,
      hideRules,
      favouriteBaseCount: favouriteBasesSet.size,
      craftingBaseCount: craftingNormalBases.length,
      chanceBaseCount: chanceBasesSet.size,
      excellentUniqueCount: excellentUniquesSet.size,
      hiddenUniqueCount: hiddenUniquesSet.size,
    },
  };
}

const BaseStageSchema = z.enum([
  'early_campaign',
  'late_campaign',
  'early_mapping',
  'progression_mapping',
  'lategame_mapping',
  'endgame_pinnacle',
]);

const StoredLootFilterSchema = z.object({
  fileName: z.string().max(80),
  importedAt: z.number(),
  generator: z.enum(['poe2filter.com', 'generic']),
  modTierStrictness: BaseStageSchema,
  inferredMinIlvl: z.number().int().min(1).max(100),
  hidesGenericGear: z.boolean(),
  chanceBases: z.array(z.string().max(80)).max(500),
  customRuleBases: z
    .array(z.object({ baseType: z.string().max(80), ruleLabel: z.string().max(120) }))
    .max(200),
  favouriteBases: z.array(z.string().max(80)).max(1000),
  craftingNormalBases: z
    .array(
      z.object({
        baseType: z.string().max(80),
        minIlvl: z.number().int().min(1).max(100),
        tier: z.enum(['excellent', 'good']),
      }),
    )
    .max(1000),
  exceptionalQualityThreshold: z.number().int().min(1).max(100),
  exceptionalSocketThreshold1H: z.number().int().min(1).max(10),
  exceptionalSocketThreshold2H: z.number().int().min(1).max(10),
  excellentUniqueBases: z.array(z.string().max(80)).max(1000),
  goodUniqueBases: z.array(z.string().max(80)).max(1000),
  hiddenUniqueBases: z.array(z.string().max(80)).max(1000),
  stats: z.object({
    totalRules: z.number().int().min(0),
    showRules: z.number().int().min(0),
    hideRules: z.number().int().min(0),
    favouriteBaseCount: z.number().int().min(0),
    craftingBaseCount: z.number().int().min(0),
    chanceBaseCount: z.number().int().min(0),
    excellentUniqueCount: z.number().int().min(0),
    hiddenUniqueCount: z.number().int().min(0),
  }),
});

export function parseStoredLootFilterProfile(raw: string): ImportedLootFilterProfile | null {
  try {
    const parsed = safeJsonParse(raw, 1024 * 1024);
    return StoredLootFilterSchema.parse(parsed);
  } catch {
    return null;
  }
}
