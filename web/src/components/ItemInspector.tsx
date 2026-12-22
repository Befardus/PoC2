import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Filter,
  FlaskConical,
  Hammer,
  Lock,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import { TOOLTIPS } from '../data/helpContent';
import type { InspectorMode, ItemEvaluation, PromptStyle } from '../types/poe2';
import { buildCraftOfExileUrl } from '../utils/craftOfExileUrlBuilder';
import {
  buildTrade2SearchUrl,
  type Trade2StatusOption,
} from '../utils/trade2UrlBuilder';
import { HelpIconTooltip, InfoTooltip } from './InfoTooltip';
import type { QuickGuideTab } from './QuickGuideModal';

interface ItemInspectorProps {
  evaluation: ItemEvaluation | null;
  league: string;
  inspectorMode: InspectorMode;
  onInspectorModeChange: (mode: InspectorMode) => void;
  promptPreview: string;
  rapidPromptPreview: string;
  onCopySinglePrompt: () => void;
  singleCopied: boolean;
  onCopyRapidPrompt: () => void;
  rapidCopied: boolean;
  onLoadSamples: () => void;
  onOpenQuickGuide: (tab?: QuickGuideTab) => void;
  onNotify?: (msg: string) => void;
}

export function ItemInspector({
  evaluation,
  league,
  inspectorMode,
  onInspectorModeChange,
  promptPreview,
  rapidPromptPreview,
  onCopySinglePrompt,
  singleCopied,
  onCopyRapidPrompt,
  rapidCopied,
  onLoadSamples,
  onOpenQuickGuide,
  onNotify,
}: ItemInspectorProps) {
  const [selectedFilterMods, setSelectedFilterMods] = useState<Record<number, boolean>>(() => {
    if (!evaluation?.tradeFilter) return {};
    const init: Record<number, boolean> = {};
    evaluation.tradeFilter.mods.forEach((m, idx) => {
      init[idx] = m.selectedByDefault;
    });
    return init;
  });
  const [prevEvaluationId, setPrevEvaluationId] = useState<string | null>(
    evaluation?.item.id ?? null,
  );
  const [tradeStatus, setTradeStatus] = useState<Trade2StatusOption>('securable');
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [previewStyle, setPreviewStyle] = useState<PromptStyle>('detailed');

  const currentEvaluationId = evaluation?.item.id ?? null;
  if (prevEvaluationId !== currentEvaluationId) {
    setPrevEvaluationId(currentEvaluationId);
    if (!evaluation?.tradeFilter) {
      setSelectedFilterMods({});
    } else {
      const init: Record<number, boolean> = {};
      evaluation.tradeFilter.mods.forEach((m, idx) => {
        init[idx] = m.selectedByDefault;
      });
      setSelectedFilterMods(init);
    }
  }

  if (!evaluation) {
    return (
      <section className="flex min-h-[420px] flex-col justify-between gap-6 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-medium text-sky-200">
            <BookOpen className="h-3 w-3" />
            Schnellstart
          </div>
          <h3 className="text-base font-bold text-zinc-100">
            Neu bei PoC2? In 3 Schritten startklar
          </h3>
          <p className="max-w-xl text-xs leading-relaxed text-zinc-400">
            Keine Installation und kein Login nötig — alles läuft kostenlos lokal in deinem Browser.
            Fahre einfach mit der Maus über beliebige Buttons, um kurze Erklärungen zu sehen.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-1.5">
            <div className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/20 text-[11px] font-bold text-amber-300">
              1
            </div>
            <h4 className="text-xs font-semibold text-zinc-100">Item ingame kopieren</h4>
            <p className="text-[11px] leading-relaxed text-zinc-400">
              Halte in PoE2 <code className="text-amber-300">Ctrl+Alt+C</code> über einem Item gedrückt
              (mit <code>Alt</code> werden Tiers &amp; Prefixes/Suffixes mitgenommen).
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-1.5">
            <div className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/20 text-[11px] font-bold text-amber-300">
              2
            </div>
            <h4 className="text-xs font-semibold text-zinc-100">Hier einfügen</h4>
            <p className="text-[11px] leading-relaxed text-zinc-400">
              Drücke einfach <code className="text-zinc-200">Ctrl+V</code> irgendwo auf dieser Seite —
              oder nutze <em>Fokus-Auto-Read</em> bzw. den optionalen Windows-Companion für Massen-Scans.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-1.5">
            <div className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/20 text-[11px] font-bold text-amber-300">
              3
            </div>
            <h4 className="text-xs font-semibold text-zinc-100">Triage &amp; KI-Analyse</h4>
            <p className="text-[11px] leading-relaxed text-zinc-400">
              Chance-Bases, Tablets &amp; Schrott werden sofort lokal erkannt. Für tiefe Crafting-Pläne
              einfach <strong>„Prompt für KI kopieren“</strong> in Gemini, Claude oder ChatGPT kleben.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-zinc-800 pt-4">
          <button
            type="button"
            onClick={onLoadSamples}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Mit Beispiel-Items testen
          </button>
          <button
            type="button"
            onClick={() => onOpenQuickGuide('quickstart')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3.5 py-2 text-xs font-medium text-sky-200 hover:border-sky-400 transition"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Anleitung &amp; KI-Skill öffnen
          </button>
          <button
            type="button"
            onClick={() => onOpenQuickGuide('ai_skill')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-amber-500/60 transition"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Direkt zum KI-Skill (.zip &amp; Prompt)
          </button>
        </div>
      </section>
    );
  }

  const { item, audit, wishlistMatch, craftingGuidance, tradeFilter } = evaluation;
  const lowerClass = item.itemClass.toLowerCase();
  const isGearForReverseCraft =
    evaluation.verdict !== 'currency_keep' &&
    !lowerClass.includes('waystone') &&
    !lowerClass.includes('tablet') &&
    !lowerClass.includes('currency');
  const activeMode: InspectorMode = isGearForReverseCraft ? inspectorMode : 'triage';
  const coeLink = isGearForReverseCraft ? buildCraftOfExileUrl(item.rawText) : null;

  const handleOpenCraftOfExile = () => {
    if (!coeLink?.importText || !coeLink.truncated) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(coeLink.importText).catch(() => {});
    }
    onNotify?.(
      'Craft of Exile geöffnet (Item zu lang für URL — Text in Zwischenablage kopiert).',
    );
  };

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4">
      {/* Header + Mode Switch + 1-Click Gemini Copy */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-zinc-100">{item.name}</h2>
            {item.name !== item.baseType && (
              <span className="text-sm text-zinc-400">({item.baseType})</span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <span>{item.itemClass}</span>
            <span>&bull;</span>
            <span>{item.rarity}</span>
            <span>&bull;</span>
            <span className="font-medium text-amber-300">ilvl {item.itemLevel ?? '?'}</span>
            {item.mapMeta?.waystoneTier !== undefined && (
              <span>&bull; Tier T{item.mapMeta.waystoneTier}</span>
            )}
            {item.mapMeta?.usesRemaining !== undefined && (
              <span>&bull; Uses {item.mapMeta.usesRemaining}x</span>
            )}
            {item.quality > 0 && <span>&bull; Quality +{item.quality}%</span>}
            {item.sockets > 0 && <span>&bull; Sockets {item.sockets}</span>}
            {item.listedPrice && (
              <span className="rounded border border-sky-500/40 bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-sky-200">
                Trade2: {item.listedPrice.raw}
              </span>
            )}
            {item.corrupted && (
              <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-red-300">
                Corrupted
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isGearForReverseCraft && (
            <div className="flex items-center rounded-lg border border-zinc-700 bg-zinc-950 p-0.5">
              <InfoTooltip {...TOOLTIPS.modeTriage} align="right">
                <button
                  type="button"
                  onClick={() => onInspectorModeChange('triage')}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                    activeMode === 'triage'
                      ? 'bg-zinc-700 text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Mein Drop (Triage)
                </button>
              </InfoTooltip>
              <InfoTooltip {...TOOLTIPS.modeReverseCraft} align="right">
                <button
                  type="button"
                  onClick={() => onInspectorModeChange('reverse_craft')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                    activeMode === 'reverse_craft'
                      ? 'bg-sky-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Hammer className="h-3 w-3" />
                  Nachcraft-Plan
                </button>
              </InfoTooltip>
            </div>
          )}
          <InfoTooltip {...TOOLTIPS.promptPreview} align="right">
            <button
              type="button"
              onClick={() => setShowPromptPreview((p) => !p)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-zinc-600"
            >
              {showPromptPreview ? 'Prompt ausblenden' : 'Prompt-Vorschau'}
            </button>
          </InfoTooltip>
          <InfoTooltip
            {...(activeMode === 'reverse_craft'
              ? TOOLTIPS.copyReverseCraftPrompt
              : TOOLTIPS.copyPromptForAi)}
            align="right"
          >
            <button
              type="button"
              onClick={onCopySinglePrompt}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-zinc-950 transition ${
                activeMode === 'reverse_craft'
                  ? 'bg-sky-400 hover:bg-sky-300'
                  : 'bg-amber-500 hover:bg-amber-400'
              }`}
            >
              {singleCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {singleCopied
                ? 'KI-Prompt kopiert!'
                : activeMode === 'reverse_craft'
                  ? 'Nachcraft-Prompt kopieren'
                  : 'Prompt für KI kopieren'}
            </button>
          </InfoTooltip>
          <InfoTooltip {...TOOLTIPS.copyRapidFirePrompt} align="right">
            <button
              type="button"
              onClick={onCopyRapidPrompt}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
            >
              {rapidCopied ? <Check className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5" />}
              {rapidCopied ? 'Rapid-Fire kopiert!' : 'Rapid-Fire'}
            </button>
          </InfoTooltip>
        </div>
      </div>

      {/* Lootfilter Match Banner */}
      {evaluation.filterMatch && (
        <div
          className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-xs ${
            evaluation.filterMatch.category === 'chance_base'
              ? 'border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-200'
              : evaluation.filterMatch.matched
                ? 'border-sky-500/40 bg-sky-500/10 text-sky-200'
                : 'border-zinc-800 bg-zinc-950 text-zinc-400'
          }`}
        >
          <div>
            <span className="font-semibold">{evaluation.filterMatch.badge}:</span>{' '}
            <span>{evaluation.filterMatch.detail}</span>
          </div>
        </div>
      )}

      {/* Chance-Base Warning Banner */}
      {evaluation.verdict === 'chance_base' && wishlistMatch.chanceBaseHit && (
        <div className="flex items-start gap-2.5 rounded-xl border border-fuchsia-500/60 bg-fuchsia-500/15 p-3 text-xs text-fuchsia-100">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-fuchsia-300" />
          <div>
            <p className="font-bold uppercase tracking-wide text-fuchsia-200">
              CHANCE BASE WATCHLIST – NICHT VENDORN!
            </p>
            <p className="mt-0.5 text-fuchsia-100/90">
              Normale <strong>{item.baseType}</strong> Base erkannt (Ziel-Unique:{' '}
              <strong>{wishlistMatch.chanceBaseHit.targetUnique}</strong>). Auch bei niedrigem ilvl behalten!
            </p>
          </div>
        </div>
      )}

      {/* Parse / 1.0 Rule Warnings */}
      {(item.parseWarnings.length > 0 || audit.ruleWarnings.length > 0) && (
        <div className="space-y-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
          {item.parseWarnings.map((w, i) => (
            <div key={`pw-${i}`} className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>{w}</span>
            </div>
          ))}
          {audit.ruleWarnings.map((w, i) => (
            <div key={`rw-${i}`} className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Currency Info Box OR Gear Mod-Slot-Audit Cards */}
      {evaluation.verdict === 'currency_keep' ? (
        <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-amber-200">Currency &amp; Crafting-Material</span>
            {item.stackSize !== undefined && (
              <span className="rounded border border-amber-500/30 bg-zinc-950 px-2 py-0.5 text-[11px] text-amber-300">
                Stack: {item.stackSize}x
              </span>
            )}
          </div>
          <p className="text-zinc-200">{evaluation.oneLineReason}</p>
          {item.currencyDescription && (
            <p className="text-[11px] text-zinc-400">{item.currencyDescription}</p>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-zinc-500">
                <span>Prefixes</span>
                <HelpIconTooltip {...TOOLTIPS.auditPrefixes} align="left" position="bottom" />
              </div>
              <div className="mt-0.5 text-sm font-bold text-zinc-100">
                {audit.hasInferredAffixes ? '~' : ''}
                {audit.prefixCount}/{audit.maxPrefixes}{' '}
                <span className="text-xs font-normal text-emerald-400">({audit.openPrefixes} frei)</span>
              </div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-zinc-500">
                <span>Suffixes</span>
                <HelpIconTooltip {...TOOLTIPS.auditSuffixes} align="center" position="bottom" />
              </div>
              <div className="mt-0.5 text-sm font-bold text-zinc-100">
                {audit.hasInferredAffixes ? '~' : ''}
                {audit.suffixCount}/{audit.maxSuffixes}{' '}
                <span className="text-xs font-normal text-emerald-400">({audit.openSuffixes} frei)</span>
              </div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-zinc-500">
                <span>1 Crafted</span>
                <HelpIconTooltip {...TOOLTIPS.auditCrafted} align="center" position="bottom" />
              </div>
              <div
                className={`mt-0.5 text-xs font-semibold ${
                  audit.craftedSlotFree ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {audit.craftedSlotFree ? 'Frei' : 'Belegt (1/1)'}
              </div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-zinc-500">
                <span>1 Desecrated</span>
                <HelpIconTooltip {...TOOLTIPS.auditDesecrated} align="center" position="bottom" />
              </div>
              <div
                className={`mt-0.5 text-xs font-semibold ${
                  audit.desecratedSlotFree ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {audit.desecratedSlotFree ? 'Frei' : 'Belegt (1/1)'}
              </div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-zinc-500">
                <span>Forgemark 1.0</span>
                <HelpIconTooltip
                  title={TOOLTIPS.auditForgemark.title}
                  body={
                    audit.forgemarkBlockReason
                      ? `${TOOLTIPS.auditForgemark.body} Status: ${audit.forgemarkBlockReason}`
                      : TOOLTIPS.auditForgemark.body
                  }
                  align="right"
                  position="bottom"
                />
              </div>
              {(() => {
                const isForgemarkWaitingForRare =
                  !audit.forgemarkEligible &&
                  !item.corrupted &&
                  audit.fracturedCount === 0 &&
                  (item.rarity === 'Normal' || item.rarity === 'Magic') &&
                  !lowerClass.includes('tablet') &&
                  !lowerClass.includes('waystone');
                return (
                  <div
                    className={`mt-0.5 text-xs font-semibold ${
                      audit.forgemarkEligible
                        ? 'text-emerald-400'
                        : isForgemarkWaitingForRare
                          ? 'text-amber-300'
                          : 'text-red-400'
                    }`}
                  >
                    {audit.forgemarkEligible
                      ? 'Möglich'
                      : isForgemarkWaitingForRare
                        ? 'Erst ab Rare'
                        : 'Gesperrt'}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Wishlist Lock / Match Status */}
          {wishlistMatch.lockedSlotBlocked && (
            <div className="flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 p-2.5 text-xs text-zinc-300">
              <Lock className="h-3.5 w-3.5 text-amber-400" />
              <span>
                Slot <strong>{wishlistMatch.lockedSlotBlocked}</strong> ist auf Unique{' '}
                <strong>{wishlistMatch.lockedUniqueName}</strong> gelockt &rarr; rein als <strong>Market</strong>-Item
                behandeln.
              </span>
            </div>
          )}

          {/* Granted Skills, Implicits & Explicits */}
          <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
            {item.grantedSkills.length > 0 && (
              <div className="border-b border-zinc-800 pb-2 text-xs text-sky-300">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Granted Skill:{' '}
                </span>
                {item.grantedSkills.join(', ')}
              </div>
            )}

            {item.implicits.length > 0 && (
              <div className="space-y-1 border-b border-zinc-800 pb-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Implicits
                </div>
                {item.implicits.map((m, idx) => (
                  <div key={`imp-${idx}`} className="text-xs text-zinc-300">
                    {m.rawText}
                  </div>
                ))}
              </div>
            )}

            {item.runes.length > 0 && (
              <div className="space-y-1 border-b border-zinc-800 pb-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Socketed Runes / Soul Cores ({item.runes.length})
                </div>
                {item.runes.map((m, idx) => (
                  <div key={`rune-${idx}`} className="text-xs text-cyan-300/90">
                    {m.rawText}
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Explicit Modifiers ({item.explicits.length})
                </span>
                {audit.hasInferredAffixes && (
                  <InfoTooltip {...TOOLTIPS.inferredAffix} align="right" position="top" width="sm">
                    <span className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-200">
                      Heuristik (~P/~S)
                    </span>
                  </InfoTooltip>
                )}
              </div>
              {item.explicits.length === 0 ? (
                <div className="text-xs text-zinc-500">Keine Explicit-Mods (Normal / weiße Base).</div>
              ) : (
                item.explicits.map((m, idx) => (
                  <div
                    key={`exp-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/70 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          m.kind === 'prefix'
                            ? 'bg-indigo-500/20 text-indigo-300'
                            : m.kind === 'suffix'
                              ? 'bg-amber-500/20 text-amber-300'
                              : m.kind === 'unique'
                                ? 'bg-orange-500/20 text-orange-300'
                                : 'bg-zinc-700 text-zinc-300'
                        }`}
                      >
                        {m.kind === 'prefix'
                          ? m.inferredKind
                            ? '~P'
                            : 'P'
                          : m.kind === 'suffix'
                            ? m.inferredKind
                              ? '~S'
                              : 'S'
                            : m.kind === 'unique'
                              ? 'U'
                              : '?'}
                      </span>
                      {m.tier !== null && (
                        <InfoTooltip
                          {...(m.tier <= 2
                            ? TOOLTIPS.tierHigh
                            : m.tier === 3
                              ? TOOLTIPS.tierMid
                              : TOOLTIPS.tierLow)}
                          align="left"
                          position="top"
                          width="sm"
                        >
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              m.tier <= 2
                                ? 'border border-amber-500/40 bg-amber-500/20 text-amber-300'
                                : m.tier === 3
                                  ? 'bg-indigo-500/20 text-indigo-300'
                                  : m.tier <= 5
                                    ? 'bg-zinc-800 text-zinc-400'
                                    : 'bg-red-950/50 text-red-400/80'
                            }`}
                          >
                            T{m.tier}
                          </span>
                        </InfoTooltip>
                      )}
                      <span
                        className={
                          m.fractured
                            ? 'font-medium text-amber-200'
                            : m.crafted
                              ? 'text-sky-300'
                              : m.desecrated
                                ? 'text-emerald-300'
                                : 'text-zinc-100'
                        }
                      >
                        {m.rawText}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-zinc-400">
                      {m.fractured && <span className="rounded bg-amber-500/20 px-1 text-amber-300">Fractured</span>}
                      {m.desecrated && <span className="rounded bg-emerald-500/20 px-1 text-emerald-300">Desecrated</span>}
                      {m.unrevealed && (
                        <span className="rounded border border-emerald-500/40 bg-emerald-950/60 px-1 text-emerald-200">
                          Unrevealed (Well of Souls)
                        </span>
                      )}
                      {m.crafted && <span className="rounded bg-sky-500/20 px-1 text-sky-300">Crafted</span>}
                      {m.tags.length > 0 && <span>{m.tags.join(', ')}</span>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {/* Reverse-Craft Blueprint OR Deterministic Phase A + Kill Switch */}
      {activeMode === 'reverse_craft' ? (
        (() => {
          const prefixes = item.explicits.filter((m) => m.kind === 'prefix');
          const suffixes = item.explicits.filter((m) => m.kind === 'suffix');
          const unknowns = item.explicits.filter(
            (m) => m.kind !== 'prefix' && m.kind !== 'suffix' && m.kind !== 'unique',
          );
          const renderSlotList = (
            list: typeof prefixes,
            maxSlots: number,
            accentClass: string,
            emptyLabel: string,
          ) => {
            const slots = Array.from({ length: Math.max(maxSlots, list.length) });
            return (
              <div className="space-y-1.5">
                {slots.map((_, idx) => {
                  const mod = list[idx];
                  if (!mod) {
                    return (
                      <div
                        key={`empty-${emptyLabel}-${idx}`}
                        className="rounded-lg border border-dashed border-zinc-800 bg-zinc-950/40 px-2.5 py-1.5 text-[11px] text-zinc-500"
                      >
                        {idx + 1}. {emptyLabel} — frei
                      </div>
                    );
                  }
                  return (
                    <div
                      key={`slot-${emptyLabel}-${idx}`}
                      className="flex items-start justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className={accentClass}>
                        {mod.inferredKind ? '~ ' : ''}
                        {mod.cleanText}
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-[10px]">
                        {mod.fractured && (
                          <span className="rounded bg-amber-500/20 px-1 text-amber-300">Fractured</span>
                        )}
                        {mod.desecrated && (
                          <span className="rounded bg-emerald-500/20 px-1 text-emerald-300">Desecrated</span>
                        )}
                        {mod.crafted && (
                          <span className="rounded bg-sky-500/20 px-1 text-sky-300">Crafted</span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          };

          return (
            <div className="space-y-3 rounded-xl border border-sky-500/35 bg-sky-500/5 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-sky-200">
                  <Hammer className="h-3.5 w-3.5 text-sky-400" />
                  Nachcraft-Blueprint Übersicht
                </span>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-300">
                  <span>
                    Base: <strong className="text-zinc-100">{item.baseType}</strong>
                  </span>
                  <span>
                    ilvl: <strong className="text-amber-300">{item.itemLevel ?? '?'}</strong>
                  </span>
                  {item.listedPrice && (
                    <span className="rounded border border-sky-500/40 bg-sky-500/15 px-1.5 py-0.5 font-semibold text-sky-200">
                      Markt: {item.listedPrice.raw}
                    </span>
                  )}
                </div>
              </div>

              {audit.fracturedCount > 1 && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/45 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>
                    <strong>Multi-Fracture ({audit.fracturedCount}×):</strong> Ein Fracturing Orb fixiert nur{' '}
                    <strong>1 Mod</strong> — eine 1:1-Kopie per Fracturing Orb ist nicht möglich. Nutze den
                    KI-Plan für den besten Anchor-Mod &amp; eine realistische Alternative.
                  </span>
                </div>
              )}

              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
                    <span>Prefixes ({audit.hasInferredAffixes ? '~' : ''}{prefixes.length}/{audit.maxPrefixes})</span>
                    {audit.hasInferredAffixes && <span className="font-normal text-zinc-400">~ geschätzt</span>}
                  </div>
                  {renderSlotList(prefixes, audit.maxPrefixes, 'text-zinc-100', 'Prefix')}
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    <span>Suffixes ({audit.hasInferredAffixes ? '~' : ''}{suffixes.length}/{audit.maxSuffixes})</span>
                    {audit.hasInferredAffixes && <span className="font-normal text-zinc-400">~ geschätzt</span>}
                  </div>
                  {renderSlotList(suffixes, audit.maxSuffixes, 'text-zinc-100', 'Suffix')}
                </div>
              </div>

              {unknowns.length > 0 && (
                <div className="space-y-1 rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Unzugeordnet (?) — prüft die KI final ({unknowns.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {unknowns.map((m, idx) => (
                      <span
                        key={`unk-${idx}`}
                        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-200"
                      >
                        {m.cleanText}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-sky-500/20 pt-2.5">
                <InfoTooltip {...TOOLTIPS.copyReverseCraftPrompt} align="left">
                  <button
                    type="button"
                    onClick={onCopySinglePrompt}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 transition hover:bg-sky-300"
                  >
                    {singleCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {singleCopied ? 'Nachcraft-Prompt kopiert!' : 'Nachcraft-Prompt kopieren'}
                  </button>
                </InfoTooltip>

                {coeLink && (
                  <InfoTooltip {...TOOLTIPS.openCraftOfExile} align="right" width="lg">
                    <a
                      href={coeLink.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleOpenCraftOfExile}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      In Craft of Exile öffnen
                    </a>
                  </InfoTooltip>
                )}
              </div>
            </div>
          );
        })()
      ) : (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-xs space-y-1.5">
          <div className="font-semibold text-zinc-200">{craftingGuidance.phaseATitle}</div>
          <ul className="list-disc space-y-1 pl-4 text-zinc-300">
            {craftingGuidance.phaseASteps.map((step, idx) => (
              <li key={`step-${idx}`}>{step}</li>
            ))}
          </ul>
          <div className="flex items-center gap-1.5 pt-1 text-red-300/90">
            <span>
              <strong>Kill-Switch:</strong> {craftingGuidance.killSwitch}
            </span>
            <HelpIconTooltip {...TOOLTIPS.killSwitch} align="left" position="top" width="sm" />
          </div>
        </div>
      )}

      {/* Trade Price-Check Filter (~80% rule) */}
      {tradeFilter && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200">
              <Filter className="h-3.5 w-3.5 text-amber-400" />
              Trade Price-Check Filter (~80% Vorschlag)
              <HelpIconTooltip {...TOOLTIPS.tradeFilter80} align="left" position="top" />
            </span>
            {tradeFilter.minIlvl && (
              <span className="text-[11px] text-zinc-400">min ilvl {tradeFilter.minIlvl}</span>
            )}
          </div>
          <div className="space-y-1">
            {tradeFilter.mods.map((m, idx) => (
              <label key={`tf-${idx}`} className="flex cursor-pointer items-center gap-2 text-zinc-300">
                <input
                  type="checkbox"
                  checked={Boolean(selectedFilterMods[idx])}
                  onChange={(e) =>
                    setSelectedFilterMods((prev) => ({ ...prev, [idx]: e.target.checked }))
                  }
                  className="rounded border-zinc-600 bg-zinc-900 text-amber-500"
                />
                <span>{m.text}</span>
                {m.suggestedMinValue !== null && (
                  <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-amber-300">
                    min ~{m.suggestedMinValue}
                  </span>
                )}
              </label>
            ))}
          </div>
          {tradeFilter.fluffModsIgnored.length > 0 && (
            <div className="text-[11px] text-zinc-500">
              Fluff weglassen: {tradeFilter.fluffModsIgnored.join(' | ')}
            </div>
          )}
          {(() => {
            const selectedIndices = tradeFilter.mods
              .map((_, idx) => idx)
              .filter((idx) => Boolean(selectedFilterMods[idx]));
            const tradeLink = buildTrade2SearchUrl({
              evaluation,
              league,
              selectedModIndices: selectedIndices,
              statusOption: tradeStatus,
            });
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTradeStatus('securable')}
                    className={`rounded border px-2 py-1 text-[11px] font-medium transition ${
                      tradeStatus === 'securable'
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                        : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:border-zinc-600'
                    }`}
                  >
                    Instant Buyout (Ange)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTradeStatus('available')}
                    className={`rounded border px-2 py-1 text-[11px] font-medium transition ${
                      tradeStatus === 'available'
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                        : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:border-zinc-600'
                    }`}
                  >
                    Buyout + Online
                  </button>
                  <span className="ml-1 text-[11px] text-zinc-400">
                    {tradeLink.matchedModCount}/{tradeLink.selectedModCount} Mods vorausgefüllt
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {coeLink && (
                    <InfoTooltip {...TOOLTIPS.openCraftOfExile} align="right" width="lg">
                      <a
                        href={coeLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={handleOpenCraftOfExile}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 transition hover:bg-emerald-500/20"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Craft of Exile
                      </a>
                    </InfoTooltip>
                  )}
                  <a
                    href={tradeLink.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Auf Trade2 öffnen
                  </a>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Optional Prompt Preview */}
      {showPromptPreview && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Vorschau KI-Export (sanitisiert)
            </span>
            <div className="flex items-center rounded-md border border-zinc-800 bg-zinc-900 p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setPreviewStyle('detailed')}
                className={`rounded px-2 py-0.5 font-medium transition ${
                  previewStyle === 'detailed'
                    ? 'bg-zinc-700 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Ausführlich
              </button>
              <button
                type="button"
                onClick={() => setPreviewStyle('rapid_fire')}
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition ${
                  previewStyle === 'rapid_fire'
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Zap className="h-2.5 w-2.5" />
                Rapid-Fire
              </button>
            </div>
          </div>
          <pre className="max-h-60 overflow-auto whitespace-pre-wrap text-[11px] text-zinc-300">
            {previewStyle === 'rapid_fire' ? rapidPromptPreview : promptPreview}
          </pre>
        </div>
      )}
    </section>
  );
}
