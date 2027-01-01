# PoC2 — Path of Crafting 2 (PoE2 Craft Analyst Companion, Patch 1.0)

Ein kostenloses, **100 % ToS-konformes** Hybrid-Tool für *Path of Exile 2* (Conquerors of Wraeclast 1.0):
Die Web-App übernimmt das blitzschnelle Parsen, die Stash-Triage nach Progressionsstufe (`Act 1–3` bis `Pinnacle` + `Custom (.filter)` + `Trade/SSF`), die Item Build Wishlist sowie das PoE2-1.0-Regel-Audit lokal im Browser — und exportiert gefilterte Ergebnisse per **1-Klick-Copy** als strukturierten Prompt für deine KI (**Gemini, Claude oder ChatGPT**) inkl. passendem Skill (`poe2-crafting-analyst` v3.0).

---

## Projektstruktur

- **`web/`** – Statische React + TypeScript + Tailwind Web-App (gehostet auf **Cloudflare Workers + Static Assets** unter `https://poc2.morganan66.workers.dev`).
- **`web/wrangler.jsonc` & `web/worker/`** – Cloudflare Worker Konfiguration (`run_worker_first: ["/api/*"]`), sodass statische Assets inkl. `dist/_headers` unbegrenzt & ohne Worker-Quota ausgeliefert werden und `GET /api/prices` gehärtete `poe.ninja`-Kurse per 5-Min.-Edge-Cache liefert.
- **`web/public/_headers`** – Strikte Security-Header (`CSP`, `HSTS`, `X-Content-Type-Options`, `Permissions-Policy`) für alle statischen Assets.
- **`companion/`** – Optionaler lokaler Windows-Companion (`127.0.0.1:49202`, baubar als standalone `poc2-companion-win-x64.exe`) für echtes Hintergrund-Auto-Capture bei `Ctrl+Alt+C` ohne Alt-Tab.
- **`skill/poe2-crafting-analyst/`** – Modularer, destillierter KI-Skill v3.0 (Agent-Skills-konform für Gemini Skills, Claude Skills und ChatGPT Custom GPTs/Projects inkl. ≤ 8k Core-Instructions & Slot-Playbooks). Der bisherige Skill bleibt unter `skill/poe2-crafting-analyst-v2.1/` als Backup erhalten.

---

## Schnellstart (Lokal für dich & Freunde)

### 1. Web-App starten (funktioniert komplett allein per `Ctrl+V` oder Fokus-Auto-Read)
```powershell
cd web
npm install
npm run dev
```
Öffne `http://localhost:5173`.
- Drücke ingame über Items `Ctrl+Alt+C` und im Browser einfach irgendwo `Ctrl+V` (oder aktiviere oben in der Batch-Leiste **„Fokus-Auto-Read“**, um beim `Alt+Tab` automatisch einzulesen).
- Klicke auf **„Samples laden“**, um direkt mit den Testitems loszulegen.

### 2. Optionaler Windows-Companion (Live `Ctrl+Alt+C` Auto-Capture ohne Alt-Tab)
Entweder als **standalone `.exe`** über deine GitHub Releases herunterladen oder lokal aus `companion/` starten:
```powershell
cd companion
npm install
npm run dev
```
1. Kopiere das **Session Token** aus der Companion-Konsole.
2. Klicke in **PoC2** oben rechts auf **„Companion / Paste-Mode“** und füge das Token ein.
3. Drücke ingame einfach über mehreren Items `Ctrl+Alt+C` — die Items erscheinen live in der Triage-Liste.

*(Lokaler Same-Origin-Tipp: Wenn `web/` gebaut ist (`npm run build`), liefert `npm run dev` in `companion/` die UI direkt unter `http://127.0.0.1:49202/` aus. In der verteilten `.exe` ist Same-Origin-Static-Serving aus Sicherheitsgründen deaktiviert.)*

---

## Kostenloses Online-Hosting auf Cloudflare Workers (Static Assets + Git Builds)

**PoC2** ist für **Cloudflare Workers** (0 €/Monat, unbegrenzte statische Assets, 100.000 gratis Worker-Requests/Tag für `/api/*`) unter **`https://poc2.morganan66.workers.dev`** vorkonfiguriert:

1. Im Cloudflare Dashboard: **Compute → Workers & Pages → Create application → Import a repository** (dein GitHub-Repo `PoC2` wählen).
2. **Projekt- & Build-Einstellungen:**
   - **Project / Worker Name:** `poc2` (ergibt automatisch `https://poc2.morganan66.workers.dev` gemäß `web/wrangler.jsonc`)
   - **Root directory:** `web`
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
3. **Optionale Build-Environment Variable:**
   - `VITE_COMPANION_RELEASES_URL` (Standard bereits fest auf `https://github.com/Befardus/PoC2/releases` gesetzt — nur nötig zum Überschreiben).
4. **Wichtige Cloudflare-Security-Checkliste:**
   - **Preview URLs / Preview deployments for Pull Requests from forks** **DEAKTIVIEREN** (schützt `*.morganan66.workers.dev`; der Companion erlaubt exakt nur `https://poc2.morganan66.workers.dev`).
   - Falls aktiviert: **Web Analytics**, **Rocket Loader** und **Email Address Obfuscation** **AUS** lassen (CSP `script-src 'self'`).
   - `web/wrangler.jsonc` nutzt `"run_worker_first": ["/api/*"]`, damit nur `/api/prices` das Worker-Skript ausführt und statische Dateien kostenlos direkt über `_headers` ausgeliefert werden.

---

## Windows Companion `.exe` über GitHub Releases bauen

Der Workflow [`.github/workflows/release-companion.yml`](.github/workflows/release-companion.yml) baut automatisch per Node.js 24 Single Executable Application (SEA), entfernt vorher die Upstream-Authenticode-Signatur (`signtool remove /s`), führt den `--smoke-test` aus und veröffentlicht `poc2-companion-win-x64.exe` + `SHA256SUMS.txt` + Build Provenance Attestation:

```powershell
git tag v1.0.0
git push origin v1.0.0
```

**Hinweise für Freunde beim Start der `.exe`:**
- **SHA-256 prüfen:** `Get-FileHash .\poc2-companion-win-x64.exe -Algorithm SHA256` mit `SHA256SUMS.txt` vergleichen.
- **Windows SmartScreen:** Da Open-Source-Builds ohne teures EV-Zertifikat unsigniert sind, beim ersten Start auf *„Weitere Informationen → Trotzdem ausführen“* klicken.
- **Browser-Freigabe:** In Chrome/Edge beim Verbinden auf `https://poc2.morganan66.workers.dev` den Dialog *„Zugriff auf lokales Netzwerk“* erlauben (bei Brave Shields / uBlock ggf. Localhost für PoC2 freigeben).

---

## KI-Skill nutzen & anpassen

Lade die automatisch gebaute `poe2-crafting-analyst.zip` (mit `poe2-crafting-analyst/SKILL.md` + `references/` im Top-Level-Ordner) direkt in **Google Gemini Skills** oder **Claude Skills** hoch. Für **ChatGPT Custom GPTs / Projects** kopierst du `SKILL.md` (≤ 7.500 Zeichen, passt in das 8.000-Zeichen-Instructions-Limit) und lädst die 5 Dateien aus `references/` als Knowledge-Dateien hoch. Damit erkennt die KI automatisch den **App-Export v2.1** (`<poe2_item_data>`, `<wishlist_context>`, `<currency_rates>`), bleibt aber komplett abwärtskompatibel zu Screenshots.

**Tipp zum Personalisieren:** Der Skill wird bewusst **build-agnostisch (Market-first)** ausgeliefert. Hänge einfach deine eigene exportierte **`.build`-Datei** (oder ein eigenes Build-Markdown) zusätzlich als Referenzdatei an den Skill in `skill/poe2-crafting-analyst/references/` bzw. in dein KI-Projekt an, um passgenaue Upgrade-Empfehlungen für deinen Build zu bekommen.

---

## Sicherheits- & ToS-Hinweise

- **100 % GGG-ToS-konform:** Kein Memory-Reading, keine Client-Hooks, keine simulierten Tastendrücke — liest ausschließlich passiv Standard-Clipboard-Text nach manuellem `Ctrl+Alt+C`.
- **Strikte Clipboard-Allowlist & In-Memory Opt-In:** Sowohl der Companion als auch das optionale **Fokus-Auto-Read** im Browser verwerfen alles sofort ohne Speichern/Logging, was nicht mit `Item Class:` beginnt, `Rarity:` + `--------` enthält oder das Größenlimit überschreitet. Fokus-Auto-Read startet bei jedem Neuladen standardmäßig **AUS**.
- **Kein `POESESSID` & keine Token-Leaks:** Weder App noch Companion fragen jemals nach Account-Cookies; das lokale Companion-Token wird niemals an Cloudflare `/api/prices` gesendet.
