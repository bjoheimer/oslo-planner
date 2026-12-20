# SPEC.md – Oslo Semester Planner (Jan–Jul 2027)

## 1. Produktziel & Dual-Mode UX
Eine offline-fähige, rein clientseitige PWA zur Planung und Ausführung des Auslandssemesters in Oslo – mit portabler JSON-Datei als Source of Truth.

- **Planungsmodus (Desktop-Fokus `≥ 1024px`, `isPackingLocked === false`):**
  - Linke Sidebar mit den 4 Phasen, Datei-Status (`oslo-plan.json`), Speichern-Button und Lock-Toggle.
  - **Packliste als Multi-Column-Board:** Alle Gepäckstücke als Spalten nebeneinander, Drag & Drop zwischen Koffern, permanente Filter-Toolbar oben, Inline-Bearbeitung und Koffer-Verwaltung.
  - **Einkauf & Fahrplan im Split-View:** Links Phasen-/Laden-Navigation, rechts kompakte Arbeitsliste mit Quick-Add und Notiz-Edit.
- **Ausführungsmodus (Mobile-Fokus `< 1024px` / Primär-Viewport `390×844px` & `isPackingLocked === true`):**
  - Kompakte Header-Leiste (Fortschrittsbalken, Datei-/Sync-Status) + daumenfreundliche Bottom-Nav (`env(safe-area-inset-bottom)`), Touch-Targets ≥ 44×44 px.
  - **Kognitiven Load minimal halten:** Immer nur *eine* aktive Phase/Liste im Blick.
  - **Fixierter Zustand (`isPackingLocked === true`):** Alle Edit-, Lösch- und Verschiebe-Controls sind ausgeblendet – reines Abhaken und Filtern ohne Fehlklicks. Mobile Planung bleibt im entsperrten Zustand über kompakte Modals/Bottom-Sheets möglich.

---

## 2. Phasen-Navigation (4 fokussierte Phasen)
1. **`vorab` (Vorab bis 31.12.):** Deadlines & Vorbereitung (SiO-Schlüsselregistrierung, Revolut/Apps, Dokumente).
2. **`packen` (Hin- & Rückreise):** Interaktive Packliste mit Multi-Filter, Koffer-Management und Fixier-Funktion.
3. **`einkaufen` (Oslo Laden-Modus):** Umschaltbar nach Einkaufs-Phasen (A: Sa Vormittag vor Schlüssel, B: Sa Nachmittag + Supermarkt vor Sonntag, C: Erste Woche, D: Sommer) und filterbar nach Laden/Hub (z. B. IKEA Furuset, Normal, Alna Senter / Clas Ohlson / XXL, Supermarkt, Online).
4. **`ankunft` (02.01.–10.01.):** Schrittweiser Zeitplan pro Abschnitt (Tag 1 Einzug, Tag 2 Sonntag, Woche 1 Uni/UDI/Sport).

Jede Phase zeigt oben einen Fortschrittsbalken (`X / Y erledigt`) sowie einen Toggle „Erledigte ausblenden“.

---

## 3. Datenmodell (`src/types.ts`) & Portables JSON-Format

```ts
export type ContainerCategory = 'on-body' | 'carry-on' | 'checked' | 'parents-later';

export interface Container {
  id: string;
  name: string;           // z. B. "Aufgabekoffer 1"
  category: ContainerCategory;
  maxWeightKg?: number;   // z. B. 23
  note?: string;          // z. B. "Ziel: 19–21 kg, Alltag & Kosmetik"
  order: number;
}

export type PackingPurpose =
  | 'alltag'
  | 'technik-uni'
  | 'wohnen'
  | 'kosmetik-medizin'
  | 'sport-sauna'
  | 'wandern'
  | 'dokumente';

export type ItemSubType =
  | 'oberteil'
  | 'unterteil'
  | 'jacke'
  | 'schuhe'
  | 'unterwaesche-socken'
  | 'accessoire'
  | 'elektronik'
  | 'pflege-medizin'
  | 'dokument'
  | 'ausruestung';

export interface PackingItem {
  id: string;
  name: string;
  quantity: string;       // z. B. "1x", "10x", "2–3x"
  containerId: string;
  purpose: PackingPurpose;
  subType: ItemSubType;
  note?: string;
  packedOutbound: boolean;
  packedReturn: boolean;
}

export type ShoppingPhase = 'A-sa-vormittag' | 'B-sa-nachmittag' | 'C-woche-1' | 'D-sommer';

export interface ShoppingItem {
  id: string;
  name: string;
  phase: ShoppingPhase;
  store: string;          // z. B. "IKEA Furuset", "Normal", "Kiwi / Rema 1000", "Alna Senter / XXL", "Online"
  note?: string;
  bought: boolean;
}

export type PlanStage = 'vorab' | 'tag-1-einzug' | 'tag-2-sonntag' | 'woche-1';

export interface PlanTask {
  id: string;
  stage: PlanStage;
  timeWindow?: string;    // z. B. "12:00–13:00"
  title: string;
  note?: string;
  done: boolean;
}

/** Portable Datei – Source of Truth (oslo-plan.json) */
export interface PortablePlanFile {
  schemaVersion: 1;
  planId: string;         // z. B. "oslo-2027"
  planTitle: string;      // z. B. "Oslo Auslandssemester Jan–Jul 2027"
  updatedAt: string;      // ISO-8601 Timestamp
  isPackingLocked: boolean;
  lockedAt?: string;
  packingMode: 'outbound' | 'return';
  containers: Container[];
  packingItems: PackingItem[];
  shoppingItems: ShoppingItem[];
  planTasks: PlanTask[];
}
```

**Wichtige Trennung:** Flüchtige UI-Zustände (`activePhase`, aktive Filter, Suchbegriff, „Erledigte ausblenden“) gehören **nicht** in `PortablePlanFile`, sondern bleiben reiner lokaler UI-State, damit JSON-Diffs sauber bleiben.

---

## 4. Pflicht-Features je Phase

### 4.1 Packliste (`packen`)
- **Kombinierbare Multi-Filter + Suche:**
  - Nach **Koffer/Container** (dynamisch aus `containers`)
  - Nach **Zweck** (`purpose`: Alltag, Technik/Uni, Wohnen, Kosmetik/Medizin, Sport/Sauna, Wandern, Dokumente)
  - Nach **Typ / Kleidungsart** (`subType`: Oberteil, Unterteil, Jacke, Schuhe, Unterwäsche/Socken, Accessoire, Elektronik, Pflege/Medizin, Dokument, Ausrüstung)
  - Nach **Status** (`Alle`, `Offen`, `Gepackt`) + Freitextsuche
  - Anzeige der Trefferzahl + 1-Tap „Filter zurücksetzen“
- **Desktop-Board & Mobile-Checkliste:**
  - Desktop (`≥ 1024px`, ungesperrt): Koffer als Spalten-Board mit Drag & Drop zwischen Koffern (zusätzlich Quick-Move-Dropdown für Tastatur/Barrierefreiheit). Optionaler Umschalter auf flache Listenansicht.
  - Mobile (`< 1024px`) oder fixiert: Fokus-Checkliste mit horizontal scrollbaren Koffer-Chips, großen Touch-Flächen und Fortschritt pro Koffer.
- **Volles CRUD im Planungsmodus (`isPackingLocked === false`):**
  - Items hinzufügen, bearbeiten, löschen, zwischen Koffern verschieben.
  - **Koffer-Verwaltung:** Koffer anlegen, umbenennen, Kategorie/Gewichtslimit/Notiz bearbeiten, Reihenfolge ändern und Koffer löschen (wenn der Koffer noch Items enthält, fragt ein Dialog, in welchen anderen Koffer die Items verschoben werden sollen).
- **Fixieren & Rückreise-Modus:**
  - Button **„Packplan fixieren“**: setzt `isPackingLocked = true` + `lockedAt`. Blendet alle Struktur-Edit-Buttons aus; Abhaken bleibt jederzeit möglich.
  - Im fixierten Zustand erscheint der Umschalter **„Hinreise (Jan) / Rückreise (Jul)“**: Alle Koffer-Zuordnungen bleiben identisch, genutzt wird aber `packedReturn` statt `packedOutbound`.
  - Bewusstes Entsperren („Zum Bearbeiten entsperren“) über Bestätigungsdialog.

### 4.2 Einkaufsliste (`einkaufen` – Laden-Modus)
- Schrittweiser Phasen-Stepper (Phase A, B, C, D), sodass im Laden nur der aktuelle Stopp sichtbar ist.
- Kombinierbarer Filter nach **Laden** (dynamisch aus den vorhandenen `store`-Werten, z. B. `IKEA Furuset`, `Normal`, `Alna Senter / XXL`, `Supermarkt`, `Online`).
- Toggle „Gekaufte ausblenden“ + kompakte Quick-Add-Zeile für spontane Ergänzungen im Laden.

### 4.3 Vorab (`vorab`) & Ankunft (`ankunft`)
- `vorab`: Aufgaben mit `stage === 'vorab'` als übersichtliche Checkliste mit Deadlines/Notizen.
- `ankunft`: Schrittweise Tabs/Karten für `Tag 1 (02.01.)`, `Tag 2 (03.01.)` und `Woche 1 (04.–10.01.)` inklusive Zeitfenstern (`timeWindow`).

---

## 5. File-First Persistenz & Sync-Workflow (`src/utils/fileStorage.ts`)
- **Desktop (Chromium):** File System Access API (`showOpenFilePicker` / `showSaveFilePicker`) für direktes Öffnen und Überschreiben der gewählten `.json`-Datei inkl. `Cmd/Ctrl + S`-Shortcut.
- **Mobile / Safari / Firefox (Fallback):** `<input type="file" accept=".json">` zum Öffnen; Export via `navigator.share({ files: [...] })` (falls unterstützt) mit sauberem `.json`-Download-Fallback.
- **Temporärer Offline-Working-Cache:** `IndexedDB` (oder `localStorage`) puffert den aktuellen Arbeitsstand + Metadaten (`fileName`, `isDirty`), damit bei Tab-Wechsel oder iOS-Reload nichts verloren geht.
- **File-Status-Leiste im UI:**
  - Zeigt Dateiname (oder „Entwurf“), Dirty-Indikator (`● Ungespeichert` vs. `Gespeichert`), sowie Aktionen: **Öffnen**, **Speichern / Exportieren**, **Vorlage neu laden** (`public/default-plan.json`).
  - Beim Öffnen einer `.json`-Datei: strikte Validierung von `schemaVersion` & Pflichtfeldern; Warn-Dialog, falls der lokale Working-Cache ungespeicherte, neuere Änderungen enthält.
- **Startdaten (`public/default-plan.json`):** Aus `docs/oslo-raw.md` abgeleitet, bereinigt (keine Dopplungen), per `vite-plugin-pwa` offline gecacht, damit die App beim Erststart sofort benutzbar ist.

---

## 6. PWA & Verifikation (`vite-plugin-pwa` + `playwright`)
- `vite-plugin-pwa` mit `registerType: 'autoUpdate'`, Web App Manifest (`display: 'standalone'`, Name, Icons, Theme-Color), iOS-Meta-Tags (`apple-mobile-web-app-capable`, `viewport-fit=cover`) und Precache für App-Shell + `public/default-plan.json`.
- Playwright-E2E-Suite (`tests/e2e.spec.ts`) in zwei Projekten:
  - **Desktop (`1440×900`):** Multi-Column-Board, Multi-Filter (`Oberteil` + Koffer), Item erstellen & zwischen Koffern verschieben, Koffer erstellen & löschen (mit Item-Umzug), Plan fixieren, JSON-Export & Re-Import.
  - **Mobile (`390×844`):** Kein horizontaler Overflow, fixierter Modus ohne Edit-Buttons, Hin-/Rückreise-Toggle, Laden-Modus-Filter, Working-Cache-Persistenz nach Reload, vollständige Funktion im Offline-Modus (`context.setOffline(true)`).