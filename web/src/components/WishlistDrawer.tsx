import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileUp,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { EQUIP_SLOTS } from '../data/presets';
import {
  SLOT_BASE_SUGGESTIONS,
  SLOT_MOD_SUGGESTIONS,
  getSlotModWarnings,
} from '../data/wishlistSuggestions';
import { buildGuideToWishlistPrompt } from '../export/geminiPromptBuilder';
import {
  MAX_CUSTOM_WISHLISTS,
  exportWishlistJson,
  importDotBuildJson,
  importPob2Code,
  importWishlistJson,
  sanitizeWishlistDraft,
} from '../parser/buildImporters';
import type { BuildWishlist, EquipSlot, SlotStatus } from '../types/poe2';
import { sanitizeGameString } from '../utils/security';
import { TagAutocompleteInput, mergeUniqueTags } from './TagAutocompleteInput';

interface WishlistDrawerProps {
  open: boolean;
  wishlist: BuildWishlist;
  wishlists: BuildWishlist[];
  onClose: () => void;
  onSelectWishlist: (id: string) => void;
  onSaveWishlist: (updated: BuildWishlist) => void;
  onDeleteWishlist: (id: string) => void;
  onAddImportedWishlist: (imported: BuildWishlist) => void;
}

function countPopulatedSlots(w: BuildWishlist): number {
  return Object.values(w.slots).filter(
    (s) =>
      s.status === 'locked_unique' ||
      s.targetBases.length > 0 ||
      s.mustHaveMods.length > 0 ||
      s.niceToHaveMods.length > 0,
  ).length;
}

export function WishlistDrawer({
  open,
  wishlist,
  wishlists,
  onClose,
  onSelectWishlist,
  onSaveWishlist,
  onDeleteWishlist,
  onAddImportedWishlist,
}: WishlistDrawerProps) {
  const [draft, setDraft] = useState<BuildWishlist>(wishlist);
  const [activeSlot, setActiveSlot] = useState<EquipSlot>('weapon1');
  const [targetBasesQuery, setTargetBasesQuery] = useState('');
  const [mustHaveQuery, setMustHaveQuery] = useState('');
  const [niceToHaveQuery, setNiceToHaveQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'none' | 'pob2' | 'json' | 'guide'>('none');
  const [importInput, setImportInput] = useState('');
  const [guideUrl, setGuideUrl] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [newChanceBase, setNewChanceBase] = useState('');
  const [newChanceUnique, setNewChanceUnique] = useState('');
  const [guideCopied, setGuideCopied] = useState(false);

  const clearSlotQueries = () => {
    setTargetBasesQuery('');
    setMustHaveQuery('');
    setNiceToHaveQuery('');
  };

  const [prevWishlistId, setPrevWishlistId] = useState(wishlist.id);
  if (prevWishlistId !== wishlist.id) {
    setPrevWishlistId(wishlist.id);
    setDraft(wishlist);
    clearSlotQueries();
    setConfirmDeleteId(null);
  }

  if (!open) return null;

  const slotRule = draft.slots[activeSlot];

  const flushActiveSlotTexts = (baseDraft: BuildWishlist): BuildWishlist => {
    const current = baseDraft.slots[activeSlot];
    return {
      ...baseDraft,
      slots: {
        ...baseDraft.slots,
        [activeSlot]: {
          ...current,
          targetBases: mergeUniqueTags(current.targetBases, targetBasesQuery.split(',')),
          mustHaveMods: mergeUniqueTags(current.mustHaveMods, mustHaveQuery.split(',')),
          niceToHaveMods: mergeUniqueTags(current.niceToHaveMods, niceToHaveQuery.split(',')),
        },
      },
    };
  };

  const handleSelectSlot = (nextSlot: EquipSlot) => {
    if (nextSlot === activeSlot) return;
    const flushed = flushActiveSlotTexts(draft);
    setDraft(flushed);
    setActiveSlot(nextSlot);
    clearSlotQueries();
  };

  const getDuplicateNameHint = (importedName: string): string => {
    const exists = wishlists.some(
      (w) => !w.isPreset && w.name.trim().toLowerCase() === importedName.trim().toLowerCase(),
    );
    return exists
      ? ' Hinweis: Name existiert bereits — alte Version oben löschen oder diese umbenennen.'
      : '';
  };

  const updateSlot = (patch: Partial<typeof slotRule>) => {
    setDraft((prev) => ({
      ...prev,
      slots: {
        ...prev.slots,
        [activeSlot]: {
          ...prev.slots[activeSlot],
          ...patch,
        },
      },
    }));
  };

  const customWishlistCount = wishlists.filter((w) => !w.isPreset).length;

  const ensureCustomWishlistQuota = () => {
    if (customWishlistCount >= MAX_CUSTOM_WISHLISTS) {
      throw new Error(
        `Limit erreicht (max. ${MAX_CUSTOM_WISHLISTS} eigene Wishlists) — bitte zuerst oben eine alte Wishlist löschen.`,
      );
    }
  };

  const handlePob2Import = async () => {
    setImportError(null);
    setImportSuccess(null);
    try {
      ensureCustomWishlistQuota();
      const imported = await importPob2Code(importInput);
      const dupHint = getDuplicateNameHint(imported.name);
      onAddImportedWishlist(imported);
      setDraft(imported);
      clearSlotQueries();
      setImportSuccess(`PoB2-Build "${imported.name}" importiert!${dupHint}`);
      setImportInput('');
      setImportMode('none');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'PoB2-Import fehlgeschlagen.');
    }
  };

  const handleJsonImport = () => {
    setImportError(null);
    setImportSuccess(null);
    try {
      ensureCustomWishlistQuota();
      const imported = importWishlistJson(importInput);
      const dupHint = getDuplicateNameHint(imported.name);
      onAddImportedWishlist(imported);
      setDraft(imported);
      clearSlotQueries();
      setImportSuccess(`Wishlist "${imported.name}" importiert!${dupHint}`);
      setImportInput('');
      setImportMode('none');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Ungültiges Wishlist-JSON.');
    }
  };

  const handleDotBuildUpload = async (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    setImportSuccess(null);
    try {
      ensureCustomWishlistQuota();
      if (file.size > 512 * 1024) {
        throw new Error('Datei zu groß (max. 512 KB erlaubt).');
      }
      const text = await file.text();
      const imported = importDotBuildJson(text);
      const dupHint = getDuplicateNameHint(imported.name);
      onAddImportedWishlist(imported);
      setDraft(imported);
      clearSlotQueries();
      const populatedSlots = countPopulatedSlots(imported);
      setImportSuccess(
        `.build-Datei "${imported.name}" importiert (${populatedSlots} Slots übernommen)!${dupHint}`,
      );
    } catch (err) {
      setImportError(err instanceof Error ? err.message : '.build-Import fehlgeschlagen.');
    }
  };

  const handleExportJson = () => {
    const finalized = flushActiveSlotTexts(draft);
    const json = exportWishlistJson(finalized);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug =
      finalized.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60) || 'wishlist';
    a.download = `${slug}.wishlist.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyGuidePrompt = async () => {
    const prompt = buildGuideToWishlistPrompt(guideUrl);
    try {
      await navigator.clipboard.writeText(prompt);
      setImportError(null);
      setGuideCopied(true);
      setTimeout(() => setGuideCopied(false), 2500);
    } catch {
      setGuideCopied(false);
      setImportError(
        'Kopieren in die Zwischenablage fehlgeschlagen (Browser-Berechtigung oder Fokus prüfen).',
      );
    }
  };

  const handleAddChanceBase = () => {
    const cleanBase = sanitizeGameString(newChanceBase, 60);
    const cleanUnique = sanitizeGameString(newChanceUnique, 60);
    if (!cleanBase || !cleanUnique) return;
    setDraft((prev) => {
      if (prev.chanceBases.length >= 40) return prev;
      return {
        ...prev,
        chanceBases: [
          ...prev.chanceBases,
          {
            id: `cb-${Date.now()}`,
            baseType: cleanBase,
            targetUnique: cleanUnique,
            enabled: true,
          },
        ],
      };
    });
    setNewChanceBase('');
    setNewChanceUnique('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-3xl flex-col border-l border-zinc-800 bg-zinc-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div>
            <h2 className="text-base font-bold text-zinc-100">
              Item Build Wishlist &amp; Guide Importer
            </h2>
            <p className="text-xs text-zinc-400">
              Alle 11 Equipment-Slots (inkl. Ring 1 &amp; Ring 2), Chance-Base Watchlist, PoB2 &amp; .build Import.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Import Toolbar */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setImportMode(importMode === 'pob2' ? 'none' : 'pob2')}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-amber-500/60"
              >
                <Plus className="h-3.5 w-3.5 text-amber-400" />
                PoB2 Code importieren
              </button>

              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-amber-500/60">
                <FileUp className="h-3.5 w-3.5 text-amber-400" />
                .build (Maxroll/Mobalytics)
                <input
                  type="file"
                  accept=".build,.json"
                  className="hidden"
                  onChange={(e) => {
                    void handleDotBuildUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>

              <button
                type="button"
                onClick={() => setImportMode(importMode === 'guide' ? 'none' : 'guide')}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-amber-500/60"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                Guide-URL &rarr; KI-Prompt
              </button>

              <button
                type="button"
                onClick={() => setImportMode(importMode === 'json' ? 'none' : 'json')}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-amber-500/60"
              >
                Wishlist JSON importieren
              </button>

              <button
                type="button"
                onClick={handleExportJson}
                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-emerald-500/60"
              >
                <Download className="h-3.5 w-3.5 text-emerald-400" />
                Teilen / Export
              </button>
            </div>

            <p className="text-[11px] text-zinc-400">
              <strong className="text-zinc-300">Tipp:</strong> Alle Importe werden rein lokal in deinem
              Browser gespeichert. Falls du zusätzlich den KI-Skill nutzt, hänge deine{' '}
              <code className="text-amber-300">.build</code>-Datei dort am besten ebenfalls als Referenzdatei
              an, um den Skill auf dein Build zuzuschneiden.
            </p>

            {importMode === 'pob2' && (
              <div className="space-y-2 border-t border-zinc-800 pt-2">
                <textarea
                  rows={3}
                  value={importInput}
                  onChange={(e) => setImportInput(e.target.value)}
                  placeholder="PoB2 Export-String (Base64+Zlib) hier einfügen — wird 100% lokal mit Zip-Bomb-Schutz entpackt..."
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-xs text-zinc-200 focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handlePob2Import()}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                >
                  PoB2 Build einlesen
                </button>
              </div>
            )}

            {importMode === 'json' && (
              <div className="space-y-2 border-t border-zinc-800 pt-2">
                <textarea
                  rows={4}
                  value={importInput}
                  onChange={(e) => setImportInput(e.target.value)}
                  placeholder="Wishlist JSON von einem Freund oder einer KI hier einfügen..."
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-xs text-zinc-200 focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleJsonImport}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                >
                  Wishlist JSON laden
                </button>
              </div>
            )}

            {importMode === 'guide' && (
              <div className="space-y-2 border-t border-zinc-800 pt-2">
                <p className="text-[11px] text-zinc-400">
                  Link von Mobalytics/Maxroll eingeben &rarr; Prompt kopieren &rarr; in deine KI-App (z. B. Claude, Gemini, ChatGPT) werfen &rarr;
                  das erzeugte JSON über <em>Wishlist JSON importieren</em> einfügen.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={200}
                    value={guideUrl}
                    onChange={(e) => setGuideUrl(e.target.value)}
                    placeholder="https://mobalytics.gg/poe-2/builds/..."
                    className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyGuidePrompt()}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                  >
                    {guideCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {guideCopied ? 'Kopiert!' : 'Extraktions-Prompt kopieren'}
                  </button>
                </div>
              </div>
            )}

            {importError && <p className="text-xs text-red-400">{importError}</p>}
            {importSuccess && <p className="text-xs text-emerald-400">{importSuccess}</p>}
          </div>

          {/* Saved Wishlists / Builds Manager */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Gespeicherte Wishlists / Builds ({wishlists.length})
              </h3>
              <span className="text-[11px] text-zinc-500">
                Zum Wechseln, Umbenennen oder Löschen auswählen
              </span>
            </div>
            <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
              {wishlists.map((w) => {
                const isSelected = w.id === draft.id;
                const isConfirming = confirmDeleteId === w.id;
                const slotCount = countPopulatedSlots(w);
                return (
                  <div
                    key={w.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                      isSelected
                        ? 'border-amber-500/50 bg-amber-500/10 text-amber-100'
                        : 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectWishlist(w.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span className="truncate font-medium">{w.name}</span>
                      <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
                        {w.isPreset ? 'Preset' : `${slotCount} Slots`}
                      </span>
                      {isSelected && (
                        <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                          Aktiv
                        </span>
                      )}
                    </button>

                    {!w.isPreset && (
                      <div className="flex shrink-0 items-center gap-1">
                        {isConfirming ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteWishlist(w.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-red-500"
                            >
                              Löschen?
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300 hover:bg-zinc-700"
                            >
                              Abbrechen
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Wishlist ${w.name} löschen`}
                            onClick={() => setConfirmDeleteId(w.id)}
                            className="rounded p-1 text-zinc-500 hover:bg-red-500/10 hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Wishlist Metadata */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="wishlist-name" className="mb-1 block text-[11px] text-zinc-400">
                Wishlist Name (umbenennbar)
              </label>
              <input
                id="wishlist-name"
                type="text"
                maxLength={70}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
              {draft.isPreset && (
                <p className="mt-1 text-[10px] text-zinc-500">
                  Preset wird beim Speichern als eigene Kopie angelegt.
                </p>
              )}
            </div>
            <div>
              <label htmlFor="wishlist-archetype" className="mb-1 block text-[11px] text-zinc-400">
                Archetyp / Build
              </label>
              <input
                id="wishlist-archetype"
                type="text"
                maxLength={70}
                value={draft.archetype}
                onChange={(e) => setDraft({ ...draft, archetype: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          {/* 11 Equipment Slots + Weapon2 */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-1 rounded-xl border border-zinc-800 bg-zinc-900/60 p-2">
              {EQUIP_SLOTS.map((s) => {
                const r = draft.slots[s.id];
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectSlot(s.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                      activeSlot === s.id
                        ? 'bg-amber-500/15 text-amber-200 border border-amber-500/40'
                        : 'text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    <span className="truncate">{s.label}</span>
                    <span
                      className={`ml-1 rounded px-1 text-[10px] ${
                        r.status === 'locked_unique'
                          ? 'bg-amber-500/20 text-amber-300'
                          : r.status === 'wanted'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-zinc-800 text-zinc-500'
                      }`}
                    >
                      {r.status === 'locked_unique' ? 'Unique' : r.status === 'wanted' ? 'Gesucht' : 'Fertig'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 md:col-span-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Slot: {EQUIP_SLOTS.find((s) => s.id === activeSlot)?.label}
                </h3>
                <select
                  value={slotRule.status}
                  onChange={(e) => updateSlot({ status: e.target.value as SlotStatus })}
                  className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                >
                  <option value="wanted">Gesucht (Upgrade / Craft)</option>
                  <option value="locked_unique">Locked Unique (nur Market prüfen)</option>
                  <option value="satisfied">Zufrieden / Ignorieren</option>
                </select>
              </div>

              {slotRule.status === 'locked_unique' && (
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">Locked Unique Name</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={slotRule.lockedUniqueName ?? ''}
                    onChange={(e) => updateSlot({ lockedUniqueName: e.target.value })}
                    placeholder="z. B. Atziri's Disdain"
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                  />
                </div>
              )}

              <TagAutocompleteInput
                id="wishlist-target-bases"
                label="Ziel-Bases (Suche & Autocomplete, leer = alle passenden)"
                placeholder="z. B. Withered Wand, Breach Ring..."
                values={slotRule.targetBases}
                onChange={(next) => updateSlot({ targetBases: next })}
                inputValue={targetBasesQuery}
                onInputValueChange={setTargetBasesQuery}
                suggestions={SLOT_BASE_SUGGESTIONS[activeSlot]}
              />

              <TagAutocompleteInput
                id="wishlist-must-have"
                label="Must-Have Mods (Suche & Autocomplete)"
                placeholder="z. B. more Spell Damage, to Level of all..."
                values={slotRule.mustHaveMods}
                onChange={(next) => updateSlot({ mustHaveMods: next })}
                inputValue={mustHaveQuery}
                onInputValueChange={setMustHaveQuery}
                suggestions={SLOT_MOD_SUGGESTIONS[activeSlot]}
                warnings={getSlotModWarnings(activeSlot, [
                  ...slotRule.mustHaveMods,
                  ...slotRule.niceToHaveMods,
                ])}
              />

              <TagAutocompleteInput
                id="wishlist-nice-to-have"
                label="Nice-to-Have Mods (Suche & Autocomplete)"
                placeholder="z. B. Cast Speed, Chaos Resistance..."
                values={slotRule.niceToHaveMods}
                onChange={(next) => updateSlot({ niceToHaveMods: next })}
                inputValue={niceToHaveQuery}
                onInputValueChange={setNiceToHaveQuery}
                suggestions={SLOT_MOD_SUGGESTIONS[activeSlot]}
              />

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">Min ilvl</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={slotRule.minIlvl}
                  onChange={(e) =>
                    updateSlot({ minIlvl: Math.max(1, Math.min(100, Number(e.target.value) || 1)) })
                  }
                  className="w-24 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>
            </div>
          </div>

          {/* Chance-Base Watchlist */}
          <div className="rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/5 p-3 space-y-2.5">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-fuchsia-300">
                Chance-Base Watchlist (Schutz vor versehentlichem Vendorn)
              </h3>
              <p className="text-[11px] text-zinc-400">
                Normale (weiße) Exemplare dieser Bases werden unabhängig vom ilvl immer als{' '}
                <strong className="text-fuchsia-200">CHANCE BASE</strong> markiert.
              </p>
            </div>

            <div className="space-y-1.5">
              {draft.chanceBases.map((cb) => (
                <div
                  key={cb.id}
                  className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/70 px-2.5 py-1.5 text-xs"
                >
                  <label className="flex cursor-pointer items-center gap-2 text-zinc-200">
                    <input
                      type="checkbox"
                      checked={cb.enabled}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          chanceBases: prev.chanceBases.map((x) =>
                            x.id === cb.id ? { ...x, enabled: e.target.checked } : x,
                          ),
                        }))
                      }
                      className="rounded border-zinc-600 bg-zinc-900 text-fuchsia-500"
                    />
                    <span>
                      <strong>{cb.baseType}</strong> &rarr; {cb.targetUnique}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        chanceBases: prev.chanceBases.filter((x) => x.id !== cb.id),
                      }))
                    }
                    className="text-zinc-500 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <input
                type="text"
                maxLength={60}
                value={newChanceBase}
                onChange={(e) => setNewChanceBase(e.target.value)}
                placeholder="Base (z. B. Heavy Belt)"
                className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
              />
              <input
                type="text"
                maxLength={60}
                value={newChanceUnique}
                onChange={(e) => setNewChanceUnique(e.target.value)}
                placeholder="Ziel-Unique (z. B. Headhunter)"
                className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
              />
              <button
                type="button"
                onClick={handleAddChanceBase}
                className="rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/20 px-3 py-1.5 text-xs font-medium text-fuchsia-200 hover:bg-fuchsia-500/30"
              >
                Hinzufügen
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-zinc-800 px-5 py-3">
          <div className="flex items-center gap-2">
            {!draft.isPreset &&
              (confirmDeleteId === draft.id ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteWishlist(draft.id);
                      setConfirmDeleteId(null);
                    }}
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
                  >
                    Wirklich löschen?
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-300"
                  >
                    Abbrechen
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(draft.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Wishlist löschen
                </button>
              ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs text-zinc-300"
            >
              Abbrechen
            </button>
            <button
              type="button"
              onClick={() => {
                const finalized = flushActiveSlotTexts(draft);
                onSaveWishlist(sanitizeWishlistDraft(finalized));
                onClose();
              }}
              className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
            >
              Wishlist speichern
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
