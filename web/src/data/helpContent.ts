export interface TooltipEntry {
  title: string;
  body: string;
}

/**
 * Centralized UI tooltip texts (German v1; structured cleanly for future DE/EN localization).
 */
export const TOOLTIPS = {
  // Top Control Bar
  tradeMode: {
    title: 'Trade-Modus',
    body: 'Bewertet Items primär nach Marktpreis (Verkauf & Profit-Crafting) und schlägt automatisch ~80%-Trade-Suchfilter vor.',
  },
  ssfMode: {
    title: 'SSF-Modus (Solo Self-Found)',
    body: 'Bewertet Items rein nach eigenem Nutzen (Self-Use/Stash), gewichtet deine Wishlist stärker und vermeidet teure Trade-Flips.',
  },
  wishlistSelect: {
    title: 'Aktive Build-Wishlist',
    body: 'Wähle „Market Only“ für allgemeines Profit-Crafting oder ein selbst importiertes Build-Profil, damit passende Upgrades markiert werden.',
  },
  wishlistImport: {
    title: 'Wishlist & Build-Import',
    body: 'Importiere PoB2-Codes, offizielle .build-Dateien oder JSON-Listen — alles bleibt 100 % lokal in deinem Browser gespeichert.',
  },
  companionPill: {
    title: 'Windows Companion (optional)',
    body: 'Erfasst ingame gedrücktes Ctrl+Alt+C automatisch im Hintergrund ohne Alt-Tab. Funktioniert auch komplett ohne Companion per Ctrl+V.',
  },
  watcherPause: {
    title: 'Clipboard-Watcher pausieren',
    body: 'Pausiert die automatische Erfassung kurzzeitig, z. B. wenn du ingame nur einen Handels-Link kopieren möchtest.',
  },
  helpButton: {
    title: 'Anleitung & KI-Skill',
    body: '60-Sekunden-Schnellstart, 1-Klick-Setup für den PoE2-KI-Skill (.zip & Prompt), Companion-Hilfe und Datenschutz-Infos.',
  },
  progressionBar: {
    title: 'Progressionsstufe',
    body: 'Passt Mindest-ilvl, Mod-Tier-Striktheit und Crafting-Budget an deinen Spielfortschritt an — von Act 1–3 bis Pinnacle T15+.',
  },
  customFilter: {
    title: 'Eigener Lootfilter (.filter)',
    body: 'Lade deine lokale .filter-Datei (z. B. von poe2filter.com), um deine echten Craft-Bases, Chance-Bases & Unique-Tiers zu übernehmen.',
  },

  // Currency Ticker
  currencyTicker: {
    title: 'Live poe.ninja Kurse',
    body: 'Aktuelle Tauschkurse für ROI-Rechnungen (Divine vs. Chaos vs. Exalt). Werden 5 Min. gecacht und optional in den KI-Prompt eingebunden.',
  },
  leagueSelect: {
    title: 'PoE2 League',
    body: 'Wähle die passende League, damit die Currency-Kurse und Stack-Werte zu deinem Markt passen.',
  },
  priceCategorySelect: {
    title: 'Material-Kategorie',
    body: 'Filtert die Anzeige nach Material-Art (Orbs, Omens, Desecrate, Forgemarks & Bloodvials, Alloys, Fluxes, Essences, Catalysts, Emotions, Runes, Soul Cores, Idols). Beim Laden werden alle relevanten Crafting-Kategorien für deinen KI-Prompt automatisch im Hintergrund mitgeladen.',
  },
  priceSourceCloud: {
    title: 'Quelle: PoC2 Cloud',
    body: 'Kurse wurden direkt über den sicheren Cloudflare-Edge-Cache geladen (funktioniert ohne lokalen Companion).',
  },
  priceSourceCompanion: {
    title: 'Quelle: Lokaler Companion',
    body: 'Kurse wurden über deinen lokalen Windows-Companion (127.0.0.1) von poe.ninja abgerufen.',
  },
  includePricesInPrompt: {
    title: 'Kurse im KI-Prompt',
    body: 'Hängt die aktuellen Kurse als <currency_rates>-Block an, damit deine KI die Crafting-Kosten automatisch in Chaos/Divine ausrechnet.',
  },
  customCurrencySelection: {
    title: 'Prompt-Kurse (Auto vs. Eigene Auswahl)',
    body: 'Im Auto-Modus wählt PoC2 passende Kurse nach Item-Slot & Stage. Mit „Eigene Auswahl“ kannst du bis zu 20 konkrete Currencies pinnen, die immer im KI-Prompt mitgeliefert werden.',
  },

  // Stash Batch Panel
  focusAutoRead: {
    title: 'Fokus-Auto-Read (Browser-Komfort)',
    body: 'Liest beim Zurückwechseln (Alt+Tab) ins Browserfenster automatisch PoE2-Items aus der Zwischenablage. Startet bei jedem Neuladen AUS; Nicht-PoE2-Texte (Passwörter/Links) werden sofort verworfen und nie gespeichert. Für Hintergrund-Scan ohne Alt-Tab nutze den Windows-Companion.',
  },
  loadSamples: {
    title: 'Beispiel-Items laden',
    body: 'Lädt sofort eine Auswahl echter PoE2-1.0-Items (Staff, Boots, Heavy Belt, Wand, Focus, Jewel) zum Ausprobieren.',
  },
  batchToAi: {
    title: 'Batch-Prompt für KI kopieren',
    body: 'Kopiert alle interessanten Items (Craft, Sell/Self-Use, Chance Base) in einem kompakten Prompt. Vendor-, Salvage- und Currency-Einträge werden automatisch übersprungen.',
  },
  clearBatch: {
    title: 'Batch leeren',
    body: 'Entfernt alle aktuell gescannten Items aus der Arbeitsliste (deine importierten Builds und Lootfilter bleiben erhalten).',
  },
  tabAll: {
    title: 'Alle Items',
    body: 'Zeigt sämtliche aktuell gescannten Items, Currency, Tablets und Waystones.',
  },
  tabChanceBase: {
    title: 'Chance Base Watchlist',
    body: 'Normale (weiße) Bases für teure Uniques (z. B. Heavy Belt → Headhunter). Niemals beim Vendor verkaufen!',
  },
  tabCraft: {
    title: 'Craft Candidates',
    body: 'Gute Roh-Bases, starke Magic/Rare-Ansätze oder Chase-Tablets/Waystones mit klarem Upgrade-Potenzial.',
  },
  tabSellOrSelf: {
    title: 'Sell / Self-Use',
    body: 'Fertige Handels-Items, gute Uniques sowie Tablets/Waystones (Map-Material, das nie verkauft werden sollte).',
  },
  tabWishlist: {
    title: 'Wishlist-Treffer',
    body: 'Items, die auf deine aktuell gewählte Build-Wishlist und deren Must-/Nice-to-Have-Mods passen.',
  },
  tabDiscard: {
    title: 'Salvage / Vendor',
    body: 'Aussortierte Items unter dem aktuellen Stage-Limit: erst an der Salvage Bench (Quality/Sockets), sonst Vendor/Disenchant.',
  },

  // Item Inspector Audit Cards
  auditPrefixes: {
    title: 'Prefixes (0/3)',
    body: 'Normale Items haben max. 3 Prefixe (Jewels & Tablets: max. 2). In PoE2 1.0 ist +Level of Spell Skills auf Wand/Focus/Staff ein Prefix — volle 3/3 ohne +Spell blockieren diesen Mod!',
  },
  auditSuffixes: {
    title: 'Suffixes (0/3)',
    body: 'Normale Items haben max. 3 Suffixe (Jewels & Tablets: max. 2). Typische Suffixe sind Resistenzen, Attribute, Cast/Attack Speed oder +Spell Skills auf Amuletten.',
  },
  auditCrafted: {
    title: '1 Crafted Mod Slot',
    body: 'Max. 1 Crafted Mod gleichzeitig (Essence/Alloy). Regal Orb verbraucht diesen Slot NICHT! Lesser/Normal/Greater Essence = Magic → Rare (fügt 1 Mod hinzu); Perfect Essence & Alloy = Rare (ersetzt 1 zufälligen Mod).',
  },
  auditDesecrated: {
    title: '1 Desecrated Mod Slot',
    body: 'Max. 1 Abyss-Desecration-Slot (Well of Souls). Wenn die Gegenseite schon 3/3 voll ist, trifft der Bone zu 100 % die offene Seite — kein Sinistral/Dextral-Omen nötig! Bei 6/6 vollen Mods überschreibt der Bone zufällig 1 bestehenden Mod.',
  },
  auditForgemark: {
    title: 'Forgemark 1.0 (Varric Bench)',
    body: 'Nur auf nicht-corrupted Rare-Equipment ohne Fractured Mod (One-Shot!). Nur markierte Mods werden Fractured — unmarkierte bleiben craftbar (2–3-Mod-Rare + Chaos-Loop). Base-Forgemarks max. ilvl 64; Upgrading (Sanguar Resin/Thread/Oil, früher Crimson Copper/Leather/Silver) max. ilvl 35. Focus zählt als Armour (Hide/Eldra).',
  },

  // Mod Tiers & Actions
  tierHigh: {
    title: 'Top-Tier Mod (T1–T2)',
    body: 'In PoE2 ist T1 immer die STÄRKSTE Stufe (niedrigere Zahl = besser). T1–T2 sind Endgame-/Trade-taugliche Rolls.',
  },
  tierMid: {
    title: 'Solider Mid-Tier Mod (T3)',
    body: 'Gut für Campaign, Early/Mid-Mapping oder als solider Begleit-Stat im Endgame.',
  },
  tierLow: {
    title: 'Low-Tier Mod (T4–T8)',
    body: 'Schwache Ausprägung — im T15+-Mapping oft ein toter Roll (weil PoE2 keine Scouring Orbs hat).',
  },
  killSwitch: {
    title: 'Kill-Switch (Stop-Loss)',
    body: 'Klare Abbruchbedingung, damit du keine teure Currency in ein fehlgeschlagenes Item versenkst.',
  },
  tradeFilter80: {
    title: 'Trade Price-Check (~80%-Regel)',
    body: 'Hake genau diese 3–4 Top-Mods mit ~80 % der aktuellen Werte auf der PoE2-Trade-Seite an, um einen realistischen Marktpreis zu sehen.',
  },
  promptPreview: {
    title: 'Prompt-Vorschau',
    body: 'Zeigt exakt den bereinigten Text, der beim Kopieren in deine Zwischenablage gelegt wird (ohne geheime Daten oder Tokens).',
  },
  copyPromptForAi: {
    title: 'Prompt für KI kopieren (Ausführlich)',
    body: 'Kopiert Item-Daten, Mod-Audit, relevante Wishlist-Slots und Live-Kurse im ausführlichen Modus. Einfach in Gemini, Claude oder ChatGPT einfügen.',
  },
  copyRapidFirePrompt: {
    title: 'Rapid-Fire Prompt kopieren (Kompakt)',
    body: 'Kopiert denselben Item-Kontext mit Ausgabe-Stil="RAPID_FIRE" — ca. 50–60 % kürzere KI-Antwort (1-Zeilen-Audit, max. 1–2 Phase-B-Pfade, kompakte ROI-Rechnung ohne Fluff).',
  },
  modeTriage: {
    title: 'Mein Drop (Triage)',
    body: 'Bewertet ein selbst gefundenes Item: behalten, craften, verkaufen, Salvage Bench oder Vendor.',
  },
  modeReverseCraft: {
    title: 'Nachcraft-Plan (Ziel-Item)',
    body: 'Zerlegt ein kopiertes Traum-/Markt-Item (z. B. von Trade2 inkl. Note: ~b/o) in Prefixes/Suffixes und erstellt einen KI-Blueprint inkl. Kaufen-vs.-Craften-Check.',
  },
  copyReverseCraftPrompt: {
    title: 'Nachcraft-Prompt kopieren',
    body: 'Erstellt einen REVERSE_CRAFT-Prompt mit 3P/3S-Aufteilung, Multi-Fracture-Check, Runes, ListedPrice und Live-Kursen für Gemini/Claude/ChatGPT.',
  },
  openCraftOfExile: {
    title: 'In Craft of Exile öffnen',
    body: 'Öffnet beta.craftofexile.com (PoE2) direkt mit vorbefülltem Item-Text (ohne Trade2-Note) zum Prüfen exakter Mod-Weights und Emulator-Trockentests. Nur bei überlangen Items (> 3500 Zeichen) wird stattdessen in die Zwischenablage kopiert.',
  },
  inferredAffix: {
    title: 'Heuristische Zuordnung (~)',
    body: 'Bei Trade2-/Ctrl+C-Kopien fehlen die Alt-Header. Prefixes/Suffixes werden hier per PoE2-1.0-Heuristik geschätzt (~P / ~S) — die KI prüft die Slots final.',
  },
} satisfies Record<string, TooltipEntry>;
