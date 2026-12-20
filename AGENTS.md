# AGENTS.md – Oslo Auslandssemester PWA

## Stack & Architektur
- **Frontend:** React + TypeScript + Vite + Tailwind CSS + Lucide Icons
- **PWA:** `vite-plugin-pwa` (`registerType: 'autoUpdate'`, vollständiger Offline-Support inkl. Assets, `public/default-plan.json` & iOS-Meta-Tags)
- **Architektur:** Reine Client-Side-App. **Kein Backend, kein Auth, keine Datenbank.**
- **Sprache der UI:** Deutsch.

## Persistenz & Datenformat (File-First)
- **Source of Truth ist immer eine portable JSON-Datei** (z. B. `oslo-plan.json`), die der Nutzer frei zwischen Geräten synct (iCloud Drive, Syncthing, Git, AirDrop).
- Implementiere einen `fileStorage`-Adapter:
  - **Desktop (Chromium):** Nutze die File System Access API (`showOpenFilePicker` / `showSaveFilePicker`) für direktes Öffnen & Überschreiben der Datei inkl. `Cmd/Ctrl+S`-Shortcut.
  - **Mobile / Fallback (Safari, Firefox):** Nutze `<input type="file" accept=".json">` zum Laden sowie `navigator.share` (mit sauberem `.json`-Download-Fallback) zum Exportieren.
- Nutze `IndexedDB` (oder `localStorage`) **ausschließlich als temporären Offline-Working-Cache**, damit Änderungen bei Tab-Reloads nicht verloren gehen. Zeige im UI immer klar den Datei-Status (`Dateiname`, `Gespeichert` vs. `● Ungespeicherte Änderungen`).
- JSON-Export immer sauber formatiert (`JSON.stringify(state, null, 2)`) mit `schemaVersion` und `updatedAt` (ohne flüchtige UI-Filter).

## Design-Regeln (`frontend-design` Skill nutzen)
- **Zwei klare Nutzungskontexte:**
  1. **Desktop-Planung (`≥ 1024px`, Planungsmodus):** Großen Viewport aktiv nutzen – Packliste als Multi-Column-Kofferboard (Drag & Drop + Schnell-Verschieben), permanente Filter-Toolbar, Split-View für Einkauf/Fahrplan, hohe Informationsdichte ohne visuelles Rauschen.
  2. **Mobile-Ausführung (`390×844px`, besonders im fixierten Modus):** Einhändige Daumen-Bedienung (Touch-Targets ≥ 44×44 px), maximal *eine* aktive Phase/Liste im Blick, hohe Kontraste für Ladenlicht, keine Edit-/Lösch-Controls im fixierten Zustand.
- Mobile-Planung bleibt über kompakte Modals/Bottom-Sheets sauber möglich, ist aber sekundär zum Desktop-Board.
- **Visueller Charakter:** Ruhiger, nordisch-funktionaler Stil, klare Fortschrittsbalken pro Phase/Koffer und eindeutige visuelle Trennung zwischen „Planungsmodus (editierbar)“ und „Fixiert (gesperrt)“.

## Arbeitsweise & Verifikation (`playwright` Skill nutzen)
- Arbeite strikt inkrementell gemäß `SPEC.md` (erst Datenmodell + `fileStorage`-Adapter, dann Responsive Shell, dann Packliste, dann Einkauf/Fahrplan, dann PWA + Tests).
- Verifiziere nach relevanten Sprints immer in **beiden Viewports**:
  - **Desktop (`1440×900`):** Multi-Column-Kofferboard, Multi-Filter, Verschieben zwischen Koffern, Koffer-CRUD, JSON-Export & Re-Import.
  - **Mobile (`390×844`):** Fixierter Modus (keine Edit-Buttons sichtbar), kein horizontaler Overflow, Hin-/Rückreise-Toggle, Laden-Modus, Persistenz im Working-Cache nach Reload und fehlerfreies Rendering im Offline-Modus (`context.setOffline(true)`).