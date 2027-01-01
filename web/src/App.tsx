import { useEffect, useMemo, useRef, useState } from 'react';
import { CurrencyTicker } from './components/CurrencyTicker';
import { ItemInspector } from './components/ItemInspector';
import { QuickGuideModal, type QuickGuideTab } from './components/QuickGuideModal';
import { StashBatchPanel } from './components/StashBatchPanel';
import { TopControlBar } from './components/TopControlBar';
import { WishlistDrawer } from './components/WishlistDrawer';
import { CRAFTING_ROI_CATEGORIES_BY_STAGE, SUPPORTED_LEAGUES } from './config/appConfig';
import { PRESET_WISHLISTS, PRESET_WISHLIST_MARKET, PROGRESSION_STAGE_ORDER, SAMPLE_ITEMS } from './data/presets';
import { evaluateItem, mapUniqueItemClassToCategory } from './engine/evaluator';
import {
  MAX_PINNED_CURRENCIES,
  buildBatchPrompt,
  buildReverseCraftPrompt,
  buildSingleItemPrompt,
  parseStoredPinnedCurrencies,
} from './export/geminiPromptBuilder';
import { MAX_CUSTOM_WISHLISTS, parseStoredWishlists } from './parser/buildImporters';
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
  AnyPriceCategoryId,
  BaseProgressionStageId,
  BuildWishlist,
  CurrencyPriceSnapshot,
  CurrencyPromptMode,
  CurrencyRate,
  ImportedLootFilterProfile,
  InspectorMode,
  ParsedItem,
  PlayMode,
  PriceCatalog,
  PriceCategoryId,
  ProgressionStageId,
  UniquePriceCategoryId,
} from './types/poe2';
import { isSafePoe2ClipboardText, safeJsonParse, sanitizeGameString } from './utils/security';

const CUSTOM_WISHLISTS_KEY = 'poe2_custom_wishlists_v1';
const SETTINGS_KEY = 'poe2_analyst_settings_v1';
const CUSTOM_FILTER_KEY = 'poe2_custom_filter_profile_v1';
const PINNED_CURRENCIES_KEY = 'poe2_pinned_currencies_v1';

function readInitialSettings(): {
  stage: ProgressionStageId;
  playMode: PlayMode;
  activeWishlistId: string;
  league: string;
} {
  const defaults: {
    stage: ProgressionStageId;
    playMode: PlayMode;
    activeWishlistId: string;
    league: string;
  } = {
    stage: 'lategame_mapping',
    playMode: 'trade',
    activeWishlistId: 'market-only',
    league: SUPPORTED_LEAGUES[0],
  };

  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    const saved = safeJsonParse(raw) as {
      stage?: unknown;
      playMode?: unknown;
      activeWishlistId?: unknown;
      league?: unknown;
    };
    if (
      typeof saved.stage === 'string' &&
      (saved.stage === 'custom_filter' ||
        (PROGRESSION_STAGE_ORDER as readonly string[]).includes(saved.stage))
    ) {
      defaults.stage = saved.stage as ProgressionStageId;
    }
    if (saved.playMode === 'trade' || saved.playMode === 'ssf') {
      defaults.playMode = saved.playMode;
    }
    if (
      typeof saved.activeWishlistId === 'string' &&
      saved.activeWishlistId.length > 0 &&
      saved.activeWishlistId.length <= 64 &&
      saved.activeWishlistId !== 'ed-lich-1.0'
    ) {
      defaults.activeWishlistId = sanitizeGameString(saved.activeWishlistId, 64);
    }
    if (typeof saved.league === 'string') {
      const matchedLeague = SUPPORTED_LEAGUES.find(
        (l) => l.toLowerCase() === saved.league?.toString().trim().toLowerCase(),
      );
      if (matchedLeague) defaults.league = matchedLeague;
    }
  } catch {
    // Ignore corrupt settings
  }

  return defaults;
}

export function App() {
  const [initialSettings] = useState(readInitialSettings);
  const [stage, setStage] = useState<ProgressionStageId>(initialSettings.stage);
  const [playMode, setPlayMode] = useState<PlayMode>(initialSettings.playMode);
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
      return raw ? parseStoredWishlists(raw) : [];
    } catch {
      return [];
    }
  });
  const [activeWishlistId, setActiveWishlistId] = useState<string>(initialSettings.activeWishlistId);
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

  const [league, setLeague] = useState<string>(initialSettings.league);
  const [activePriceCategory, setActivePriceCategory] = useState<PriceCategoryId>('Currency');
  const [pricesByCategory, setPricesByCategory] = useState<PriceCatalog>({});
  const [uniquePricesByCategory, setUniquePricesByCategory] = useState<
    Partial<Record<UniquePriceCategoryId, CurrencyPriceSnapshot>>
  >({});
  const [priceSource, setPriceSource] = useState<'cloud' | 'companion' | null>(null);
  const [pricesLoading, setPricesLoading] = useState(false);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [pricesError, setPricesError] = useState<string | null>(null);
  const [includePricesInPrompt, setIncludePricesInPrompt] = useState(true);
  const [initialPinnedState] = useState(() => {
    try {
      const raw = localStorage.getItem(PINNED_CURRENCIES_KEY);
      return raw ? parseStoredPinnedCurrencies(raw) : { mode: 'auto' as const, names: [] };
    } catch {
      return { mode: 'auto' as const, names: [] };
    }
  });
  const [currencyPromptMode, setCurrencyPromptMode] = useState<CurrencyPromptMode>(
    initialPinnedState.mode,
  );
  const [pinnedCurrencyNames, setPinnedCurrencyNames] = useState<string[]>(
    initialPinnedState.names,
  );

  const [singleCopied, setSingleCopied] = useState(false);
  const [rapidCopied, setRapidCopied] = useState(false);
  const [batchCopied, setBatchCopied] = useState(false);
  const [inspectorMode, setInspectorMode] = useState<InspectorMode>('triage');
  const [liveToast, setLiveToast] = useState<string | null>(null);

  const clientRef = useRef<CompanionClient | null>(null);
  const itemsRef = useRef<ParsedItem[]>(items);
  const companionStatusRef = useRef<CompanionConnectionStatus>(companionStatus);
  const lastFocusReadAtRef = useRef<number>(0);
  const toastTimerRef = useRef<number | null>(null);
  const refreshRequestIdRef = useRef<number>(0);
  const categoryRequestIdRef = useRef<number>(0);
  const uniquePriceRequestIdRef = useRef<number>(0);
  const uniqueFetchedCategoriesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    companionStatusRef.current = companionStatus;
  }, [companionStatus]);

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

  useEffect(() => {
    try {
      localStorage.setItem(
        PINNED_CURRENCIES_KEY,
        JSON.stringify({ mode: currencyPromptMode, names: pinnedCurrencyNames }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [currencyPromptMode, pinnedCurrencyNames]);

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

  const loadedCategoryCount = useMemo(
    () => Object.values(pricesByCategory).filter((s) => Boolean(s && s.rates.length > 0)).length,
    [pricesByCategory],
  );

  const mergedPricesForEvaluator = useMemo<CurrencyPriceSnapshot | null>(() => {
    const entries = Object.entries(pricesByCategory) as Array<[PriceCategoryId, CurrencyPriceSnapshot | undefined]>;
    const valid = entries.filter((e): e is [PriceCategoryId, CurrencyPriceSnapshot] => Boolean(e[1] && e[1].rates.length > 0));
    if (valid.length === 0) return null;

    // Order 'Currency' first so core orbs take precedence on any name collision
    valid.sort(([a], [b]) => (a === 'Currency' ? -1 : b === 'Currency' ? 1 : 0));

    const seen = new Set<string>();
    const mergedRates: CurrencyRate[] = [];
    let latestFetchedAt = 0;
    let snapshotLeague = league;
    for (const [, snap] of valid) {
      snapshotLeague = snap.league;
      latestFetchedAt = Math.max(latestFetchedAt, snap.fetchedAt);
      for (const r of snap.rates) {
        const key = r.name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        mergedRates.push(r);
      }
    }
    return {
      league: snapshotLeague,
      fetchedAt: latestFetchedAt,
      rates: mergedRates,
    };
  }, [pricesByCategory, league]);

  const mergedUniquePricesForEvaluator = useMemo<CurrencyPriceSnapshot | null>(() => {
    const entries = Object.values(uniquePricesByCategory).filter(
      (snap): snap is CurrencyPriceSnapshot => Boolean(snap && snap.rates.length > 0),
    );
    if (entries.length === 0) return null;
    const seen = new Set<string>();
    const mergedRates: CurrencyRate[] = [];
    let latestFetchedAt = 0;
    let snapshotLeague = league;
    for (const snap of entries) {
      snapshotLeague = snap.league;
      latestFetchedAt = Math.max(latestFetchedAt, snap.fetchedAt);
      for (const r of snap.rates) {
        const key = r.name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        mergedRates.push(r);
      }
    }
    return {
      league: snapshotLeague,
      fetchedAt: latestFetchedAt,
      rates: mergedRates,
    };
  }, [uniquePricesByCategory, league]);

  const evaluations = useMemo(
    () =>
      items.map((item) =>
        evaluateItem(item, {
          stage,
          playMode,
          wishlist: activeWishlist,
          customFilter,
          prices: mergedPricesForEvaluator,
          uniquePrices: mergedUniquePricesForEvaluator,
        }),
      ),
    [
      items,
      stage,
      playMode,
      activeWishlist,
      customFilter,
      mergedPricesForEvaluator,
      mergedUniquePricesForEvaluator,
    ],
  );

  const selectedEvaluation = useMemo(
    () => evaluations.find((e) => e.item.id === selectedItemId) ?? evaluations[0] ?? null,
    [evaluations, selectedItemId],
  );

  const [prevInspectorKey, setPrevInspectorKey] = useState<string>(
    `${selectedEvaluation?.item.id ?? ''}:${Boolean(selectedEvaluation?.item.listedPrice)}`,
  );
  const inspectorKey = `${selectedEvaluation?.item.id ?? ''}:${Boolean(selectedEvaluation?.item.listedPrice)}`;
  if (prevInspectorKey !== inspectorKey) {
    setPrevInspectorKey(inspectorKey);
    setInspectorMode(selectedEvaluation?.item.listedPrice ? 'reverse_craft' : 'triage');
  }

  const activePricesForPrompt = includePricesInPrompt && loadedCategoryCount > 0 ? pricesByCategory : null;
  const activePinnedForPrompt =
    currencyPromptMode === 'custom' && pinnedCurrencyNames.length > 0
      ? pinnedCurrencyNames
      : undefined;

  const singlePromptPreview = useMemo(() => {
    if (!selectedEvaluation) return '';
    const promptOptions = { style: 'detailed' as const, pinnedCurrencyNames: activePinnedForPrompt };
    if (inspectorMode === 'reverse_craft') {
      return buildReverseCraftPrompt(
        selectedEvaluation,
        { stage, playMode, wishlist: activeWishlist, customFilter },
        activePricesForPrompt,
        promptOptions,
      );
    }
    return buildSingleItemPrompt(
      selectedEvaluation,
      { stage, playMode, wishlist: activeWishlist, customFilter },
      activePricesForPrompt,
      promptOptions,
    );
  }, [
    selectedEvaluation,
    inspectorMode,
    stage,
    playMode,
    activeWishlist,
    customFilter,
    activePricesForPrompt,
    activePinnedForPrompt,
  ]);

  const rapidPromptPreview = useMemo(() => {
    if (!selectedEvaluation) return '';
    const promptOptions = { style: 'rapid_fire' as const, pinnedCurrencyNames: activePinnedForPrompt };
    if (inspectorMode === 'reverse_craft') {
      return buildReverseCraftPrompt(
        selectedEvaluation,
        { stage, playMode, wishlist: activeWishlist, customFilter },
        activePricesForPrompt,
        promptOptions,
      );
    }
    return buildSingleItemPrompt(
      selectedEvaluation,
      { stage, playMode, wishlist: activeWishlist, customFilter },
      activePricesForPrompt,
      promptOptions,
    );
  }, [
    selectedEvaluation,
    inspectorMode,
    stage,
    playMode,
    activeWishlist,
    customFilter,
    activePricesForPrompt,
    activePinnedForPrompt,
  ]);

  const copyTextWithFeedback = async (text: string, onSuccess: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onSuccess();
    } catch {
      showLiveToast(
        'Kopieren in die Zwischenablage fehlgeschlagen (Browser-Berechtigung oder Fokus prüfen).',
      );
    }
  };

  const handleCopySinglePrompt = async () => {
    if (!singlePromptPreview) return;
    await copyTextWithFeedback(singlePromptPreview, () => {
      setSingleCopied(true);
      setTimeout(() => setSingleCopied(false), 2000);
    });
  };

  const handleCopyRapidPrompt = async () => {
    if (!rapidPromptPreview) return;
    await copyTextWithFeedback(rapidPromptPreview, () => {
      setRapidCopied(true);
      setTimeout(() => setRapidCopied(false), 2000);
    });
  };

  const handleCopyBatchPrompt = async () => {
    if (evaluations.length === 0) return;
    const prompt = buildBatchPrompt(
      evaluations,
      { stage, playMode, wishlist: activeWishlist, customFilter },
      activePricesForPrompt,
      { pinnedCurrencyNames: activePinnedForPrompt },
    );
    await copyTextWithFeedback(prompt, () => {
      setBatchCopied(true);
      setTimeout(() => setBatchCopied(false), 2000);
    });
  };

  const handleTogglePinnedCurrency = (currencyName: string) => {
    const clean = sanitizeGameString(currencyName, 60);
    if (!clean) return;
    setPinnedCurrencyNames((prev) => {
      const lower = clean.toLowerCase();
      const exists = prev.some((n) => n.toLowerCase() === lower);
      if (exists) {
        return prev.filter((n) => n.toLowerCase() !== lower);
      }
      if (prev.length >= MAX_PINNED_CURRENCIES) {
        return prev;
      }
      return [...prev, clean];
    });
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

  const fetchSingleCategory = async (
    targetLeague: string,
    category: AnyPriceCategoryId,
  ): Promise<{ snapshot: CurrencyPriceSnapshot; source: 'cloud' | 'companion' }> => {
    const isLocalOrigin =
      typeof window !== 'undefined' &&
      (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost');

    if (companionStatus === 'connected' && isLocalOrigin && clientRef.current) {
      const snapshot = await clientRef.current.fetchCurrencyPrices(targetLeague, category);
      return { snapshot, source: 'companion' };
    }

    try {
      const snapshot = await fetchPublicCurrencyPrices(targetLeague, category);
      return { snapshot, source: 'cloud' };
    } catch (publicErr) {
      // Local Vite dev fallback (port 5173 has no /api/prices Worker)
      if (companionStatus === 'connected' && clientRef.current) {
        const snapshot = await clientRef.current.fetchCurrencyPrices(targetLeague, category);
        return { snapshot, source: 'companion' };
      }
      throw publicErr;
    }
  };

  const handleRefreshPrices = async (targetLeague = league) => {
    const reqId = ++refreshRequestIdRef.current;
    setPricesLoading(true);
    setPricesError(null);
    const effectiveStageId: BaseProgressionStageId =
      stage === 'custom_filter'
        ? (customFilter?.modTierStrictness ?? 'lategame_mapping')
        : stage;
    const categoriesToFetch = Array.from(
      new Set<PriceCategoryId>([
        ...CRAFTING_ROI_CATEGORIES_BY_STAGE[effectiveStageId],
        activePriceCategory,
      ]),
    );

    try {
      const results = await Promise.allSettled(
        categoriesToFetch.map((cat) => fetchSingleCategory(targetLeague, cat)),
      );
      if (refreshRequestIdRef.current !== reqId) return;

      const fetchedCatalog: PriceCatalog = {};
      let successCount = 0;
      let resolvedSource: 'cloud' | 'companion' | null = null;
      let firstError: unknown = null;

      results.forEach((res, idx) => {
        const cat = categoriesToFetch[idx]!;
        if (res.status === 'fulfilled') {
          fetchedCatalog[cat] = res.value.snapshot;
          resolvedSource = res.value.source;
          successCount++;
        } else if (!firstError) {
          firstError = res.reason;
        }
      });

      if (successCount === 0) {
        throw firstError instanceof Error ? firstError : new Error('Fehler beim Laden der Kurse.');
      }

      setPricesByCategory((prev) => ({ ...prev, ...fetchedCatalog }));
      if (resolvedSource) setPriceSource(resolvedSource);
    } catch (err) {
      if (refreshRequestIdRef.current !== reqId) return;
      setPricesError(err instanceof Error ? err.message : 'Fehler beim Laden der Kurse.');
    } finally {
      if (refreshRequestIdRef.current === reqId) {
        setPricesLoading(false);
      }
    }
  };

  const handleCategoryChange = async (nextCategory: PriceCategoryId) => {
    setActivePriceCategory(nextCategory);
    if (loadedCategoryCount === 0 || pricesByCategory[nextCategory]) {
      return;
    }
    const reqId = ++categoryRequestIdRef.current;
    setCategoryLoading(true);
    setPricesError(null);
    try {
      const { snapshot, source } = await fetchSingleCategory(league, nextCategory);
      if (categoryRequestIdRef.current !== reqId) return;
      setPricesByCategory((prev) => ({ ...prev, [nextCategory]: snapshot }));
      setPriceSource(source);
    } catch (err) {
      if (categoryRequestIdRef.current !== reqId) return;
      setPricesError(err instanceof Error ? err.message : `Fehler beim Laden von ${nextCategory}.`);
    } finally {
      if (categoryRequestIdRef.current === reqId) {
        setCategoryLoading(false);
      }
    }
  };

  useEffect(() => {
    const needed = new Set<UniquePriceCategoryId>();
    for (const item of items) {
      if (item.rarity !== 'Unique') continue;
      const cat = mapUniqueItemClassToCategory(item.itemClass);
      if (cat && !uniqueFetchedCategoriesRef.current.has(`${league}::${cat}`)) {
        needed.add(cat);
      }
    }
    if (needed.size === 0) return;

    const reqId = uniquePriceRequestIdRef.current;
    for (const cat of needed) {
      const key = `${league}::${cat}`;
      uniqueFetchedCategoriesRef.current.add(key);
      void (async () => {
        try {
          const { snapshot } = await fetchSingleCategory(league, cat);
          if (uniquePriceRequestIdRef.current !== reqId) return;
          setUniquePricesByCategory((prev) => ({ ...prev, [cat]: snapshot }));
        } catch {
          // Silently ignore unique price lookup failures so triage continues smoothly offline
        }
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, league]);

  const handleLeagueChange = (nextLeague: string) => {
    refreshRequestIdRef.current += 1;
    categoryRequestIdRef.current += 1;
    uniquePriceRequestIdRef.current += 1;
    uniqueFetchedCategoriesRef.current.clear();
    setLeague(nextLeague);
    setPricesByCategory({});
    setUniquePricesByCategory({});
    setPriceSource(null);
    setPricesError(null);
    setPricesLoading(false);
    setCategoryLoading(false);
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
      if (customWishlists.length >= MAX_CUSTOM_WISHLISTS) {
        showLiveToast(
          `Limit erreicht (max. ${MAX_CUSTOM_WISHLISTS} eigene Wishlists) — bitte zuerst eine alte Wishlist löschen.`,
        );
        return;
      }
      const trimmedName = updated.name.trim();
      const savedName =
        trimmedName === PRESET_WISHLIST_MARKET.name
          ? `${trimmedName} (Custom)`
          : trimmedName || 'Custom Build';
      const cloned: BuildWishlist = {
        ...updated,
        id: `custom_${Date.now()}`,
        name: savedName,
        isPreset: false,
      };
      setCustomWishlists((prev) => [...prev, cloned]);
      setActiveWishlistId(cloned.id);
      showLiveToast(`Wishlist "${savedName}" gespeichert.`);
    } else {
      const savedName = updated.name.trim() || 'Custom Build';
      const isReservedPresetId = PRESET_WISHLISTS.some(
        (p) => p.id.toLowerCase() === updated.id.toLowerCase(),
      );
      const safeId = isReservedPresetId ? `custom_${Date.now()}` : updated.id;
      const exists = customWishlists.some((w) => w.id === safeId);
      if (!exists && customWishlists.length >= MAX_CUSTOM_WISHLISTS) {
        showLiveToast(
          `Limit erreicht (max. ${MAX_CUSTOM_WISHLISTS} eigene Wishlists) — bitte zuerst eine alte Wishlist löschen.`,
        );
        return;
      }
      const normalized: BuildWishlist = { ...updated, id: safeId, name: savedName, isPreset: false };
      setCustomWishlists((prev) =>
        prev.some((w) => w.id === normalized.id)
          ? prev.map((w) => (w.id === normalized.id ? normalized : w))
          : [...prev, normalized],
      );
      setActiveWishlistId(normalized.id);
      showLiveToast(`Wishlist "${savedName}" gespeichert.`);
    }
  };

  const handleDeleteWishlist = (id: string) => {
    if (PRESET_WISHLISTS.some((p) => p.id === id)) return;
    const target = customWishlists.find((w) => w.id === id);
    if (!target) return;
    const remaining = customWishlists.filter((w) => w.id !== id);
    setCustomWishlists(remaining);
    if (activeWishlistId === id) {
      setActiveWishlistId(remaining[0]?.id ?? PRESET_WISHLIST_MARKET.id);
    }
    showLiveToast(`Wishlist "${target.name}" gelöscht.`);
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
        onLeagueChange={handleLeagueChange}
        activeCategory={activePriceCategory}
        onCategoryChange={(cat) => void handleCategoryChange(cat)}
        pricesByCategory={pricesByCategory}
        loadedCategoryCount={loadedCategoryCount}
        priceSource={priceSource}
        loading={pricesLoading}
        categoryLoading={categoryLoading}
        error={pricesError}
        includePricesInPrompt={includePricesInPrompt}
        onToggleIncludePrices={setIncludePricesInPrompt}
        currencyPromptMode={currencyPromptMode}
        onCurrencyPromptModeChange={setCurrencyPromptMode}
        pinnedCurrencyNames={pinnedCurrencyNames}
        onTogglePinnedCurrency={handleTogglePinnedCurrency}
        onClearPinnedCurrencies={() => setPinnedCurrencyNames([])}
        maxPinnedCurrencies={MAX_PINNED_CURRENCIES}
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
            league={league}
            inspectorMode={inspectorMode}
            onInspectorModeChange={setInspectorMode}
            promptPreview={singlePromptPreview}
            rapidPromptPreview={rapidPromptPreview}
            onCopySinglePrompt={() => void handleCopySinglePrompt()}
            singleCopied={singleCopied}
            onCopyRapidPrompt={() => void handleCopyRapidPrompt()}
            rapidCopied={rapidCopied}
            onLoadSamples={handleLoadSamples}
            onOpenQuickGuide={handleOpenQuickGuide}
            onNotify={showLiveToast}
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
        key={drawerOpen ? 'open' : 'closed'}
        open={drawerOpen}
        wishlist={activeWishlist}
        wishlists={allWishlists}
        onClose={() => setDrawerOpen(false)}
        onSelectWishlist={setActiveWishlistId}
        onSaveWishlist={handleSaveWishlist}
        onDeleteWishlist={handleDeleteWishlist}
        onAddImportedWishlist={(imp) => {
          if (customWishlists.length >= MAX_CUSTOM_WISHLISTS) {
            showLiveToast(
              `Limit erreicht (max. ${MAX_CUSTOM_WISHLISTS} eigene Wishlists) — bitte zuerst eine alte Wishlist löschen.`,
            );
            return;
          }
          setCustomWishlists((prev) => (prev.length >= MAX_CUSTOM_WISHLISTS ? prev : [...prev, imp]));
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
