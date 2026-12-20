import { useState } from 'react';
import {
  Activity,
  BookOpen,
  Download,
  ExternalLink,
  FileCode2,
  ListChecks,
  Pause,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { APP_NAME, APP_SUBTITLE, getCompanionReleasesUrl } from '../config/appConfig';
import { TOOLTIPS } from '../data/helpContent';
import {
  PROGRESSION_STAGE_ORDER,
  PROGRESSION_STAGES,
  resolveEffectiveStage,
} from '../data/presets';
import { InfoTooltip } from './InfoTooltip';
import type { QuickGuideTab } from './QuickGuideModal';
import type { CompanionConnectionStatus } from '../services/companionClient';
import type {
  BaseProgressionStageId,
  BuildWishlist,
  ImportedLootFilterProfile,
  PlayMode,
  ProgressionStageId,
} from '../types/poe2';

interface TopControlBarProps {
  stage: ProgressionStageId;
  onStageChange: (stage: ProgressionStageId) => void;
  customFilter: ImportedLootFilterProfile | null;
  filterError: string | null;
  onUploadLootFilter: (file: File | undefined) => void;
  onClearLootFilter: () => void;
  onChangeFilterModStrictness: (strictness: BaseProgressionStageId) => void;
  playMode: PlayMode;
  onPlayModeChange: (mode: PlayMode) => void;
  wishlists: BuildWishlist[];
  activeWishlistId: string;
  onSelectWishlist: (id: string) => void;
  onOpenWishlistDrawer: () => void;
  companionStatus: CompanionConnectionStatus;
  companionError: string | null;
  watcherPaused: boolean;
  initialToken: string;
  onConnectCompanion: (token: string) => void;
  onDisconnectCompanion: () => void;
  onTogglePause: () => void;
  onOpenQuickGuide: (tab?: QuickGuideTab) => void;
}

export function TopControlBar({
  stage,
  onStageChange,
  customFilter,
  filterError,
  onUploadLootFilter,
  onClearLootFilter,
  onChangeFilterModStrictness,
  playMode,
  onPlayModeChange,
  wishlists,
  activeWishlistId,
  onSelectWishlist,
  onOpenWishlistDrawer,
  companionStatus,
  companionError,
  watcherPaused,
  initialToken,
  onConnectCompanion,
  onDisconnectCompanion,
  onTogglePause,
  onOpenQuickGuide,
}: TopControlBarProps) {
  const [showTokenPopover, setShowTokenPopover] = useState(false);
  const [tokenInput, setTokenInput] = useState(initialToken);

  const activeStage = resolveEffectiveStage(stage, customFilter);
  const companionReleasesUrl = getCompanionReleasesUrl();

  return (
    <header className="relative z-40 border-b border-zinc-800 bg-zinc-900/90 backdrop-blur">
      <div className="mx-auto max-w-[1600px] px-4 py-3 space-y-3">
        {/* Top Row: Brand, Mode, Wishlist, Companion */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight text-zinc-100">
                  {APP_NAME}
                </h1>
                <span className="text-xs font-medium text-zinc-400">
                  {APP_SUBTITLE}
                </span>
                <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-amber-300">
                  Patch 1.0
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Zero-Cost Stash Triage &bull; Deterministisches Mod-Slot-Audit &bull; KI Skill Export
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Quick Guide / Help Button */}
            <InfoTooltip {...TOOLTIPS.helpButton} align="left">
              <button
                type="button"
                onClick={() => onOpenQuickGuide('quickstart')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-xs font-medium text-sky-200 hover:border-sky-400 hover:bg-sky-500/20 transition"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Anleitung
              </button>
            </InfoTooltip>

            {/* Trade / SSF Switch */}
            <div className="flex items-center rounded-lg border border-zinc-700 bg-zinc-950 p-0.5">
              <InfoTooltip {...TOOLTIPS.tradeMode}>
                <button
                  type="button"
                  onClick={() => onPlayModeChange('trade')}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                    playMode === 'trade'
                      ? 'bg-amber-500 text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Trade
                </button>
              </InfoTooltip>
              <InfoTooltip {...TOOLTIPS.ssfMode}>
                <button
                  type="button"
                  onClick={() => onPlayModeChange('ssf')}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                    playMode === 'ssf'
                      ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  SSF
                </button>
              </InfoTooltip>
            </div>

            {/* Wishlist Selector + Editor Button */}
            <div className="flex items-center gap-1.5">
              <InfoTooltip {...TOOLTIPS.wishlistSelect}>
                <select
                  aria-label="Aktive Build Wishlist"
                  value={activeWishlistId}
                  onChange={(e) => onSelectWishlist(e.target.value)}
                  className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
                >
                  {wishlists.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </InfoTooltip>
              <InfoTooltip {...TOOLTIPS.wishlistImport}>
                <button
                  type="button"
                  onClick={onOpenWishlistDrawer}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-amber-500/60 hover:text-amber-200 transition"
                >
                  <ListChecks className="h-3.5 w-3.5" />
                  Wishlist &amp; Import
                </button>
              </InfoTooltip>
            </div>

            {/* Companion Connection Pill */}
            <div className="relative flex items-center gap-1.5">
              {companionStatus === 'connected' && (
                <InfoTooltip {...TOOLTIPS.watcherPause} align="right">
                  <button
                    type="button"
                    onClick={onTogglePause}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      watcherPaused
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                        : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    }`}
                  >
                    {watcherPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                    {watcherPaused ? 'Pausiert' : 'Watcher Live'}
                  </button>
                </InfoTooltip>
              )}

              <InfoTooltip {...TOOLTIPS.companionPill} align="right" disabled={showTokenPopover}>
                <button
                  type="button"
                  onClick={() => setShowTokenPopover((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    companionStatus === 'connected'
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : companionStatus === 'auth_error' || companionStatus === 'network_blocked'
                        ? 'border-red-500/40 bg-red-500/10 text-red-300'
                        : 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:border-zinc-600'
                  }`}
                >
                  {companionStatus === 'connected' ? (
                    <Wifi className="h-3.5 w-3.5" />
                  ) : (
                    <WifiOff className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {companionStatus === 'connected'
                      ? 'Companion Verbunden'
                      : companionStatus === 'connecting'
                        ? 'Verbinde...'
                        : 'Companion / Paste-Mode'}
                  </span>
                </button>
              </InfoTooltip>

              {showTokenPopover && (
                <div className="absolute right-0 top-10 z-50 w-80 rounded-xl border border-zinc-700 bg-zinc-900 p-3 shadow-2xl">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-200">
                      Lokaler Windows-Companion (127.0.0.1:49202)
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowTokenPopover(false)}
                      className="text-xs text-zinc-400 hover:text-zinc-200"
                    >
                      Schließen
                    </button>
                  </div>
                  <p className="mb-2 text-[11px] text-zinc-400">
                    Optional für echtes Hintergrund-Auto-Capture bei <code className="text-zinc-200">Ctrl+Alt+C</code>{' '}
                    ohne Alt-Tab. Ohne Companion einfach <code className="text-zinc-200">Ctrl+V</code> oder{' '}
                    <strong className="text-zinc-200">Fokus-Auto-Read</strong> nutzen.
                  </p>
                  <input
                    type="password"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="Session-Token aus Companion-Konsole"
                    className="mb-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                  />
                  {companionError && (
                    <p className="mb-2 rounded border border-red-500/30 bg-red-500/10 p-1.5 text-[11px] text-red-300">
                      {companionError}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onConnectCompanion(tokenInput);
                        setShowTokenPopover(false);
                      }}
                      className="flex-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition"
                    >
                      Verbinden
                    </button>
                    {companionStatus === 'connected' && (
                      <button
                        type="button"
                        onClick={() => {
                          onDisconnectCompanion();
                          setShowTokenPopover(false);
                        }}
                        className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
                      >
                        Trennen
                      </button>
                    )}
                  </div>

                  <div className="mt-3 border-t border-zinc-800 pt-2.5 space-y-1.5">
                    {companionReleasesUrl ? (
                      <a
                        href={companionReleasesUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/90 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:border-amber-500/60 hover:bg-zinc-800 transition"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Windows Companion (.exe) &mdash; GitHub Releases
                        <ExternalLink className="h-3 w-3 opacity-70" />
                      </a>
                    ) : (
                      <p className="text-[11px] text-zinc-400">
                        <strong className="text-zinc-300">Windows Companion (.exe):</strong> Über GitHub Releases
                        beziehbar (Link via <code className="text-zinc-300">VITE_COMPANION_RELEASES_URL</code>{' '}
                        konfigurierbar).
                      </p>
                    )}
                    <p className="text-[10px] leading-relaxed text-zinc-500">
                      Hinweis: Unsignierte Open-Source-.exe — SmartScreen beim ersten Start via{' '}
                      <em>„Weitere Informationen &rarr; Trotzdem ausführen“</em> bestätigen (SHA-256 im Release prüfen).
                      Chrome/Edge: <em>„Lokales Netzwerk“</em> erlauben; Brave/uBlock: Localhost freigeben.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Row: poe2filter-inspired 6-Stage Progression Bar */}
        <div className="flex flex-col gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <InfoTooltip {...TOOLTIPS.progressionBar} align="left">
              <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400" />
                Progression:
              </span>
            </InfoTooltip>
            {PROGRESSION_STAGE_ORDER.map((stageId) => {
              const s = PROGRESSION_STAGES[stageId];
              const active = stage === stageId;
              return (
                <button
                  key={stageId}
                  type="button"
                  onClick={() => onStageChange(stageId)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
            <InfoTooltip {...TOOLTIPS.customFilter} align="left">
              <button
                type="button"
                onClick={() => onStageChange('custom_filter')}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                  stage === 'custom_filter'
                    ? 'border-sky-500 bg-sky-500/15 text-sky-200'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-sky-500/50 hover:text-sky-200'
                }`}
              >
                <FileCode2 className="h-3.5 w-3.5" />
                {customFilter ? `Custom (${customFilter.fileName})` : 'Custom (.filter)'}
              </button>
            </InfoTooltip>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-zinc-400">
            <Activity className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>{activeStage.strictnessSummary}</span>
          </div>
        </div>

        {/* Custom (.filter) Import & Control Strip */}
        {(stage === 'custom_filter' || filterError) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/30 bg-sky-950/20 px-3 py-2 text-xs">
            {!customFilter ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sky-200">
                  Lade deinen lokalen PoE2 Lootfilter (z. B. <code className="text-sky-300">poe2filter.filter</code>),
                  um Bases, ilvl-Grenzen, Chance-Bases &amp; Unique-Tiers automatisch zu synchronisieren:
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400 transition">
                  <Upload className="h-3.5 w-3.5" />
                  .filter-Datei laden
                  <input
                    type="file"
                    accept=".filter,.txt"
                    className="hidden"
                    onChange={(e) => {
                      onUploadLootFilter(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-sky-200">
                    <FileCode2 className="h-3.5 w-3.5 text-sky-400" />
                    {customFilter.fileName}
                  </span>
                  <span className="rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-200">
                    {customFilter.stats.totalRules} Regeln &bull; {customFilter.stats.favouriteBaseCount} Favourite Bases &bull;{' '}
                    {customFilter.stats.craftingBaseCount} Craft Bases &bull; {customFilter.stats.chanceBaseCount} Chance Bases &bull;{' '}
                    {customFilter.stats.excellentUniqueCount} Excellent Uniques
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300">
                    <span>Mod-Tier-Striktheit:</span>
                    <select
                      aria-label="Mod-Tier-Striktheit für Custom Filter"
                      value={customFilter.modTierStrictness}
                      onChange={(e) =>
                        onChangeFilterModStrictness(e.target.value as BaseProgressionStageId)
                      }
                      className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100 focus:border-sky-500 focus:outline-none"
                    >
                      {PROGRESSION_STAGE_ORDER.map((id) => (
                        <option key={id} value={id}>
                          {PROGRESSION_STAGES[id].label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs text-zinc-200 hover:border-sky-500/60">
                    <Upload className="h-3 w-3" />
                    Filter wechseln
                    <input
                      type="file"
                      accept=".filter,.txt"
                      className="hidden"
                      onChange={(e) => {
                        onUploadLootFilter(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={onClearLootFilter}
                    title="Custom Filter entfernen"
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1 text-xs text-zinc-400 hover:border-red-500/50 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>
            )}

            {filterError && <p className="w-full text-xs text-red-400">{filterError}</p>}
          </div>
        )}
      </div>
    </header>
  );
}
