import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Coins, RefreshCw, Search } from 'lucide-react';
import { PRICE_CATEGORIES, SUPPORTED_LEAGUES } from '../config/appConfig';
import { TOOLTIPS } from '../data/helpContent';
import type { CurrencyRate, PriceCatalog, PriceCategoryId } from '../types/poe2';
import { InfoTooltip } from './InfoTooltip';

interface CurrencyTickerProps {
  league: string;
  onLeagueChange: (league: string) => void;
  activeCategory: PriceCategoryId;
  onCategoryChange: (cat: PriceCategoryId) => void;
  pricesByCategory: PriceCatalog;
  loadedCategoryCount: number;
  priceSource: 'cloud' | 'companion' | null;
  loading: boolean;
  categoryLoading: boolean;
  error: string | null;
  includePricesInPrompt: boolean;
  onToggleIncludePrices: (val: boolean) => void;
  onRefresh: () => void;
}

function formatRateValue(rate: CurrencyRate): string {
  const isDiv = rate.name.toLowerCase() === 'divine orb';
  if (isDiv) {
    return `${rate.chaosEquivalent}c (1 div)`;
  }
  if (rate.divineEquivalent !== undefined && rate.divineEquivalent >= 0.5) {
    const divRounded =
      rate.divineEquivalent >= 10
        ? Math.round(rate.divineEquivalent * 10) / 10
        : Math.round(rate.divineEquivalent * 100) / 100;
    return `${divRounded} div (${rate.chaosEquivalent}c)`;
  }
  return `${rate.chaosEquivalent}c`;
}

export function CurrencyTicker({
  league,
  onLeagueChange,
  activeCategory,
  onCategoryChange,
  pricesByCategory,
  loadedCategoryCount,
  priceSource,
  loading,
  categoryLoading,
  error,
  includePricesInPrompt,
  onToggleIncludePrices,
  onRefresh,
}: CurrencyTickerProps) {
  const [expanded, setExpanded] = useState(false);
  const [filterText, setFilterText] = useState('');

  const activeSnapshot = pricesByCategory[activeCategory] ?? null;
  const activeRates = activeSnapshot?.rates ?? [];
  const activeMeta = PRICE_CATEGORIES.find((c) => c.id === activeCategory);

  const filteredRates = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return activeRates;
    return activeRates.filter((r) => r.name.toLowerCase().includes(q));
  }, [activeRates, filterText]);

  return (
    <div className="mx-auto max-w-[1600px] px-4 pt-3">
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <InfoTooltip {...TOOLTIPS.currencyTicker} align="left">
              <span className="inline-flex items-center gap-1.5 font-medium text-amber-300">
                <Coins className="h-3.5 w-3.5" />
                poe.ninja Kurse
              </span>
            </InfoTooltip>
            <InfoTooltip {...TOOLTIPS.leagueSelect} align="left">
              <select
                aria-label="PoE2 League für poe.ninja"
                value={league}
                onChange={(e) => onLeagueChange(e.target.value)}
                className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-200 focus:border-amber-500 focus:outline-none"
              >
                {SUPPORTED_LEAGUES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </InfoTooltip>
            <InfoTooltip {...TOOLTIPS.priceCategorySelect} align="left" width="lg">
              <select
                aria-label="Material-Kategorie für poe.ninja"
                value={activeCategory}
                onChange={(e) => {
                  setFilterText('');
                  onCategoryChange(e.target.value as PriceCategoryId);
                }}
                className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-200 focus:border-amber-500 focus:outline-none"
              >
                {PRICE_CATEGORIES.map((cat) => {
                  const count = pricesByCategory[cat.id]?.rates.length;
                  return (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                      {count !== undefined ? ` (${count})` : ''}
                    </option>
                  );
                })}
              </select>
            </InfoTooltip>
            <button
              type="button"
              disabled={loading}
              onClick={onRefresh}
              className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-xs text-zinc-200 hover:border-amber-500/60 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RefreshCw className={`h-3 w-3 ${loading || categoryLoading ? 'animate-spin' : ''}`} />
              Laden
            </button>

            {priceSource && loadedCategoryCount > 0 && (
              <InfoTooltip
                {...(priceSource === 'companion'
                  ? TOOLTIPS.priceSourceCompanion
                  : TOOLTIPS.priceSourceCloud)}
                align="left"
              >
                <span className="rounded border border-zinc-700/80 bg-zinc-950 px-1.5 py-0.5 text-[10px] text-zinc-400">
                  via {priceSource === 'companion' ? 'Companion' : 'PoC2 Cloud'}
                </span>
              </InfoTooltip>
            )}

            {loadedCategoryCount === 0 && !error && !loading && (
              <span className="text-[11px] text-zinc-500">
                (Live-Kurse über PoC2 Cloud oder lokalen Companion)
              </span>
            )}
            {categoryLoading && (
              <span className="text-[11px] text-amber-300/80">
                Lade {activeMeta?.shortLabel ?? activeCategory}…
              </span>
            )}
            {error && <span className="text-[11px] text-red-400">{error}</span>}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeRates.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {activeRates.slice(0, 8).map((rate) => (
                  <span
                    key={rate.name}
                    className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[11px] text-zinc-300"
                  >
                    {rate.name}:{' '}
                    <strong className="text-amber-300">{formatRateValue(rate)}</strong>
                  </span>
                ))}
                {activeRates.length > 8 && (
                  <button
                    type="button"
                    onClick={() => setExpanded((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-200 hover:border-amber-500/60"
                  >
                    {expanded ? (
                      <>
                        <ChevronUp className="h-3 w-3" />
                        Kompakt
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3 w-3" />
                        Alle ({activeRates.length})
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            <InfoTooltip {...TOOLTIPS.includePricesInPrompt} align="right">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-300">
                <input
                  type="checkbox"
                  checked={includePricesInPrompt}
                  onChange={(e) => onToggleIncludePrices(e.target.checked)}
                  className="rounded border-zinc-600 bg-zinc-950 text-amber-500 focus:ring-amber-500"
                />
                <span>
                  Kurse in KI-Prompt einbinden
                  {loadedCategoryCount > 0 && (
                    <span className="ml-1 rounded bg-zinc-800 px-1 py-0.5 text-[10px] text-amber-300/90">
                      ({loadedCategoryCount} Kat.)
                    </span>
                  )}
                </span>
              </label>
            </InfoTooltip>
          </div>
        </div>

        {expanded && activeRates.length > 8 && (
          <div className="mt-2.5 border-t border-zinc-800 pt-2.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-zinc-400">
                <strong className="text-zinc-200">{activeMeta?.label ?? activeCategory}</strong>
                {activeMeta?.description ? ` — ${activeMeta.description}` : ''}
              </span>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1.5 h-3 w-3 text-zinc-500" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Material filtern..."
                  className="w-48 rounded border border-zinc-700 bg-zinc-950 py-1 pl-6 pr-2 text-[11px] text-zinc-200 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="grid max-h-56 grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {filteredRates.map((rate) => (
                <div
                  key={rate.name}
                  className="flex items-center justify-between gap-2 rounded border border-zinc-800/90 bg-zinc-950/80 px-2 py-1 text-[11px]"
                >
                  <span className="truncate text-zinc-300" title={rate.name}>
                    {rate.name}
                  </span>
                  <strong className="shrink-0 text-amber-300">{formatRateValue(rate)}</strong>
                </div>
              ))}
              {filteredRates.length === 0 && (
                <div className="col-span-full py-2 text-center text-[11px] text-zinc-500">
                  Kein Material passend zu „{filterText}“ gefunden.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
