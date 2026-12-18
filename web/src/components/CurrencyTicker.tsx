import { Coins, RefreshCw } from 'lucide-react';
import { SUPPORTED_LEAGUES } from '../config/appConfig';
import { TOOLTIPS } from '../data/helpContent';
import type { CurrencyPriceSnapshot } from '../types/poe2';
import { InfoTooltip } from './InfoTooltip';

interface CurrencyTickerProps {
  league: string;
  onLeagueChange: (league: string) => void;
  prices: CurrencyPriceSnapshot | null;
  priceSource: 'cloud' | 'companion' | null;
  loading: boolean;
  error: string | null;
  includePricesInPrompt: boolean;
  onToggleIncludePrices: (val: boolean) => void;
  onRefresh: () => void;
}

export function CurrencyTicker({
  league,
  onLeagueChange,
  prices,
  priceSource,
  loading,
  error,
  includePricesInPrompt,
  onToggleIncludePrices,
  onRefresh,
}: CurrencyTickerProps) {
  return (
    <div className="mx-auto max-w-[1600px] px-4 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-xs">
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
          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-xs text-zinc-200 hover:border-amber-500/60 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            Laden
          </button>

          {priceSource && prices && (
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

          {!prices && !error && (
            <span className="text-[11px] text-zinc-500">
              (Live-Kurse über PoC2 Cloud oder lokalen Companion)
            </span>
          )}
          {error && <span className="text-[11px] text-red-400">{error}</span>}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {prices && prices.rates.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {prices.rates.slice(0, 6).map((rate) => {
                const isDiv = rate.name.toLowerCase() === 'divine orb';
                return (
                  <span
                    key={rate.name}
                    className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[11px] text-zinc-300"
                  >
                    {rate.name}:{' '}
                    <strong className="text-amber-300">
                      {rate.chaosEquivalent}c{isDiv ? ' (1 div)' : ''}
                    </strong>
                  </span>
                );
              })}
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
              Kurse in KI-Prompt einbinden
            </label>
          </InfoTooltip>
        </div>
      </div>
    </div>
  );
}
