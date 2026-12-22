import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Coins, RefreshCw, Search, SlidersHorizontal, X } from 'lucide-react';
import { PRICE_CATEGORIES, SUPPORTED_LEAGUES } from '../config/appConfig';
import { TOOLTIPS } from '../data/helpContent';
import type { CurrencyPromptMode, CurrencyRate, PriceCatalog, PriceCategoryId } from '../types/poe2';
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
  currencyPromptMode: CurrencyPromptMode;
  onCurrencyPromptModeChange: (mode: CurrencyPromptMode) => void;
  pinnedCurrencyNames: string[];
  onTogglePinnedCurrency: (name: string) => void;
  onClearPinnedCurrencies: () => void;
  maxPinnedCurrencies: number;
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
  currencyPromptMode,
  onCurrencyPromptModeChange,
  pinnedCurrencyNames,
  onTogglePinnedCurrency,
  onClearPinnedCurrencies,
  maxPinnedCurrencies,
  onRefresh,
}: CurrencyTickerProps) {
  const [expanded, setExpanded] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');

  const activeSnapshot = pricesByCategory[activeCategory] ?? null;
  const activeRates = activeSnapshot?.rates ?? [];
  const activeMeta = PRICE_CATEGORIES.find((c) => c.id === activeCategory);

  const filteredRates = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return activeRates;
    return activeRates.filter((r) => r.name.toLowerCase().includes(q));
  }, [activeRates, filterText]);

  const pinnedSet = useMemo(
    () => new Set(pinnedCurrencyNames.map((n) => n.toLowerCase())),
    [pinnedCurrencyNames],
  );

  const pickerGroups = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return PRICE_CATEGORIES.map((cat) => {
      const rates = pricesByCategory[cat.id]?.rates ?? [];
      const filtered = q ? rates.filter((r) => r.name.toLowerCase().includes(q)) : rates;
      return { cat, rates: filtered };
    }).filter((g) => g.rates.length > 0);
  }, [pricesByCategory, pickerSearch]);

  const atLimit = pinnedCurrencyNames.length >= maxPinnedCurrencies;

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

            {includePricesInPrompt && loadedCategoryCount > 0 && (
              <InfoTooltip {...TOOLTIPS.customCurrencySelection} align="right">
                <button
                  type="button"
                  onClick={() => {
                    setPickerOpen((prev) => !prev);
                    setExpanded(false);
                  }}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                    currencyPromptMode === 'custom'
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                      : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:border-amber-500/60'
                  }`}
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  {currencyPromptMode === 'custom'
                    ? `Auswahl (${pinnedCurrencyNames.length}/${maxPinnedCurrencies})`
                    : 'Prompt-Kurse: Auto'}
                </button>
              </InfoTooltip>
            )}
          </div>
        </div>

        {pickerOpen && includePricesInPrompt && loadedCategoryCount > 0 && (
          <div className="mt-2.5 border-t border-zinc-800 pt-2.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center rounded-lg border border-zinc-700 bg-zinc-950 p-0.5">
                  <button
                    type="button"
                    onClick={() => onCurrencyPromptModeChange('auto')}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                      currencyPromptMode === 'auto'
                        ? 'bg-zinc-700 text-zinc-100'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Auto (Smart nach Item/Stage)
                  </button>
                  <button
                    type="button"
                    onClick={() => onCurrencyPromptModeChange('custom')}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                      currencyPromptMode === 'custom'
                        ? 'bg-amber-500 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Eigene Auswahl ({pinnedCurrencyNames.length}/{maxPinnedCurrencies})
                  </button>
                </div>

                {pinnedCurrencyNames.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearPinnedCurrencies}
                    className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-400 hover:border-red-500/50 hover:text-red-300"
                  >
                    <X className="h-3 w-3" />
                    Auswahl leeren
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2 top-1.5 h-3 w-3 text-zinc-500" />
                  <input
                    type="text"
                    maxLength={80}
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Alle geladenen Kurse durchsuchen..."
                    className="w-56 rounded border border-zinc-700 bg-zinc-950 py-1 pl-6 pr-2 text-[11px] text-zinc-200 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  aria-label="Prompt-Kursauswahl schließen"
                  className="rounded border border-zinc-700 bg-zinc-800 p-1 text-zinc-400 hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {currencyPromptMode === 'auto' ? (
              <p className="text-[11px] text-zinc-400">
                Im <strong className="text-zinc-200">Auto-Modus</strong> wählt PoC2 automatisch die passenden
                Crafting-Kurse für dein aktuelles Item (Slot, ilvl &amp; Stage). Klicke auf{' '}
                <strong className="text-amber-300">Eigene Auswahl</strong> (oder direkt auf beliebige Kurse unten),
                um bis zu {maxPinnedCurrencies} eigene Currencies für den KI-Prompt festzupinnen.
              </p>
            ) : pinnedCurrencyNames.length === 0 ? (
              <p className="mb-2 text-[11px] text-amber-300/90">
                Noch keine Currencies ausgewählt — solange 0 gewählt sind, greift automatisch der Auto-Modus als Fallback.
              </p>
            ) : null}

            <div className="mt-2 max-h-64 space-y-2.5 overflow-y-auto pr-1">
              {pickerGroups.map(({ cat, rates }) => (
                <div key={cat.id}>
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    {cat.label} ({rates.length})
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {rates.map((rate) => {
                      const isPinned = pinnedSet.has(rate.name.toLowerCase());
                      const disabled = !isPinned && atLimit;
                      return (
                        <button
                          key={`${cat.id}-${rate.name}`}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            if (currencyPromptMode !== 'custom') {
                              onCurrencyPromptModeChange('custom');
                            }
                            onTogglePinnedCurrency(rate.name);
                          }}
                          className={`flex items-center justify-between gap-1.5 rounded border px-2 py-1 text-left text-[11px] transition ${
                            isPinned
                              ? 'border-amber-500/70 bg-amber-500/15 text-amber-100'
                              : disabled
                                ? 'cursor-not-allowed border-zinc-800/60 bg-zinc-950/40 text-zinc-600'
                                : 'border-zinc-800 bg-zinc-950/80 text-zinc-300 hover:border-zinc-600'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span
                              className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                                isPinned
                                  ? 'border-amber-400 bg-amber-500 text-zinc-950'
                                  : 'border-zinc-700 bg-zinc-900'
                              }`}
                            >
                              {isPinned && <Check className="h-2.5 w-2.5" />}
                            </span>
                            <span className="truncate" title={rate.name}>
                              {rate.name}
                            </span>
                          </span>
                          <strong className="shrink-0 text-[10px] text-amber-300/90">
                            {formatRateValue(rate)}
                          </strong>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {pickerGroups.length === 0 && (
                <div className="py-3 text-center text-[11px] text-zinc-500">
                  Kein geladener Kurs passend zu „{pickerSearch}“ gefunden.
                </div>
              )}
            </div>
            <div className="mt-2 border-t border-zinc-800/80 pt-1.5 text-[10px] text-zinc-500">
              Tipp: Fehlende Kategorien (z. B. Runes, Soul Cores, Idols) einfach oben im Kategorie-Dropdown auswählen, um sie nachzuladen.
            </div>
          </div>
        )}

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
                  maxLength={80}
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
