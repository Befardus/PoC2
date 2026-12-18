import { useState } from 'react';
import {
  Check,
  ClipboardCheck,
  ClipboardPaste,
  Copy,
  FlaskConical,
  HelpCircle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { SAMPLE_ITEMS } from '../data/presets';
import type { CompanionConnectionStatus } from '../services/companionClient';
import type { ItemEvaluation, TriageVerdict } from '../types/poe2';

export type BatchFilterTab =
  | 'all'
  | 'chance_base'
  | 'craft_candidate'
  | 'sell_or_self'
  | 'wishlist'
  | 'discard';

interface StashBatchPanelProps {
  evaluations: ItemEvaluation[];
  selectedItemId: string | null;
  onSelectItem: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onClearBatch: () => void;
  onAddRawItems: (rawText: string, source: 'paste' | 'sample') => number;
  onCopyBatchPrompt: () => void;
  batchCopied: boolean;
  focusAutoRead: boolean;
  onToggleFocusAutoRead: () => void;
  companionStatus: CompanionConnectionStatus;
}

const VERDICT_BADGE: Record<TriageVerdict, { label: string; classes: string }> = {
  chance_base: {
    label: 'CHANCE BASE',
    classes: 'border-fuchsia-500/50 bg-fuchsia-500/15 text-fuchsia-200',
  },
  currency_keep: {
    label: 'Currency / Behalten',
    classes: 'border-amber-400/50 bg-amber-500/15 text-amber-200',
  },
  craft_candidate: {
    label: 'Craft Candidate',
    classes: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  sell_as_is: {
    label: 'Sell As-Is',
    classes: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  self_use_stash: {
    label: 'Self-Use / Stash',
    classes: 'border-teal-500/40 bg-teal-500/15 text-teal-300',
  },
  salvage_bench: {
    label: 'Salvage Bench',
    classes: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  vendor_disenchant: {
    label: 'Vendor / Disenchant',
    classes: 'border-zinc-700 bg-zinc-800/80 text-zinc-400',
  },
};

export function StashBatchPanel({
  evaluations,
  selectedItemId,
  onSelectItem,
  onRemoveItem,
  onClearBatch,
  onAddRawItems,
  onCopyBatchPrompt,
  batchCopied,
  focusAutoRead,
  onToggleFocusAutoRead,
  companionStatus,
}: StashBatchPanelProps) {
  const [filterTab, setFilterTab] = useState<BatchFilterTab>('all');
  const [pasteText, setPasteText] = useState('');
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);

  const filtered = evaluations.filter((ev) => {
    if (filterTab === 'all') return true;
    if (filterTab === 'chance_base') return ev.verdict === 'chance_base';
    if (filterTab === 'craft_candidate') return ev.verdict === 'craft_candidate';
    if (filterTab === 'sell_or_self') {
      return ev.verdict === 'sell_as_is' || ev.verdict === 'self_use_stash';
    }
    if (filterTab === 'wishlist') {
      return ev.wishlistMatch.matchedSlots.length > 0 && ev.wishlistMatch.totalTargetCount > 0;
    }
    return ev.verdict === 'salvage_bench' || ev.verdict === 'vendor_disenchant';
  });

  const handleManualSubmit = () => {
    if (!pasteText.trim()) return;
    const added = onAddRawItems(pasteText, 'paste');
    if (added > 0) {
      setPasteText('');
      setPasteNotice(`${added} Item(s) hinzugefügt.`);
    } else {
      setPasteNotice('Kein neues gültiges PoE2-Item erkannt (Duplikat oder ungültiges Format).');
    }
    setTimeout(() => setPasteNotice(null), 3000);
  };

  const handleLoadSamples = () => {
    const combined = SAMPLE_ITEMS.map((s) => s.text).join('\n\n');
    const added = onAddRawItems(combined, 'sample');
    setPasteNotice(`${added} Sample-Items (inkl. deiner 2 echten 1.0-Items) geladen.`);
    setTimeout(() => setPasteNotice(null), 3500);
  };

  const interestingCount = evaluations.filter(
    (e) =>
      e.verdict === 'craft_candidate' ||
      e.verdict === 'sell_as_is' ||
      e.verdict === 'self_use_stash' ||
      e.verdict === 'chance_base',
  ).length;

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">
            Stash Batch &amp; Triage ({evaluations.length})
          </h2>
          <p className="text-xs text-zinc-400">
            Ingame <code className="text-amber-300">Ctrl+Alt+C</code> drücken &amp; hier irgendwo{' '}
            <code className="text-zinc-200">Ctrl+V</code> (oder per Live-Companion).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="group relative inline-flex items-center">
            <button
              type="button"
              aria-describedby="focus-autoread-tooltip"
              onClick={onToggleFocusAutoRead}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                companionStatus === 'connected'
                  ? 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:border-zinc-600'
                  : focusAutoRead
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                    : 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:border-amber-500/60'
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              <span>
                {companionStatus === 'connected'
                  ? 'Fokus-Auto-Read (Companion aktiv)'
                  : focusAutoRead
                    ? 'Fokus-Auto-Read: AN'
                    : 'Fokus-Auto-Read: AUS'}
              </span>
              <HelpCircle className="h-3 w-3 opacity-70" />
            </button>

            <div
              id="focus-autoread-tooltip"
              role="tooltip"
              className="pointer-events-none absolute right-0 top-full z-50 mt-2 w-80 rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-[11px] leading-relaxed text-zinc-300 opacity-0 shadow-2xl transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
            >
              <p className="font-semibold text-amber-300">
                Fokus-Auto-Read (Browser-Komfortfunktion)
              </p>
              <p className="mt-1">
                Liest beim Zurückwechseln (<code className="text-zinc-100">Alt+Tab</code>) ins Browserfenster
                automatisch PoE2-Items aus deiner Zwischenablage, ohne extra{' '}
                <code className="text-zinc-100">Ctrl+V</code> drücken zu müssen.
              </p>
              <p className="mt-1.5 text-zinc-400">
                <strong className="text-zinc-200">Datenschutz:</strong> Startet bei jedem Neuladen
                standardmäßig <strong>AUS</strong> (kein Speichern). Nicht-PoE2-Texte (Passwörter,
                Links) werden sofort verworfen und nie protokolliert.
              </p>
              <p className="mt-1.5 text-zinc-500">
                Für Hintergrund-Scan ohne Alt-Tab (oder in Firefox/Safari) nutze den lokalen
                Windows-Companion oder <code className="text-zinc-300">Ctrl+V</code>.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLoadSamples}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-amber-500/60"
          >
            <FlaskConical className="h-3.5 w-3.5 text-amber-400" />
            Samples laden
          </button>

          {evaluations.length > 0 && (
            <>
              <button
                type="button"
                onClick={onCopyBatchPrompt}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition"
              >
                {batchCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {batchCopied
                  ? 'Kopiert!'
                  : `Batch → KI (${interestingCount})`}
              </button>
              <button
                type="button"
                onClick={onClearBatch}
                title="Batch leeren"
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-400 hover:border-red-500/50 hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Manual Paste Box */}
      <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-950/70 p-2.5">
        <textarea
          rows={3}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder="Einzelnes oder mehrere PoE2 Items (Ctrl+Alt+C) hier einfügen... (Tipp: Ctrl+V funktioniert auch direkt ohne Fokus in diesem Feld!)"
          className="w-full resize-y bg-transparent text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-500">
            {pasteNotice ?? 'Unterstützt Multi-Item-Paste (automatische Deduplizierung).'}
          </span>
          <button
            type="button"
            onClick={handleManualSubmit}
            disabled={!pasteText.trim()}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:border-amber-500/60 disabled:opacity-40"
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
            Items hinzufügen
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-zinc-800 pb-2">
        {(
          [
            ['all', 'Alle'],
            ['chance_base', 'Chance Base'],
            ['craft_candidate', 'Craft'],
            ['sell_or_self', 'Sell / Self-Use'],
            ['wishlist', 'Wishlist ★'],
            ['discard', 'Salvage / Vendor'],
          ] as Array<[BatchFilterTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilterTab(key)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              filterTab === key
                ? 'bg-zinc-800 text-amber-300 border border-amber-500/40'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Triage List */}
      <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-zinc-800/70 bg-zinc-950/50 p-6 text-center text-xs text-zinc-500">
            Noch keine Items in dieser Ansicht. Drücke ingame <code className="text-zinc-300">Ctrl+Alt+C</code>{' '}
            oder klicke oben auf <strong>Samples laden</strong>.
          </div>
        ) : (
          filtered.map((ev) => {
            const badge = VERDICT_BADGE[ev.verdict];
            const isSelected = ev.item.id === selectedItemId;
            return (
              <div
                key={ev.item.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectItem(ev.item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectItem(ev.item.id);
                  }
                }}
                className={`group flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3 transition ${
                  isSelected
                    ? 'border-amber-500/70 bg-zinc-800/80'
                    : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${badge.classes}`}
                    >
                      {badge.label}
                    </span>
                    <span className="truncate text-xs font-semibold text-zinc-100">
                      {ev.item.name !== ev.item.baseType
                        ? `${ev.item.name} (${ev.item.baseType})`
                        : ev.item.baseType}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      ilvl {ev.item.itemLevel ?? '?'} &bull; {ev.item.rarity}
                    </span>
                    {ev.wishlistMatch.totalTargetCount > 0 && (
                      <span className="inline-flex items-center gap-0.5 rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                        <Sparkles className="h-2.5 w-2.5" />
                        Wishlist {ev.wishlistMatch.totalTargetCount}
                      </span>
                    )}
                    {ev.filterMatch && (
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                          ev.filterMatch.category === 'chance_base'
                            ? 'border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-300'
                            : ev.filterMatch.matched
                              ? 'border-sky-500/40 bg-sky-500/10 text-sky-300'
                              : 'border-zinc-700 bg-zinc-900 text-zinc-500'
                        }`}
                      >
                        {ev.filterMatch.badge}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-zinc-400">{ev.oneLineReason}</p>
                  <div className="flex flex-wrap gap-2 text-[11px] text-zinc-500">
                    {ev.verdict === 'currency_keep' ? (
                      <span>
                        {ev.item.stackSize ? `Stack: ${ev.item.stackSize}x` : 'Currency / Material'}
                      </span>
                    ) : (
                      <span>
                        P {ev.audit.prefixCount}/{ev.audit.maxPrefixes} &bull; S{' '}
                        {ev.audit.suffixCount}/{ev.audit.maxSuffixes}
                      </span>
                    )}
                    <span>&bull; {ev.perspective}</span>
                    {!ev.item.hasAdvancedCopy && (ev.item.rarity === 'Magic' || ev.item.rarity === 'Rare') && (
                      <span className="text-amber-400">&bull; Ctrl+C Fallback (Alt fehlt)</span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Item entfernen"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveItem(ev.item.id);
                  }}
                  className="rounded p-1 text-zinc-500 opacity-70 hover:bg-zinc-800 hover:text-red-300 group-hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
