import { useEffect, useMemo, useRef, useState } from 'react';
import { CurrencyTicker } from './components/CurrencyTicker';
import { ItemInspector } from './components/ItemInspector';
import { QuickGuideModal, type QuickGuideTab } from './components/QuickGuideModal';
import { StashBatchPanel } from './components/StashBatchPanel';
import { TopControlBar } from './components/TopControlBar';
import { WishlistDrawer } from './components/WishlistDrawer';
import { SUPPORTED_LEAGUES } from './config/appConfig';
import { PRESET_WISHLISTS, SAMPLE_ITEMS } from './data/presets';
import { evaluateItem } from './engine/evaluator';
import { buildBatchPrompt, buildSingleItemPrompt } from './export/geminiPromptBuilder';
import { isProbablyPoe2ItemText, parseMultipleItems } from './parser/poe2ItemParser';
import {
  parseLootFilter,
  parseStoredLootFilterProfile,
} from './parser/lootFilterParser';
import {
  CompanionClient,
  getStoredSessionToken,
  type CompanionConnectionStatus,
} from './services/companionClient';
import { fetchPublicCurrencyPrices } from './services/publicPricesClient';
import type {
  BuildWishlist,
  CurrencyPriceSnapshot,
  ImportedLootFilterProfile,
  ParsedItem,
  PlayMode,
  ProgressionStageId,
} from './types/poe2';
import { isSafePoe2ClipboardText, safeJsonParse } from './utils/security';

const CUSTOM_WISHLISTS_KEY = 'poe2_custom_wishlists_v1';
const SETTINGS_KEY = 'poe2_analyst_settings_v1';
const CUSTOM_FILTER_KEY = 'poe2_custom_filter_profile_v1';

export function App() {
  const [stage, setStage] = useState<ProgressionStageId>('lategame_mapping');
  const [playMode, setPlayMode] = useState<PlayMode>('trade');
  const [customFilter, setCustomFilter] = useState<ImportedLootFilterProfile | null>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_FILTER_KEY);
      return raw ? parseStoredLootFilterProfile(raw) : null;
    } catch {
      return null;
    }
  });
  const [filterError, setFilterError] = useState<string | null>(null);
  const [customWishlists, setCustomWishlists] = useState<BuildWishlist[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_WISHLISTS_KEY);
      if (!raw) return [];
      const parsed = safeJsonParse(raw);
      return Array.isArray(parsed) ? (parsed as BuildWishlist[]) : [];
    } catch {
      return [];
    }
  });
  const [activeWishlistId, setActiveWishlistId] = useState<string>('market-only');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideTab, setGuideTab] = useState<QuickGuideTab>('quickstart');

  const [items, setItems] = useState<ParsedItem[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const [companionStatus, setCompanionStatus] = useState<CompanionConnectionStatus>('disconnected');
  const [companionError, setCompanionError] = useState<string | null>(null);
  const [watcherPaused, setWatcherPaused] = useState(false);
  const [initialToken] = useState<string>(() => getStoredSessionToken());

  // Security Fix #5: Strictly in-memory opt-in toggle — NEVER persisted to localStorage
  const [focusAutoRead, setFocusAutoRead] = useState(false);

  const [league, setLeague] = useState<string>(SUPPORTED_LEAGUES[0]);
  const [prices, setPrices] = useState<CurrencyPriceSnapshot | null>(null);
  const [priceSource, setPriceSource] = useState<'cloud' | 'companion' | null>(null);
  const [pricesLoading, setPricesLoading] = useState(false);
  const [pricesError, setPricesError] = useState<string | null>(null);
  const [includePricesInPrompt, setIncludePricesInPrompt] = useState(true);

  const [singleCopied, setSingleCopied] = useState(false);
  const [batchCopied, setBatchCopied] = useState(false);
  const [liveToast, setLiveToast] = useState<string | null>(null);

  const clientRef = useRef<CompanionClient | null>(null);
  const itemsRef = useRef<ParsedItem[]>(items);
  itemsRef.current = items;
  const companionStatusRef = useRef<CompanionConnectionStatus>(companionStatus);
  companionStatusRef.current = companionStatus;
  const lastFocusReadAtRef = useRef<number>(0);
  const toastTimerRef = useRef<number | null>(null);

  // Restore saved stage/mode/wishlist preference
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const saved = safeJsonParse(raw) as {
        stage?: ProgressionStageId;
        playMode?: PlayMode;
        activeWishlistId?: string;
        league?: string;
      };
      if (saved.stage) setStage(saved.stage);
      if (saved.playMode) setPlayMode(saved.playMode);
      if (saved.activeWishlistId && saved.activeWishlistId !== 'ed-lich-1.0') {
        setActiveWishlistId(saved.activeWishlistId);
      }
      if (saved.league) {
        const matchedLeague = SUPPORTED_LEAGUES.find(
          (l) => l.toLowerCase() === saved.league?.trim().toLowerCase(),
        );
        if (matchedLeague) setLeague(matchedLeague);
      }
    } catch {
      // Ignore corrupt settings
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({ stage, playMode, activeWishlistId, league }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [stage, playMode, activeWishlistId, league]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_WISHLISTS_KEY, JSON.stringify(customWishlists));
    } catch {
      // Ignore storage quota errors
    }
  }, [customWishlists]);

  useEffect(() => {
    try {
      if (customFilter) {
        localStorage.setItem(CUSTOM_FILTER_KEY, JSON.stringify(customFilter));
      } else {
        localStorage.removeItem(CUSTOM_FILTER_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [customFilter]);

  const showLiveToast = (message: string) => {
    setLiveToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setLiveToast(null);
    }, 3000);
  };

  const addRawItems = (rawText: string, source: 'paste' | 'companion' | 'sample'): number => {
    const parsed = parseMultipleItems(rawText, source);
    if (parsed.length === 0) return 0;

    const existingFingerprints = new Set(itemsRef.current.map((i) => i.fingerprint));
    const uniqueNew = parsed.filter((p) => !existingFingerprints.has(p.fingerprint));
    if (uniqueNew.length === 0) {
      if (source === 'companion') {
        const existing = itemsRef.current.find((i) => i.fingerprint === parsed[0]?.fingerprint);
        if (existing) {
          setSelectedItemId(existing.id);
          showLiveToast(`Bereits im Batch: ${existing.baseType}`);
        }
      }
      return 0;
    }

    const nextItems = [...uniqueNew, ...itemsRef.current];
    itemsRef.current = nextItems;
    setItems(nextItems);
    setSelectedItemId(uniqueNew[0]!.id);

    if (source === 'companion') {
      showLiveToast(`Live erfasst: ${uniqueNew[0]!.name} (ilvl ${uniqueNew[0]!.itemLevel ?? '?'})`);
    }
    return uniqueNew.length;
  };

  // Global window paste listener (works anywhere without clicking an input field)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const activeTag = document.activeElement?.tagName.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea') {
        return;
      }
      const text = e.clipboardData?.getData('text/plain') ?? '';
      if (isSafePoe2ClipboardText(text) && isProbablyPoe2ItemText(text)) {
        e.preventDefault();
        addRawItems(text, 'paste');
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  // Optional Browser Focus-Auto-Read (opt-in, strictly in-memory, 500ms debounce)
  useEffect(() => {
    if (!focusAutoRead) return;

    const handleFocus = async () => {
      if (document.visibilityState !== 'visible') return;
      if (companionStatusRef.current === 'connected') return;

      const now = Date.now();
      if (now - lastFocusReadAtRef.current < 500) return;
      lastFocusReadAtRef.current = now;

      if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
        setFocusAutoRead(false);
        return;
      }

      // Check Permissions API first so browsers that remain on 'prompt' (e.g. Firefox/Safari)
      // don't spam native paste popups on every Alt+Tab.
      try {
        if (navigator.permissions?.query) {
          const perm = await navigator.permissions.query({
            name: 'clipboard-read' as PermissionName,
          });
          if (perm.state !== 'granted') {
            setFocusAutoRead(false);
            showLiveToast(
              'Fokus-Auto-Read deaktiviert (Browser erfordert erneute Freigabe) — nutze Ctrl+V oder Companion.',
            );
            return;
          }
        }
      } catch {
        // Browsers without clipboard-read PermissionDescriptor proceed to readText catch block
      }

      try {
        const text = await navigator.clipboard.readText();
        if (isSafePoe2ClipboardText(text)) {
          const added = addRawItems(text, 'paste');
          if (added > 0) {
            showLiveToast(`Fokus-Auto-Read: ${added} Item(s) übernommen.`);
          }
        }
      } catch {
        setFocusAutoRead(false);
        showLiveToast(
          'Browser blockiert Fokus-Auto-Read (z. B. Firefox/Safari) — nutze Ctrl+V oder den Windows-Companion.',
        );
      }
    };

    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [focusAutoRead]);

  // Initialize Companion WebSocket client
  useEffect(() => {
    const client = new CompanionClient({
      onStatusChange: (status, err) => {
        setCompanionStatus(status);
        setCompanionError(err ?? null);
      },
      onWatcherStateChange: (paused) => setWatcherPaused(paused),
      onClipboardItem: (rawText) => {
        addRawItems(rawText, 'companion');
      },
    });
    clientRef.current = client;
    if (initialToken) {
      client.connect(initialToken);
    }
    return () => client.disconnect();
  }, [initialToken]);

  const allWishlists = useMemo(
    () => [...PRESET_WISHLISTS, ...customWishlists],
    [customWishlists],
  );

  const activeWishlist = useMemo(
    () => allWishlists.find((w) => w.id === activeWishlistId) ?? PRESET_WISHLISTS[0]!,
    [allWishlists, activeWishlistId],
  );

  const evaluations = useMemo(
    () =>
      items.map((item) =>
        evaluateItem(item, { stage, playMode, wishlist: activeWishlist, customFilter, prices }),
      ),
    [items, stage, playMode, activeWishlist, customFilter, prices],
  );

  const selectedEvaluation = useMemo(
    () => evaluations.find((e) => e.item.id === selectedItemId) ?? evaluations[0] ?? null,
    [evaluations, selectedItemId],
  );

  const activePricesForPrompt = includePricesInPrompt ? prices : null;

  const singlePromptPreview = useMemo(() => {
    if (!selectedEvaluation) return '';
    return buildSingleItemPrompt(
      selectedEvaluation,
      { stage, playMode, wishlist: activeWishlist, customFilter },
      activePricesForPrompt,
    );
  }, [selectedEvaluation, stage, playMode, activeWishlist, customFilter, activePricesForPrompt]);

  const handleCopySinglePrompt = async () => {
    if (!singlePromptPreview) return;
    await navigator.clipboard.writeText(singlePromptPreview);
    setSingleCopied(true);
    setTimeout(() => setSingleCopied(false), 2000);
  };

  const handleCopyBatchPrompt = async () => {
    if (evaluations.length === 0) return;
    const prompt = buildBatchPrompt(
      evaluations,
      { stage, playMode, wishlist: activeWishlist, customFilter },
      activePricesForPrompt,
    );
    await navigator.clipboard.writeText(prompt);
    setBatchCopied(true);
    setTimeout(() => setBatchCopied(false), 2000);
  };

  const handleUploadLootFilter = async (file: File | undefined) => {
    if (!file) return;
    setFilterError(null);
    try {
      if (file.size > 2 * 1024 * 1024) {
        throw new Error('Die .filter-Datei überschreitet das Limit von 2 MB.');
      }
      const text = await file.text();
      const parsed = parseLootFilter(text, file.name);
      setCustomFilter(parsed);
      setStage('custom_filter');
      showLiveToast(`Lootfilter "${parsed.fileName}" geladen (${parsed.stats.totalRules} Regeln).`);
    } catch (err) {
      setFilterError(err instanceof Error ? err.message : '.filter-Datei konnte nicht gelesen werden.');
    }
  };

  const handleToggleFocusAutoRead = async () => {
    if (focusAutoRead) {
      setFocusAutoRead(false);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      showLiveToast('Dieses Browser-Fenster unterstützt kein automatisches Clipboard-Lesen (nutze Ctrl+V).');
      return;
    }

    try {
      // Trigger permission prompt cleanly inside user gesture + debounce subsequent dialog-close focus event
      lastFocusReadAtRef.current = Date.now();
      const text = await navigator.clipboard.readText();
      lastFocusReadAtRef.current = Date.now();
      setFocusAutoRead(true);

      if (isSafePoe2ClipboardText(text)) {
        const added = addRawItems(text, 'paste');
        showLiveToast(
          added > 0
            ? `Fokus-Auto-Read aktiviert (${added} Item übernommen).`
            : 'Fokus-Auto-Read aktiviert — wechsle per Alt+Tab zurück, um PoE2-Items automatisch einzulesen.',
        );
      } else {
        showLiveToast('Fokus-Auto-Read aktiviert (nur PoE2-Items werden übernommen).');
      }
    } catch {
      setFocusAutoRead(false);
      showLiveToast(
        'Clipboard-Zugriff abgelehnt oder blockiert — nutze Ctrl+V oder den Windows-Companion.',
      );
    }
  };

  const handleRefreshPrices = async () => {
    setPricesLoading(true);
    setPricesError(null);
    const isLocalOrigin =
      typeof window !== 'undefined' &&
      (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost');

    try {
      if (companionStatus === 'connected' && isLocalOrigin && clientRef.current) {
        const snapshot = await clientRef.current.fetchCurrencyPrices(league);
        setPrices(snapshot);
        setPriceSource('companion');
        return;
      }

      try {
        const snapshot = await fetchPublicCurrencyPrices(league);
        setPrices(snapshot);
        setPriceSource('cloud');
      } catch (publicErr) {
        // Local Vite dev fallback (port 5173 has no /api/prices Pages Function)
        if (companionStatus === 'connected' && clientRef.current) {
          const snapshot = await clientRef.current.fetchCurrencyPrices(league);
          setPrices(snapshot);
          setPriceSource('companion');
          return;
        }
        throw publicErr;
      }
    } catch (err) {
      setPricesError(err instanceof Error ? err.message : 'Fehler beim Laden der Kurse.');
    } finally {
      setPricesLoading(false);
    }
  };

  const handleOpenQuickGuide = (tab: QuickGuideTab = 'quickstart') => {
    setGuideTab(tab);
    setGuideOpen(true);
  };

  const handleLoadSamples = () => {
    const combined = SAMPLE_ITEMS.map((s) => s.text).join('\n\n');
    const added = addRawItems(combined, 'sample');
    showLiveToast(
      added > 0
        ? `${added} Beispiel-Items geladen.`
        : 'Beispiel-Items sind bereits im Batch.',
    );
  };

  const handleSaveWishlist = (updated: BuildWishlist) => {
    if (updated.isPreset) {
      const cloned: BuildWishlist = {
        ...updated,
        id: `custom_${Date.now()}`,
        name: `${updated.name} (Custom)`,
        isPreset: false,
      };
      setCustomWishlists((prev) => [...prev, cloned]);
      setActiveWishlistId(cloned.id);
    } else {
      setCustomWishlists((prev) => {
        const exists = prev.some((w) => w.id === updated.id);
        return exists
          ? prev.map((w) => (w.id === updated.id ? updated : w))
          : [...prev, updated];
      });
      setActiveWishlistId(updated.id);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <TopControlBar
        stage={stage}
        onStageChange={setStage}
        customFilter={customFilter}
        filterError={filterError}
        onUploadLootFilter={(file) => void handleUploadLootFilter(file)}
        onClearLootFilter={() => {
          setCustomFilter(null);
          setFilterError(null);
          if (stage === 'custom_filter') {
            setStage('lategame_mapping');
          }
        }}
        onChangeFilterModStrictness={(strictness) => {
          setCustomFilter((prev) => (prev ? { ...prev, modTierStrictness: strictness } : null));
        }}
        playMode={playMode}
        onPlayModeChange={setPlayMode}
        wishlists={allWishlists}
        activeWishlistId={activeWishlist.id}
        onSelectWishlist={setActiveWishlistId}
        onOpenWishlistDrawer={() => setDrawerOpen(true)}
        companionStatus={companionStatus}
        companionError={companionError}
        watcherPaused={watcherPaused}
        initialToken={initialToken}
        onConnectCompanion={(tok) => clientRef.current?.connect(tok)}
        onDisconnectCompanion={() => clientRef.current?.disconnect()}
        onTogglePause={() => {
          void clientRef.current?.toggleWatcherPause(!watcherPaused);
        }}
        onOpenQuickGuide={handleOpenQuickGuide}
      />

      <CurrencyTicker
        league={league}
        onLeagueChange={setLeague}
        prices={prices}
        priceSource={priceSource}
        loading={pricesLoading}
        error={pricesError}
        includePricesInPrompt={includePricesInPrompt}
        onToggleIncludePrices={setIncludePricesInPrompt}
        onRefresh={() => void handleRefreshPrices()}
      />

      <main className="mx-auto grid max-w-[1600px] grid-cols-1 gap-4 p-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <StashBatchPanel
            evaluations={evaluations}
            selectedItemId={selectedEvaluation?.item.id ?? null}
            onSelectItem={setSelectedItemId}
            onRemoveItem={(id) => {
              const next = itemsRef.current.filter((item) => item.id !== id);
              itemsRef.current = next;
              setItems(next);
            }}
            onClearBatch={() => {
              itemsRef.current = [];
              setItems([]);
              setSelectedItemId(null);
            }}
            onAddRawItems={(txt, src) => addRawItems(txt, src)}
            onCopyBatchPrompt={() => void handleCopyBatchPrompt()}
            batchCopied={batchCopied}
            focusAutoRead={focusAutoRead}
            onToggleFocusAutoRead={() => void handleToggleFocusAutoRead()}
            companionStatus={companionStatus}
          />
        </div>

        <div className="lg:col-span-7">
          <ItemInspector
            evaluation={selectedEvaluation}
            promptPreview={singlePromptPreview}
            onCopySinglePrompt={() => void handleCopySinglePrompt()}
            singleCopied={singleCopied}
            onLoadSamples={handleLoadSamples}
            onOpenQuickGuide={handleOpenQuickGuide}
          />
        </div>
      </main>

      <QuickGuideModal
        open={guideOpen}
        initialTab={guideTab}
        onClose={() => setGuideOpen(false)}
        onLoadSamples={handleLoadSamples}
      />

      <WishlistDrawer
        key={activeWishlist.id + String(drawerOpen)}
        open={drawerOpen}
        wishlist={activeWishlist}
        onClose={() => setDrawerOpen(false)}
        onSaveWishlist={handleSaveWishlist}
        onAddImportedWishlist={(imp) => {
          setCustomWishlists((prev) => [...prev, imp]);
          setActiveWishlistId(imp.id);
        }}
      />

      {liveToast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 rounded-xl border border-emerald-500/50 bg-zinc-900/95 px-4 py-2.5 text-xs font-medium text-emerald-200 shadow-2xl backdrop-blur"
        >
          {liveToast}
        </div>
      )}
    </div>
  );
}

export default App;
