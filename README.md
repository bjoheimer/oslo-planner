# Oslo Semester Planner

Offline-fähige, rein clientseitige PWA zur Planung und Ausführung eines Auslandssemesters in Oslo — **ohne Backend, ohne Account und ohne Datenbank**. Source of Truth ist immer eine portable, pretty-printed `.json`-Datei (`oslo-plan.json`).

**Live-Demo:** https://bjoheimer.github.io/oslo-planner/

> **Datenschutz-Hinweis:** Die mitgelieferte `public/default-plan.json` enthält ausschließlich anonyme Demo-Daten. Deine persönlichen Daten bleiben strikt lokal in deiner eigenen `oslo-plan.json` (z. B. in iCloud Drive, Syncthing oder lokalem Ordner) und im temporären Browser-Cache.

## Funktionen
- **4 fokussierte Phasen:**
  - **Vorab:** Deadlines, Apps & Vorbereitung vor der Abreise
  - **Packen:** Multi-Column-Kofferboard (Desktop, Drag & Drop + Quick-Move), kombinierbare Multi-Filter + Suche, Koffer-CRUD (inkl. Artikel-Umzug beim Löschen) und **Fixieren-Modus** mit getrenntem Hin-/Rückreise-Status (`packedOutbound` / `packedReturn`)
  - **Einkaufen (Laden-Modus):** Phasen-Stepper (A/B/C/D), dynamischer Laden-Filter (u. a. `IKEA Furuset`, `Normal`, `Supermarkt`), „Gekaufte ausblenden“ & Quick-Add
  - **Ankunft:** Zeitplan für Tag 1 (Einzug), Tag 2 (Sonntag) und Woche 1 inkl. Zeitfenstern
- **File-First Persistenz:**
  - **Desktop (Chromium):** File System Access API (`showOpenFilePicker` / `showSaveFilePicker`) mit `Cmd/Ctrl + S`, „Speichern unter…“ und persistiertem File-Handle in `IndexedDB`.
  - **Mobile / Safari / Firefox:** iOS-freundlicher Datei-Import + natives Teilen (`navigator.share`) mit `.json`-Download-Fallback.
  - **Working-Cache:** Automatische lokale Pufferung (`localStorage` + `IndexedDB`) gegen Datenverlust bei Reloads, inkl. sichtbarem Dirty- & Offline-Indikator sowie „Rückgängig“-Aktion nach dem Löschen.

## Entwicklung & Tests
```bash
npm install
npm run dev        # Lokaler Entwicklungsserver
npm run build      # TypeScript-Check + Production-Build + SW/Manifest (dist/)
npm run lint       # ESLint
npm run test:e2e   # Playwright-E2E-Tests (Desktop 1440×900 & Mobile 390×844)
```

## Deployment (GitHub Pages & Alternativen)
Das Build-Ergebnis in `dist/` besteht ausschließlich aus statischen Dateien.

- **GitHub Pages (automatisch via GitHub Actions):**
  [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) baut bei jedem Push auf `main` mit `VITE_BASE_PATH=/oslo-planner/` und veröffentlicht `dist/`.
- **Cloudflare Pages / Vercel / Netlify (Root-Domain):**
  Build Command: `npm run build`, Output Directory: `dist`.

## Einsatz-Workflow (Desktop ↔ iPhone)
1. **Desktop (Chromium):** Live-App öffnen → **Öffnen** → deine lokale `oslo-plan.json` wählen. Im Planungsmodus bearbeiten und mit `Cmd/Ctrl + S` direkt überschreiben. Sobald alles steht: **Packplan fixieren**.
2. **iPhone (Safari):** URL in **Safari** öffnen → *Teilen → Zum Home-Bildschirm*. Einmal online starten (cached App + Demo-Vorlage), dann deine `oslo-plan.json` aus iCloud Drive öffnen und offline im Laden/beim Packen abhaken. Zum Zurücksyncen: Datei-Status-Pille → **Plan sichern / teilen** → in iCloud Drive ersetzen oder per AirDrop senden.

## Lizenz & Rechtliches
- **Lizenz:** [MIT License](LICENSE) (`Copyright (c) 2026 bjoheimer`)
- **Impressum:** [IMPRESSUM.md](IMPRESSUM.md) (gemäß § 5 DDG)
- **Datenschutz & Drittanbieter-Lizenzen:** Direkt in der App über *Impressum · Datenschutz · Lizenzen* erreichbar (kein Backend, keine Cookies, kein Tracking, keine externen Schriftarten/CDNs).
