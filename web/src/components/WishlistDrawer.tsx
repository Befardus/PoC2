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
import { buildGuideToWishlistPrompt } from '../export/geminiPromptBuilder';
import {
  exportWishlistJson,
  importDotBuildJson,
  importPob2Code,
  importWishlistJson,
  sanitizeWishlistDraft,
} from '../parser/buildImporters';
import type { BuildWishlist, EquipSlot, SlotStatus } from '../types/poe2';

interface WishlistDrawerProps {
  open: boolean;
  wishlist: BuildWishlist;
  onClose: () => void;
  onSaveWishlist: (updated: BuildWishlist) => void;
  onAddImportedWishlist: (imported: BuildWishlist) => void;
}

export function WishlistDrawer({
  open,
  wishlist,
  onClose,
  onSaveWishlist,
  onAddImportedWishlist,
}: WishlistDrawerProps) {
  const [draft, setDraft] = useState<BuildWishlist>(wishlist);
  const [activeSlot, setActiveSlot] = useState<EquipSlot>('weapon1');
  const [importMode, setImportMode] = useState<'none' | 'pob2' | 'json' | 'guide'>('none');
  const [importInput, setImportInput] = useState('');
  const [guideUrl, setGuideUrl] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [newChanceBase, setNewChanceBase] = useState('');
  const [newChanceUnique, setNewChanceUnique] = useState('');
  const [guideCopied, setGuideCopied] = useState(false);

  if (!open) return null;

  const slotRule = draft.slots[activeSlot];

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

  const handlePob2Import = async () => {
    setImportError(null);
    setImportSuccess(null);
    try {
      const imported = await importPob2Code(importInput);
      onAddImportedWishlist(imported);
      setDraft(imported);
      setImportSuccess(`PoB2-Build "${imported.name}" importiert!`);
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
      const imported = importWishlistJson(importInput);
      onAddImportedWishlist(imported);
      setDraft(imported);
      setImportSuccess(`Wishlist "${imported.name}" importiert!`);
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
      if (file.size > 512 * 1024) {
        throw new Error('Datei zu groß (max. 512 KB erlaubt).');
      }
      const text = await file.text();
      const imported = importDotBuildJson(text);
      onAddImportedWishlist(imported);
      setDraft(imported);
      const populatedSlots = Object.values(imported.slots).filter(
        (s) =>
          s.status === 'locked_unique' ||
          s.targetBases.length > 0 ||
          s.mustHaveMods.length > 0,
      ).length;
      setImportSuccess(
        `.build-Datei "${imported.name}" importiert (${populatedSlots} Slots übernommen)!`,
      );
    } catch (err) {
      setImportError(err instanceof Error ? err.message : '.build-Import fehlgeschlagen.');
    }
  };

  const handleExportJson = () => {
    const json = exportWishlistJson(draft);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draft.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.wishlist.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyGuidePrompt = async () => {
    const prompt = buildGuideToWishlistPrompt(guideUrl);
    await navigator.clipboard.writeText(prompt);
    setGuideCopied(true);
    setTimeout(() => setGuideCopied(false), 2500);
  };

  const handleAddChanceBase = () => {
    if (!newChanceBase.trim() || !newChanceUnique.trim()) return;
    setDraft((prev) => ({
      ...prev,
      chanceBases: [
        ...prev.chanceBases,
        {
          id: `cb-${Date.now()}`,
          baseType: newChanceBase.trim(),
          targetUnique: newChanceUnique.trim(),
          enabled: true,
        },
      ],
    }));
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
                  onChange={(e) => void handleDotBuildUpload(e.target.files?.[0])}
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

          {/* Wishlist Metadata */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Wishlist Name</label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Archetyp / Build</label>
              <input
                type="text"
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
                    onClick={() => setActiveSlot(s.id)}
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
                    value={slotRule.lockedUniqueName ?? ''}
                    onChange={(e) => updateSlot({ lockedUniqueName: e.target.value })}
                    placeholder="z. B. Atziri's Disdain"
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">
                  Ziel-Bases (kommagetrennt, leer = alle passenden)
                </label>
                <input
                  type="text"
                  value={slotRule.targetBases.join(', ')}
                  onChange={(e) =>
                    updateSlot({
                      targetBases: e.target.value
                        .split(',')
                        .map((x) => x.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="z. B. Withered Wand, Breach Ring"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">
                  Must-Have Mods (kommagetrennt)
                </label>
                <input
                  type="text"
                  value={slotRule.mustHaveMods.join(', ')}
                  onChange={(e) =>
                    updateSlot({
                      mustHaveMods: e.target.value
                        .split(',')
                        .map((x) => x.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">
                  Nice-to-Have Mods (kommagetrennt)
                </label>
                <input
                  type="text"
                  value={slotRule.niceToHaveMods.join(', ')}
                  onChange={(e) =>
                    updateSlot({
                      niceToHaveMods: e.target.value
                        .split(',')
                        .map((x) => x.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>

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
                value={newChanceBase}
                onChange={(e) => setNewChanceBase(e.target.value)}
                placeholder="Base (z. B. Heavy Belt)"
                className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
              />
              <input
                type="text"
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
        <div className="flex items-center justify-end gap-2 border-t border-zinc-800 px-5 py-3">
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
              onSaveWishlist(sanitizeWishlistDraft(draft));
              onClose();
            }}
            className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
          >
            Wishlist speichern
          </button>
        </div>
      </div>
    </div>
  );
}
