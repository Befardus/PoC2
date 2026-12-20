import type { ItemEvaluation } from '../types/poe2';

/**
 * Verified via https://www.pathofexile.com/api/trade2/data/filters:
 * - 'securable' = "Instant Buyout" (Offline Hideout Merchant / Ange)
 * - 'available' = "Instant Buyout and In Person"
 */
export type Trade2StatusOption = 'securable' | 'available';

export interface Trade2SearchLinkResult {
  url: string;
  matchedModCount: number;
  selectedModCount: number;
}

/**
 * Maps internal/poe.ninja league names to official PoE2 Trade2 league IDs
 * (verified via /api/trade2/data/leagues).
 */
export function mapLeagueToTrade2(league: string): string {
  const trimmed = league.trim();
  if (trimmed.toLowerCase() === 'hardcore conquerors of wraeclast') {
    return 'HC Conquerors of Wraeclast';
  }
  return trimmed || 'Conquerors of Wraeclast';
}

/**
 * Maps PoE2 item classes to official Trade2 type_filters.filters.category.option values
 * (verified via /api/trade2/data/filters).
 */
export function mapItemClassToTrade2Category(itemClass: string): string | null {
  const c = itemClass.trim().toLowerCase();
  if (!c) return null;

  if (c.includes('ring')) return 'accessory.ring';
  if (c.includes('amulet')) return 'accessory.amulet';
  if (c.includes('belt')) return 'accessory.belt';

  if (c.includes('quartersta')) return 'weapon.warstaff';
  if (c.includes('wand')) return 'weapon.wand';
  if (c.includes('sceptre')) return 'weapon.sceptre';
  if (c.includes('stave') || c.includes('staff')) return 'weapon.staff';
  if (c.includes('bow') && !c.includes('crossbow')) return 'weapon.bow';
  if (c.includes('crossbow')) return 'weapon.crossbow';
  if (c.includes('claw')) return 'weapon.claw';
  if (c.includes('dagger')) return 'weapon.dagger';
  if (c.includes('two hand sword')) return 'weapon.twosword';
  if (c.includes('one hand sword') || c.includes('sword')) return 'weapon.onesword';
  if (c.includes('two hand axe')) return 'weapon.twoaxe';
  if (c.includes('one hand axe') || c.includes('axe')) return 'weapon.oneaxe';
  if (c.includes('two hand mace')) return 'weapon.twomace';
  if (c.includes('one hand mace') || c.includes('mace')) return 'weapon.onemace';
  if (c.includes('spear')) return 'weapon.spear';
  if (c.includes('flail')) return 'weapon.flail';

  if (c.includes('foci') || c.includes('focus')) return 'armour.focus';
  if (c.includes('quiver')) return 'armour.quiver';
  if (c.includes('helmet')) return 'armour.helmet';
  if (c.includes('body')) return 'armour.chest';
  if (c.includes('glove')) return 'armour.gloves';
  if (c.includes('boot')) return 'armour.boots';
  if (c.includes('shield') || c.includes('targe') || c.includes('buckler')) return 'armour.shield';

  if (c.includes('jewel')) return 'jewel';
  if (c.includes('waystone')) return 'map.waystone';
  if (c.includes('tablet')) return 'map.tablet';
  return null;
}

/**
 * Verified explicit.stat_* IDs from /api/trade2/data/stats.
 */
const TRADE2_EXPLICIT_STAT_RULES: Array<{ regex: RegExp; id: string; isFlatRange?: boolean }> = [
  { regex: /to maximum life$/i, id: 'explicit.stat_3299347043' },
  { regex: /to maximum energy shield$/i, id: 'explicit.stat_3489782002' },
  { regex: /\d+% increased maximum energy shield$/i, id: 'explicit.stat_2482852589' },
  { regex: /\d+% increased energy shield$/i, id: 'explicit.stat_4015621042' },
  { regex: /to fire resistance$/i, id: 'explicit.stat_3372524247' },
  { regex: /to cold resistance$/i, id: 'explicit.stat_4220027924' },
  { regex: /to lightning resistance$/i, id: 'explicit.stat_1671376347' },
  { regex: /to chaos resistance$/i, id: 'explicit.stat_2923486259' },
  { regex: /to all elemental resistances$/i, id: 'explicit.stat_2901986750' },
  { regex: /to strength$/i, id: 'explicit.stat_4080418644' },
  { regex: /to dexterity$/i, id: 'explicit.stat_3261801346' },
  { regex: /to intelligence$/i, id: 'explicit.stat_328541901' },
  { regex: /to all attributes$/i, id: 'explicit.stat_1379411836' },
  { regex: /increased movement speed$/i, id: 'explicit.stat_2250533757' },
  { regex: /to spirit$/i, id: 'explicit.stat_3981240776' },
  { regex: /increased cast speed$/i, id: 'explicit.stat_2891184298' },
  { regex: /increased attack speed$/i, id: 'explicit.stat_681332047' },
  { regex: /increased cold damage$/i, id: 'explicit.stat_3291658075' },
  { regex: /increased fire damage$/i, id: 'explicit.stat_3962278098' },
  { regex: /increased lightning damage$/i, id: 'explicit.stat_2231156303' },
  { regex: /increased chaos damage$/i, id: 'explicit.stat_736967255' },
  { regex: /increased spell damage$/i, id: 'explicit.stat_2974417149' },
  { regex: /increased elemental damage$/i, id: 'explicit.stat_3141070085' },
  { regex: /increased physical damage$/i, id: 'explicit.stat_1509134228' },
  { regex: /adds \d+ to \d+ physical damage$/i, id: 'explicit.stat_1940865751', isFlatRange: true },
  { regex: /adds \d+ to \d+ fire damage$/i, id: 'explicit.stat_709508406', isFlatRange: true },
  { regex: /adds \d+ to \d+ cold damage$/i, id: 'explicit.stat_1037193709', isFlatRange: true },
  { regex: /adds \d+ to \d+ lightning damage$/i, id: 'explicit.stat_3336890334', isFlatRange: true },
  { regex: /adds \d+ to \d+ chaos damage$/i, id: 'explicit.stat_2223678961', isFlatRange: true },
  { regex: /gain \d+% of damage as extra fire damage$/i, id: 'explicit.stat_3015669065' },
  { regex: /gain \d+% of damage as extra cold damage$/i, id: 'explicit.stat_2505884597' },
  { regex: /gain \d+% of damage as extra lightning damage$/i, id: 'explicit.stat_3278136794' },
  { regex: /gain \d+% of damage as extra chaos damage$/i, id: 'explicit.stat_3398787959' },
  { regex: /gain \d+% of damage as extra physical damage$/i, id: 'explicit.stat_4019237939' },
  { regex: /to level of all spell skills$/i, id: 'explicit.stat_124131830' },
  { regex: /to level of all chaos spell skills$/i, id: 'explicit.stat_4226189338' },
  { regex: /to level of all fire spell skills$/i, id: 'explicit.stat_591105508' },
  { regex: /to level of all cold spell skills$/i, id: 'explicit.stat_2254480358' },
  { regex: /to level of all lightning spell skills$/i, id: 'explicit.stat_1545858329' },
  { regex: /to level of all minion skills$/i, id: 'explicit.stat_2162097452' },
  { regex: /to level of all melee skills$/i, id: 'explicit.stat_9187492' },
  { regex: /to level of all projectile skills$/i, id: 'explicit.stat_1202301673' },
  { regex: /increased critical hit chance$/i, id: 'explicit.stat_587431675' },
  { regex: /increased critical damage bonus$/i, id: 'explicit.stat_3556824919' },
  { regex: /increased damage over time$/i, id: 'explicit.stat_967627487' },
  { regex: /increased decay inflicted$/i, id: 'explicit.stat_3659499601' },
  { regex: /withered[^\n]{0,40}magnitude|magnitude of withered/i, id: 'explicit.stat_3973629633' },
  { regex: /increased rarity of items found$/i, id: 'explicit.stat_3917489142' },
  { regex: /faster start of energy shield recharge$/i, id: 'explicit.stat_1782086450' },
  { regex: /increased energy shield recharge rate$/i, id: 'explicit.stat_2339757871' },
  { regex: /rare monsters[^\n]{0,40}additional modifier$/i, id: 'explicit.stat_2550456553' },
  { regex: /increased quantity of items found in /i, id: 'explicit.stat_2390685262' },
];

export function resolveTrade2StatId(modText: string): string | null {
  const clean = modText.trim();
  for (const rule of TRADE2_EXPLICIT_STAT_RULES) {
    if (rule.regex.test(clean)) return rule.id;
  }
  return null;
}

function resolveSuggestedMinValue(modText: string, suggestedMinValue: number | null, isFlatRange: boolean): number | null {
  if (isFlatRange) {
    const m = modText.match(/adds\s+(\d+(?:\.\d+)?)\s+to\s+(\d+(?:\.\d+)?)/i);
    if (m) {
      const low = Number.parseFloat(m[1]!);
      const high = Number.parseFloat(m[2]!);
      if (Number.isFinite(low) && Number.isFinite(high)) {
        return Math.max(1, Math.floor(((low + high) / 2) * 0.8));
      }
    }
  }
  return suggestedMinValue;
}

export function buildTrade2SearchUrl(options: {
  evaluation: ItemEvaluation;
  league: string;
  selectedModIndices: number[];
  statusOption?: Trade2StatusOption;
}): Trade2SearchLinkResult {
  const { evaluation, league, selectedModIndices, statusOption = 'securable' } = options;
  const { item, tradeFilter } = evaluation;
  const tradeLeague = mapLeagueToTrade2(league);

  const statFilters: Array<{
    id: string;
    value?: { min: number };
    disabled: false;
  }> = [];

  if (tradeFilter) {
    for (const idx of selectedModIndices) {
      const mod = tradeFilter.mods[idx];
      if (!mod) continue;
      const clean = mod.text.trim();
      const matchedRule = TRADE2_EXPLICIT_STAT_RULES.find((r) => r.regex.test(clean));
      if (!matchedRule) continue;

      const minVal = resolveSuggestedMinValue(
        clean,
        mod.suggestedMinValue,
        Boolean(matchedRule.isFlatRange),
      );
      statFilters.push({
        id: matchedRule.id,
        ...(minVal !== null && Number.isFinite(minVal) ? { value: { min: minVal } } : {}),
        disabled: false,
      });
    }
  }

  const typeFilterEntries: Record<string, unknown> = {};
  const category = mapItemClassToTrade2Category(item.itemClass);
  if (category) {
    typeFilterEntries.category = { option: category };
  }
  if (tradeFilter?.minIlvl) {
    typeFilterEntries.ilvl = { min: tradeFilter.minIlvl };
  }

  const queryObj: Record<string, unknown> = {
    status: { option: statusOption },
    ...(item.rarity === 'Unique' && item.name
      ? { name: item.name, type: item.baseType }
      : tradeFilter?.baseType
        ? { type: tradeFilter.baseType }
        : {}),
    ...(Object.keys(typeFilterEntries).length > 0
      ? { filters: { type_filters: { filters: typeFilterEntries } } }
      : {}),
    stats: [{ type: 'and', filters: statFilters }],
  };

  const payload = JSON.stringify({ query: queryObj });
  const url = `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(tradeLeague)}?q=${encodeURIComponent(payload)}`;

  return {
    url,
    matchedModCount: statFilters.length,
    selectedModCount: selectedModIndices.length,
  };
}
