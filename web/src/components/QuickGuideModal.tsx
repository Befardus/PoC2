import { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  FlaskConical,
  Laptop,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { getCompanionReleasesUrl } from '../config/appConfig';
import {
  SKILL_CORE_INSTRUCTIONS,
  SKILL_SYSTEM_PROMPT,
  SKILL_VERSION,
  SKILL_ZIP_FILENAME,
  SKILL_ZIP_URL,
} from '../data/skillBundle';

export type QuickGuideTab = 'quickstart' | 'ai_skill' | 'companion';

interface QuickGuideModalProps {
  open: boolean;
  initialTab?: QuickGuideTab;
  onClose: () => void;
  onLoadSamples: () => void;
}

export function QuickGuideModal({
  open,
  initialTab = 'quickstart',
  onClose,
  onLoadSamples,
}: QuickGuideModalProps) {
  const [activeTab, setActiveTab] = useState<QuickGuideTab>(initialTab);
  const [prevOpenKey, setPrevOpenKey] = useState(`${open}:${initialTab}`);
  const [promptCopied, setPromptCopied] = useState<'none' | 'core' | 'full'>('none');

  const openKey = `${open}:${initialTab}`;
  if (prevOpenKey !== openKey) {
    setPrevOpenKey(openKey);
    if (open) {
      setActiveTab(initialTab);
    }
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const companionReleasesUrl = getCompanionReleasesUrl();

  const handleCopySkillPrompt = async (variant: 'core' | 'full') => {
    try {
      const text = variant === 'core' ? SKILL_CORE_INSTRUCTIONS : SKILL_SYSTEM_PROMPT;
      await navigator.clipboard.writeText(text);
      setPromptCopied(variant);
      window.setTimeout(() => setPromptCopied('none'), 2500);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="poc2-guide-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/10 text-sky-300">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h2 id="poc2-guide-title" className="text-sm font-bold text-zinc-100">
                PoC2 Anleitung &amp; KI-Skill Setup
              </h2>
              <p className="text-[11px] text-zinc-400">
                Alles, was du (oder deine Freunde) für den Start in 60 Sekunden brauchst.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Anleitung schließen"
            className="rounded-lg border border-zinc-700 bg-zinc-800 p-1.5 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-zinc-800 bg-zinc-950/60 px-5 py-2.5">
          {(
            [
              ['quickstart', 'Schnellstart (60 Sek.)', BookOpen],
              ['ai_skill', `KI-Skill einrichten (v${SKILL_VERSION})`, Sparkles],
              ['companion', 'Companion & Datenschutz', Laptop],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                activeTab === id
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                  : 'border-transparent bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs leading-relaxed text-zinc-300">
          {activeTab === 'quickstart' && (
            <>
              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-1.5">
                  <div className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/20 text-[11px] font-bold text-amber-300">
                    1
                  </div>
                  <h3 className="text-xs font-semibold text-zinc-100">Stufe &amp; Modus wählen</h3>
                  <p className="text-[11px] text-zinc-400">
                    <strong>Market Only</strong> ist sofort startklar. Wähle oben deine Progressionsstufe
                    (z. B. <em>T15+</em> oder deinen eigenen <code>.filter</code>) sowie optional dein{' '}
                    <code>.build</code> / PoB2-Code unter <em>Wishlist &amp; Import</em>.
                  </p>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-1.5">
                  <div className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/20 text-[11px] font-bold text-amber-300">
                    2
                  </div>
                  <h3 className="text-xs font-semibold text-zinc-100">Items einlesen</h3>
                  <p className="text-[11px] text-zinc-400">
                    Ingame über ein Item hovern &amp; <code className="text-amber-300">Ctrl+Alt+C</code>{' '}
                    drücken (damit Tiers &amp; Prefixes/Suffixes mitkopiert werden). Danach einfach{' '}
                    <code className="text-zinc-200">Ctrl+V</code> irgendwo auf dieser Seite drücken —
                    fertig!
                  </p>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-1.5">
                  <div className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/20 text-[11px] font-bold text-amber-300">
                    3
                  </div>
                  <h3 className="text-xs font-semibold text-zinc-100">Aussortieren &amp; KI fragen</h3>
                  <p className="text-[11px] text-zinc-400">
                    PoC2 erkennt sofort <em>Chance Bases</em>, <em>Currency</em>, <em>Tablets/Waystones</em>{' '}
                    und <em>Vendor/Salvage</em>. Für echte <em>Craft Candidates</em> klickst du auf{' '}
                    <strong>„Prompt für KI kopieren“</strong> und fügst ihn in Gemini, Claude oder ChatGPT ein.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5 space-y-2">
                <h4 className="font-semibold text-zinc-100">Die 3 Wege zum Item-Import</h4>
                <ul className="space-y-1.5 text-[11px] text-zinc-400">
                  <li>
                    <strong className="text-zinc-200">Sofort (0 Setup):</strong>{' '}
                    <code className="text-amber-300">Ctrl+Alt+C</code> ingame &rarr;{' '}
                    <code className="text-zinc-200">Ctrl+V</code> im Browser (funktioniert auch für ganze
                    Multi-Item-Blöcke).
                  </li>
                  <li>
                    <strong className="text-zinc-200">Komfort (Chrome/Edge):</strong> Oben in der Batch-Leiste{' '}
                    <em>„Fokus-Auto-Read“</em> einschalten — beim Zurückwechseln per <code>Alt+Tab</code>{' '}
                    wird das Item automatisch übernommen.
                  </li>
                  <li>
                    <strong className="text-zinc-200">Profi / Map-Dump (ohne Alt-Tab):</strong> Optionalen{' '}
                    <em>Windows Companion (.exe)</em> starten — scannt 20+ Items hintereinander direkt beim
                    <code>Ctrl+Alt+C</code>.
                  </li>
                </ul>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5">
                <div>
                  <div className="font-semibold text-amber-200">Direkt ausprobieren ohne PoE2 offen?</div>
                  <div className="text-[11px] text-zinc-400">
                    Lade 6 echte Beispiel-Items (Staff, Boots, Heavy Belt, Wand, Focus, Jewel) und teste die UI.
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('ai_skill')}
                    className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
                  >
                    Weiter: KI-Skill &rarr;
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onLoadSamples();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    Mit Beispiel-Items testen
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === 'ai_skill' && (
            <>
              <div className="rounded-xl border border-sky-500/30 bg-sky-950/25 p-3.5 text-[11px] text-sky-100">
                <strong className="text-sky-200">Wichtig für Einsteiger:</strong> Du <em>brauchst</em> den Skill
                nicht zwingend — jeder kopierte Prompt aus PoC2 funktioniert auch direkt in einem normalen,
                kostenlosen Chat bei <strong>Gemini, Claude oder ChatGPT</strong>. Mit dem Skill kennt deine KI
                aber alle PoE2-1.0-Regeln (Forgemarks, Desecration, ilvl-Breakpoints, ROI-Mathe) deutlich besser.
              </div>

              <div className="flex flex-wrap gap-2.5">
                <a
                  href={SKILL_ZIP_URL}
                  download={SKILL_ZIP_FILENAME}
                  className="inline-flex flex-1 min-w-[200px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition"
                >
                  <Download className="h-4 w-4" />
                  Skill-.zip herunterladen (v{SKILL_VERSION})
                </a>
                <button
                  type="button"
                  onClick={() => void handleCopySkillPrompt('core')}
                  className="inline-flex flex-1 min-w-[200px] items-center justify-center gap-2 rounded-xl border border-zinc-600 bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-100 hover:border-amber-500/60 transition"
                >
                  {promptCopied === 'core' ? (
                    <Check className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Copy className="h-4 w-4 text-amber-300" />
                  )}
                  {promptCopied === 'core'
                    ? 'Core-Instructions kopiert!'
                    : 'Core-Instructions (≤ 8k, ChatGPT)'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopySkillPrompt('full')}
                  className="inline-flex flex-1 min-w-[200px] items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:border-amber-500/60 transition"
                >
                  {promptCopied === 'full' ? (
                    <Check className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Copy className="h-4 w-4 text-sky-300" />
                  )}
                  {promptCopied === 'full'
                    ? 'Komplett-Prompt kopiert!'
                    : 'Komplett-Prompt (Chat / Project)'}
                </button>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-1.5">
                  <h3 className="font-semibold text-zinc-100">Google Gemini (Skills)</h3>
                  <ol className="list-decimal space-y-1 pl-4 text-[11px] text-zinc-400">
                    <li>Gemini öffnen &rarr; <strong>Customize &rarr; Skills &rarr; Add skill &rarr; Upload skill</strong>.</li>
                    <li>Die heruntergeladene <code>{SKILL_ZIP_FILENAME}</code> direkt hochladen.</li>
                    <li>PoC2-Item-Prompts einfach in jeden normalen Chat einfügen — der Skill lädt automatisch nur das passende Slot-Playbook.</li>
                  </ol>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-1.5">
                  <h3 className="font-semibold text-zinc-100">Claude (Skills &amp; Projects)</h3>
                  <ol className="list-decimal space-y-1 pl-4 text-[11px] text-zinc-400">
                    <li>In <strong>Claude.ai / Desktop</strong> die <code>{SKILL_ZIP_FILENAME}</code> direkt als <strong>Skill</strong> hochladen…</li>
                    <li>…oder ein <strong>Project</strong> anlegen und den <em>Komplett-Prompt</em> in <em>Project Instructions</em> einfügen.</li>
                    <li>Item-Prompts aus PoC2 einfach in den Chat kleben.</li>
                  </ol>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-1.5">
                  <h3 className="font-semibold text-zinc-100">ChatGPT (GPTs &amp; Projects)</h3>
                  <ol className="list-decimal space-y-1 pl-4 text-[11px] text-zinc-400">
                    <li><strong>Core-Instructions (≤ 8k)</strong> in das <em>Instructions</em>-Feld (8.000-Zeichen-Limit) einfügen.</li>
                    <li>Die 5 Dateien aus <code>references/</code> (aus der ZIP) als <strong>Knowledge / Projekt-Dateien</strong> hochladen.</li>
                    <li>Ohne Abo alternativ den <em>Komplett-Prompt</em> als erste Nachricht in einen normalen Chat senden.</li>
                  </ol>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5 text-[11px] text-emerald-100">
                <strong className="text-emerald-300">Tipp zum Personalisieren (.build-Datei):</strong> Der
                Skill ist bewusst <strong>build-neutral (Market-first)</strong>. Wenn du ein eigenes Build spielst,
                hänge deine exportierte <code>.build</code>-Datei einfach zusätzlich als Referenzdatei an deinen
                Skill / dein KI-Projekt an — so bekommst du noch genauere Upgrade-Empfehlungen!
              </div>
            </>
          )}

          {activeTab === 'companion' && (
            <>
              <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-3">
                <h3 className="font-semibold text-zinc-100">
                  Optionaler Windows Companion (für echtes Hintergrund-Auto-Capture)
                </h3>
                <ol className="list-decimal space-y-1.5 pl-4 text-[11px] text-zinc-300">
                  <li>
                    <code>poc2-companion-win-x64.exe</code> von GitHub Releases herunterladen (du brauchst{' '}
                    <strong>kein</strong> Node.js zu installieren).
                  </li>
                  <li>
                    Beim ersten Start ggf. die blaue <strong>Windows-SmartScreen</strong>-Meldung via{' '}
                    <em>„Weitere Informationen &rarr; Trotzdem ausführen“</em> bestätigen (Open-Source-.exe
                    ohne teures EV-Zertifikat; SHA-256 steht in <code>SHA256SUMS.txt</code>).
                  </li>
                  <li>
                    Das zufällige <strong>Session-Token</strong> aus der schwarzen Konsole kopieren, oben
                    rechts auf <em>„Companion / Paste-Mode“</em> klicken und verbinden.
                  </li>
                  <li>
                    Einmalig im Browser (Chrome/Edge) den Dialog <em>„Zugriff auf lokales Netzwerk“</em>{' '}
                    erlauben (bei Brave Shields / uBlock ggf. Localhost für PoC2 freigeben).
                  </li>
                </ol>

                {companionReleasesUrl && (
                  <a
                    href={companionReleasesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-amber-200 hover:border-amber-500/60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Windows Companion (.exe) auf GitHub Releases öffnen
                    <ExternalLink className="h-3 w-3 opacity-70" />
                  </a>
                )}
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                  Datenschutz, Sicherheit &amp; GGG ToS
                </div>
                <ul className="list-disc space-y-1.5 pl-4 text-[11px] text-zinc-400">
                  <li>
                    <strong className="text-zinc-200">100 % ToS-konform:</strong> Kein Memory-Reading, keine
                    Client-Hooks, keine simulierten Tastendrücke — liest rein passiv Clipboard-Text nach
                    deinem manuellen <code>Ctrl+Alt+C</code>.
                  </li>
                  <li>
                    <strong className="text-zinc-200">Kein Account-Login / kein POESESSID:</strong> Weder
                    App noch Companion fragen jemals nach Cookies oder Zugangsdaten.
                  </li>
                  <li>
                    <strong className="text-zinc-200">100 % lokal im Browser:</strong> Importierte Builds
                    (<code>.build</code>, PoB2) und dein <code>.filter</code> bleiben im{' '}
                    <code>localStorage</code> auf deinem PC und werden nie an einen Server hochgeladen.
                  </li>
                  <li>
                    <strong className="text-zinc-200">Strikte Clipboard-Allowlist:</strong> Texte, die nicht
                    mit <code>Item Class:</code> beginnen (z. B. Passwörter/Links), werden sofort im RAM
                    verworfen und weder gespeichert noch protokolliert.
                  </li>
                </ul>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
