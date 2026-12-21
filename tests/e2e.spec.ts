import fs from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test.describe('Desktop (1440×900)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    void page
    test.skip(testInfo.project.name !== 'desktop', 'Nur im Desktop-Projekt')
  })

  test('Multi-Column-Board & Multi-Filter', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    page.on('pageerror', (err) => errors.push(err.message))

    await page.goto('/', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('packing-board')).toBeVisible()

    // 6 Container-Spalten, Demo-Banner & kein Page-Overflow
    await expect(page.getByTestId('demo-banner')).toBeVisible()
    await page.getByTestId('demo-banner-dismiss').click()
    await expect(page.getByTestId('demo-banner')).toHaveCount(0)

    await expect(page.locator('[data-testid^="board-column-"]')).toHaveCount(6)
    await expect(page.getByTestId('container-estimate-checked-1')).toContainText('kg')
    await expect(page.getByTestId('container-estimate-checked-1')).toContainText('/ 78 L')
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    )
    expect(noOverflow).toBe(true)

    // Demo-Item in Handgepäck 1 vorhanden
    await expect(
      page.getByTestId('board-column-carry-on-1').getByText('Ladestation (Handy / Uhr / Kopfhörer)'),
    ).toBeVisible()

    // Multi-Filter: Oberteil + Aufgabekoffer 1 -> 5 von 36
    await page.getByTestId('filter-subtype').selectOption('oberteil')
    await page.getByTestId('filter-container').selectOption('checked-1')
    await expect(page.getByTestId('packing-match-count')).toContainText('5 von 36 Artikeln')

    // Zusätzlich Freitextsuche "Strickpullover" -> 2 von 36
    await page.getByTestId('packing-search-input').fill('Strickpullover')
    await expect(page.getByTestId('packing-match-count')).toContainText('2 von 36 Artikeln')

    // Reset -> 36 von 36
    await page.getByTestId('filter-reset-btn').click()
    await expect(page.getByTestId('packing-match-count')).toContainText('36 von 36 Artikeln')
    expect(errors).toEqual([])
  })

  test('Item erstellen, Quick-Move, Drag & Drop, Koffer-CRUD & Undo', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    page.on('pageerror', (err) => errors.push(err.message))

    await page.goto('/', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('packing-board')).toBeVisible()

    // Item in checked-1 anlegen
    await page.getByTestId('add-item-col-checked-1').click()
    await page.getByTestId('item-modal-name').fill('Oslo Test-Pullover')
    await page.getByTestId('item-modal-quantity').fill('2x')
    await page.getByTestId('item-modal-submit').click()

    const newItemCard = page
      .getByTestId('board-column-checked-1')
      .locator('article', { hasText: 'Oslo Test-Pullover' })
    await expect(newItemCard).toBeVisible()
    const newItemTestId = (await newItemCard.getAttribute('data-testid')) ?? ''
    const newItemId = newItemTestId.replace('packing-item-', '')

    // Quick-Move: checked-1 -> checked-2
    await page.getByTestId(`quick-move-${newItemId}`).selectOption('checked-2')
    await expect(
      page.getByTestId('board-column-checked-2').getByTestId(newItemTestId),
    ).toBeVisible()

    // HTML5 Drag & Drop zwischen zwei sichtbaren Nachbarspalten (on-body -> carry-on-1)
    await page
      .getByTestId('packing-item-pack-001')
      .dragTo(page.getByTestId('board-column-carry-on-1').locator('header'))
    await expect(
      page.getByTestId('board-column-carry-on-1').getByTestId('packing-item-pack-001'),
    ).toBeVisible()

    // Koffer erstellen ("Ski-Bag")
    await page.getByTestId('manage-containers-btn').click()
    await page.getByTestId('add-container-btn').click()
    await page.getByTestId('container-modal-name').fill('Ski-Bag')
    await page.getByTestId('container-modal-submit').click()

    const skiBagRow = page.locator('[data-testid^="manage-container-"]', { hasText: 'Ski-Bag' })
    await expect(skiBagRow).toBeVisible()
    const skiBagId = ((await skiBagRow.getAttribute('data-testid')) ?? '').replace(
      'manage-container-',
      '',
    )
    await page.getByRole('dialog').getByRole('button', { name: 'Fertig' }).click()

    // Neues Item nach Ski-Bag verschieben
    await page.getByTestId(`quick-move-${newItemId}`).selectOption(skiBagId)
    await expect(page.getByTestId(`board-column-${skiBagId}`).getByTestId(newItemTestId)).toBeVisible()

    // Ski-Bag löschen mit Pflicht-Umzug nach checked-1
    await page.getByTestId(`delete-container-col-${skiBagId}`).click()
    await page.getByTestId('delete-container-target').selectOption('checked-1')
    await page.getByTestId('confirm-delete-container').click()

    await expect(page.getByTestId(`board-column-${skiBagId}`)).toHaveCount(0)
    await expect(
      page.getByTestId('board-column-checked-1').getByTestId(newItemTestId),
    ).toBeVisible()

    // Artikel löschen & per Toast "Rückgängig" wiederherstellen
    await page.getByTestId(`delete-item-${newItemId}`).click()
    await expect(page.getByTestId(newItemTestId)).toHaveCount(0)
    await page.getByTestId('toast-undo-btn').click()
    await expect(
      page.getByTestId('board-column-checked-1').getByTestId(newItemTestId),
    ).toBeVisible()
    expect(errors).toEqual([])
  })

  test('Fixieren, Hin-/Rückreise-Toggle & Entsperren', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('packing-board')).toBeVisible()

    // Ein Item auf Hinreise abhaken -> Dirty-Badge sichtbar
    await page.getByTestId('packing-item-pack-002').locator('button[aria-pressed]').click()
    await expect(page.getByTestId('file-dirty-badge')).toBeVisible()
    await expect(page.locator('header.lg\\:flex')).toContainText('1 / 36 erledigt')

    // Fixieren
    await page.getByTestId('desktop-lock-toggle').click()
    await expect(page.getByTestId('desktop-mode-badge')).toContainText('Fixiert')
    await expect(page.getByTestId('packing-mode-outbound')).toContainText('1/36')
    await expect(page.getByTestId('packing-mode-return')).toContainText('0/36')

    // Keine Edit-/Delete-/Add-/Move-Controls im DOM
    await expect(
      page.locator(
        '[data-testid^="edit-item-"], [data-testid^="delete-item-"], [data-testid^="quick-move-"], [data-testid="add-item-btn"], [data-testid="manage-containers-btn"], [data-testid^="edit-container-"], [data-testid^="delete-container-"]',
      ),
    ).toHaveCount(0)

    // Rückreise umschalten & unabhängig abhaken
    await page.getByTestId('packing-mode-return').click()
    await page.getByTestId('checklist-item-pack-001').locator('button').first().click()
    await expect(page.getByTestId('packing-mode-return')).toContainText('1/36')
    await expect(page.getByTestId('packing-mode-outbound')).toContainText('1/36')

    // Zurück auf Hinreise
    await page.getByTestId('packing-mode-outbound').click()
    await expect(page.getByTestId('packing-mode-outbound')).toContainText('1/36')

    // Entsperren mit Bestätigungsdialog
    await page.getByTestId('desktop-lock-toggle').click()
    await page.getByRole('dialog').getByRole('button', { name: 'Zum Bearbeiten entsperren' }).click()
    await expect(page.getByTestId('desktop-mode-badge')).toContainText('Planung')
    await expect(page.getByTestId('packing-board')).toBeVisible()
  })

  test('JSON-Export & Re-Import-Roundtrip', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('packing-board')).toBeVisible()

    // Test-Artikel mit benutzerdefiniertem Gewicht anlegen & abhaken
    await page.getByTestId('add-item-col-checked-1').click()
    await page.getByTestId('item-modal-name').fill('Export-Test-Item')
    await page.getByTestId('item-modal-weight').fill('1500')
    await page.getByTestId('item-modal-volume').fill('4.5')
    await page.getByTestId('item-modal-submit').click()
    const itemCard = page
      .getByTestId('board-column-checked-1')
      .locator('article', { hasText: 'Export-Test-Item' })
    await expect(itemCard).toContainText('1,5 kg')
    await expect(itemCard).toContainText('4,5 L')
    await itemCard.locator('button[aria-pressed]').click()
    await expect(page.locator('header.lg\\:flex')).toContainText('1 / 37 erledigt')

    // Koffer-Volumenlimit bearbeiten
    await page.getByTestId('edit-container-col-checked-1').click()
    await page.getByTestId('container-modal-volume').fill('85')
    await page.getByTestId('container-modal-submit').click()
    await expect(page.getByTestId('container-estimate-checked-1')).toContainText('/ 85 L')

    // JSON exportieren über "Weitere"-Menü & Dateistruktur prüfen
    await page.locator('aside').getByTestId('file-more-actions-btn').click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-json-btn').click(),
    ])
    const downloadPath = await download.path()
    expect(downloadPath).toBeTruthy()
    const rawJson = await fs.readFile(downloadPath!, 'utf8')
    expect(rawJson).toContain('\n  "schemaVersion": 1,')
    expect(rawJson).toContain('"stores": [')
    expect(rawJson).toContain('"windowStart": "09:00"')
    expect(rawJson).toContain('Export-Test-Item')
    expect(rawJson).toContain('"estimatedWeightG": 1500')
    expect(rawJson).toContain('"estimatedVolumeL": 4.5')
    expect(rawJson).toContain('"maxVolumeL": 85')
    expect(rawJson).not.toContain('activePhase')
    expect(rawJson).not.toContain('hideCompleted')

    // Vorlage neu laden über "Weitere"-Menü -> Test-Artikel ist weg
    await page.locator('aside').getByTestId('file-more-actions-btn').click()
    await page.locator('aside').getByRole('button', { name: 'Vorlage neu laden' }).click()
    await expect(page.locator('header.lg\\:flex')).toContainText('0 / 36 erledigt')
    await expect(page.getByText('Export-Test-Item')).toHaveCount(0)
    await expect(page.getByTestId('container-estimate-checked-1')).toContainText('/ 78 L')

    // Exportierte JSON-Datei wieder importieren
    await page.getByTestId('json-file-input').setInputFiles(downloadPath!)
    const conflictDialog = page.getByRole('dialog')
    if (await conflictDialog.isVisible().catch(() => false)) {
      await conflictDialog.getByRole('button', { name: 'Datei trotzdem laden' }).click()
    }

    await expect(page.locator('header.lg\\:flex')).toContainText('1 / 37 erledigt')
    await expect(page.getByTestId('container-estimate-checked-1')).toContainText('/ 85 L')
    await expect(
      page.getByTestId('board-column-checked-1').locator('article', { hasText: 'Export-Test-Item' }),
    ).toBeVisible()
  })

  test('Vorab, Einkauf (Kanban + Fokus), Ankunft (Kanban + Fokus) & Fixiert-Sperre', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'networkidle' })

    // Vorab
    await page.locator('aside nav button', { hasText: 'Vorab' }).click()
    await expect(page.locator('[data-testid^="plan-task-"]')).toHaveCount(3)

    // Einkaufen: Standard auf Desktop entsperrt ist Kanban-Board (4 Phasen)
    await page.locator('aside nav button', { hasText: 'Einkaufen' }).click()
    await expect(page.getByTestId('shopping-board')).toBeVisible()
    await expect(page.locator('[data-testid^="shopping-board-col-"]')).toHaveCount(4)

    // Quick-Move: shop-010 (A) -> B-sa-nachmittag und zurück
    await page.getByTestId('quick-move-shop-shop-010').selectOption('B-sa-nachmittag')
    await expect(
      page.getByTestId('shopping-board-col-B-sa-nachmittag').getByTestId('shopping-card-shop-010'),
    ).toBeVisible()

    // HTML5 Drag & Drop: shop-010 zurück nach A-sa-vormittag (Header als Ziel)
    await page
      .getByTestId('shopping-card-shop-010')
      .dragTo(page.getByTestId('shopping-board-col-A-sa-vormittag').locator('header'))
    await expect(
      page.getByTestId('shopping-board-col-A-sa-vormittag').getByTestId('shopping-card-shop-010'),
    ).toBeVisible()

    // Neue Phase anlegen ("Phase E"), Item verschieben, Phase löschen mit Migration nach A
    await page.getByTestId('board-add-shopping-phase-btn').click()
    await page.getByTestId('stage-modal-short').fill('Phase E')
    await page.getByTestId('stage-modal-title').fill('Nachbestellung')
    await page.getByTestId('stage-modal-submit').click()
    await expect(page.locator('[data-testid^="shopping-board-col-"]')).toHaveCount(5)

    const phaseECol = page.locator('[data-testid^="shopping-board-col-"]', {
      has: page.locator('h3', { hasText: 'Phase E' }),
    })
    const phaseEId = ((await phaseECol.getAttribute('data-testid')) ?? '').replace(
      'shopping-board-col-',
      '',
    )
    await page.getByTestId('quick-move-shop-shop-010').selectOption(phaseEId)
    await expect(phaseECol.getByTestId('shopping-card-shop-010')).toBeVisible()

    await page.getByTestId(`delete-shopping-phase-col-${phaseEId}`).click()
    await page.getByTestId('delete-stage-target').selectOption('A-sa-vormittag')
    await page.getByTestId('confirm-delete-stage').click()
    await expect(page.locator('[data-testid^="shopping-board-col-"]')).toHaveCount(4)
    await expect(
      page.getByTestId('shopping-board-col-A-sa-vormittag').getByTestId('shopping-card-shop-010'),
    ).toBeVisible()

    // Wechsel in Fokus-Ansicht (Split-View) & Laden-Filter prüfen
    await page.getByTestId('shopping-view-focus').click()
    await expect(page.locator('[data-testid^="shopping-item-"]')).toHaveCount(10)

    await page.getByTestId('desktop-store-filter-IKEA Furuset').click()
    await expect(page.locator('[data-testid^="shopping-item-"]')).toHaveCount(6)
    await expect(page.getByTestId('shopping-group-IKEA Furuset')).toContainText('Steckdosenleiste')
    await expect(page.getByTestId('shopping-group-IKEA Furuset')).toContainText(
      'Mülleimer fürs Zimmer',
    )

    await page.getByTestId('desktop-store-filter-Supermarkt').click()
    await expect(page.locator('[data-testid^="shopping-item-"]')).toHaveCount(2)
    await expect(page.getByTestId('shopping-group-Supermarkt')).toContainText('Wollwaschmittel')

    await page.getByTestId('shopping-item-shop-009').locator('button').first().click()
    await page.getByTestId('shopping-hide-bought').click()
    await expect(page.locator('[data-testid^="shopping-item-"]')).toHaveCount(1)

    // Ankunft: Standard auf Desktop entsperrt ist Kanban-Board (3 Abschnitte)
    await page.locator('aside nav button', { hasText: 'Ankunft' }).click()
    await expect(page.getByTestId('ankunft-board')).toBeVisible()
    await expect(page.locator('[data-testid^="ankunft-board-col-"]')).toHaveCount(3)

    // Quick-Move + DnD zwischen Abschnitten
    await page.getByTestId('quick-move-task-task-008').selectOption('tag-2-sonntag')
    await expect(
      page.getByTestId('ankunft-board-col-tag-2-sonntag').getByTestId('ankunft-card-task-008'),
    ).toBeVisible()
    await page
      .getByTestId('ankunft-card-task-008')
      .dragTo(page.getByTestId('ankunft-board-col-tag-1-einzug').locator('header'))
    await expect(
      page.getByTestId('ankunft-board-col-tag-1-einzug').getByTestId('ankunft-card-task-008'),
    ).toBeVisible()

    // Neuen Abschnitt anlegen, Aufgabe verschieben, Abschnitt löschen mit Migration
    await page.getByTestId('board-add-arrival-stage-btn').click()
    await page.getByTestId('stage-modal-short').fill('Woche 2')
    await page.getByTestId('stage-modal-title').fill('Alltag')
    await page.getByTestId('stage-modal-secondary').fill('11.–17.01.')
    await page.getByTestId('stage-modal-submit').click()
    await expect(page.locator('[data-testid^="ankunft-board-col-"]')).toHaveCount(4)

    const woche2Col = page.locator('[data-testid^="ankunft-board-col-"]', {
      has: page.locator('h3', { hasText: 'Woche 2' }),
    })
    const woche2Id = ((await woche2Col.getAttribute('data-testid')) ?? '').replace(
      'ankunft-board-col-',
      '',
    )
    await page.getByTestId('quick-move-task-task-008').selectOption(woche2Id)
    await expect(woche2Col.getByTestId('ankunft-card-task-008')).toBeVisible()

    await page.getByTestId(`delete-arrival-stage-col-${woche2Id}`).click()
    await page.getByTestId('delete-stage-target').selectOption('tag-1-einzug')
    await page.getByTestId('confirm-delete-stage').click()
    await expect(page.locator('[data-testid^="ankunft-board-col-"]')).toHaveCount(3)
    await expect(
      page.getByTestId('ankunft-board-col-tag-1-einzug').getByTestId('ankunft-card-task-008'),
    ).toBeVisible()

    // Fokus-Ansicht auf Ankunft
    await page.getByTestId('ankunft-view-focus').click()
    await expect(page.locator('[data-testid^="plan-task-"]')).toHaveCount(5)
    await page.getByTestId('desktop-stage-tag-2-sonntag').click()
    await expect(page.locator('[data-testid^="plan-task-"]')).toHaveCount(3)
    await page.getByTestId('desktop-stage-woche-1').click()
    await expect(page.locator('[data-testid^="plan-task-"]')).toHaveCount(3)

    // Fixiert-Modus erzwingt Fokus-Ansicht ohne Board-/Struktur-Controls
    await page.getByTestId('desktop-lock-toggle').click()
    await expect(page.getByTestId('ankunft-board')).toHaveCount(0)
    await expect(page.getByTestId('manage-arrival-stages-btn')).toHaveCount(0)
    await page.locator('aside nav button', { hasText: 'Einkaufen' }).click()
    await expect(page.getByTestId('shopping-board')).toHaveCount(0)
    await expect(page.getByTestId('manage-shopping-phases-btn')).toHaveCount(0)
    await expect(page.getByTestId('manage-stores-btn')).toHaveCount(0)

    // Im fixierten Modus bleibt die schreibgeschützte Timeline erreichbar (ohne Edit-Controls)
    await page.getByTestId('shopping-view-timeline').click()
    await expect(page.getByTestId('shopping-timeline')).toBeVisible()
    await expect(page.locator('[data-testid^="timeline-edit-store-"]')).toHaveCount(0)
    await expect(page.getByTestId('timeline-edit-phase-window')).toHaveCount(0)

    // Entsperren, um Öffnungszeiten-Bearbeitung & Timeline-Interaktion zu testen
    await page.getByTestId('desktop-lock-toggle').click()
    await page.getByRole('dialog').getByRole('button', { name: 'Zum Bearbeiten entsperren' }).click()
    await page.getByTestId('shopping-view-timeline').click()
    await expect(page.getByTestId('shopping-timeline')).toBeVisible()
    await expect(page.getByTestId('timeline-store-IKEA Furuset')).toContainText('10:00–11:40')
    await expect(page.getByTestId('timeline-store-IKEA Furuset')).toContainText('1 Std. 40 Min.')
    await expect(page.getByTestId('timeline-store-Supermarkt')).toContainText('09:00–11:40')
    await expect(page.getByTestId('timeline-store-Supermarkt')).toContainText('2 Std. 40 Min.')

    // Sonntag: alle 3 Phase-A-Läden geschlossen
    await page.getByTestId('timeline-day-su').click()
    await expect(page.getByTestId('timeline-store-IKEA Furuset')).toContainText('Geschlossen')
    await expect(page.getByTestId('timeline-store-Normal')).toContainText('Geschlossen')
    await expect(page.getByTestId('timeline-store-Supermarkt')).toContainText('Geschlossen')

    // Samstag: IKEA Furuset ab 11:00 -> nur 40 Min. (< 60 Min. Dauer) => "Zeit knapp"
    await page.getByTestId('timeline-day-sa').click()
    await page.getByTestId('timeline-edit-store-IKEA Furuset').click()
    await page.getByTestId('store-day-sa-open').fill('11:00')
    await page.getByTestId('store-modal-submit').click()
    await expect(page.getByTestId('timeline-store-IKEA Furuset')).toContainText('11:00–11:40')
    await expect(page.getByTestId('timeline-store-IKEA Furuset')).toContainText('40 Min.')
    await expect(page.getByTestId('timeline-store-IKEA Furuset')).toContainText('Zeit knapp')

    // Rechtliches-Modal: Impressum, Datenschutz & Lizenzen prüfen
    await page.getByTestId('legal-link-impressum').click()
    const legalDialog = page.getByRole('dialog')
    await expect(legalDialog).toContainText('§ 5 DDG')
    await expect(legalDialog).toContainText('Björn Aheimer')
    await page.getByTestId('legal-tab-privacy').click()
    await expect(legalDialog).toContainText('GitHub Pages')
    await expect(legalDialog).toContainText('TDDDG')
    await page.getByTestId('legal-tab-licenses').click()
    await expect(legalDialog).toContainText('lucide-react')
    await expect(legalDialog).toContainText('workbox')
    await legalDialog.getByRole('button', { name: 'Schließen', exact: true }).last().click()
    await expect(legalDialog).toHaveCount(0)
  })
})

test.describe('Mobile (390×844)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    void page
    test.skip(testInfo.project.name !== 'mobile', 'Nur im Mobile-Projekt')
  })

  test('Kein Overflow, Touch-Targets ≥ 44px, Fixierter Modus & Hin-/Rückreise-Toggle', async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    page.on('pageerror', (err) => errors.push(err.message))

    await page.goto('/', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('mobile-chip-all')).toBeVisible()

    // Touch-Targets prüfen
    const minHeight = await page.evaluate(() => {
      const targets = [
        ...document.querySelectorAll(
          'nav[aria-label="Phasen-Navigation"] button, [data-testid="mobile-file-button"], [data-testid^="mobile-chip-"]',
        ),
      ]
      return Math.min(...targets.map((el) => el.getBoundingClientRect().height))
    })
    expect(minHeight).toBeGreaterThanOrEqual(44)

    // Fixieren via MobileFileSheet
    await page.getByTestId('mobile-file-button').click()
    await page.getByRole('dialog').getByRole('button', { name: 'Packplan fixieren' }).click()
    await expect(page.getByTestId('packing-mode-outbound')).toBeVisible()

    // Keine Edit-Buttons sichtbar im fixierten Modus
    await expect(
      page.locator(
        '[data-testid^="edit-item-"], [data-testid^="delete-item-"], [data-testid^="quick-move-"], [data-testid="add-item-btn"], [data-testid="manage-containers-btn"]',
      ),
    ).toHaveCount(0)

    // Abhaken auf Hinreise & Wechsel auf Rückreise
    await page.locator('div.lg\\:hidden [data-testid="checklist-item-pack-014"] button').first().click()
    await expect(page.getByTestId('packing-mode-outbound')).toContainText('1/36')
    await page.getByTestId('packing-mode-return').click()
    await expect(page.getByTestId('packing-mode-return')).toContainText('0/36')

    // Alle 4 Phasen ohne horizontalen Overflow
    for (const label of ['Vorab', 'Packen', 'Einkaufen', 'Ankunft']) {
      await page.locator('nav[aria-label="Phasen-Navigation"] button', { hasText: label }).click()
      const ok = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      )
      expect(ok, `Horizontaler Overflow in Phase ${label}`).toBe(true)
    }
    expect(errors).toEqual([])
  })

  test('Laden-Modus (IKEA Furuset) & Working-Cache-Persistenz', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.locator('nav[aria-label="Phasen-Navigation"] button', { hasText: 'Einkaufen' }).click()
    await page.getByTestId('mobile-store-chip-IKEA Furuset').click()
    await expect(page.locator('[data-testid^="shopping-item-"]')).toHaveCount(6)
    await expect(page.getByTestId('shopping-group-IKEA Furuset')).toContainText('Steckdosenleiste')

    await page.getByTestId('shopping-item-shop-006').locator('button').first().click()
    await expect(page.getByTestId('shopping-item-shop-006').locator('button').first()).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    // Mobile Timeline ("Zeiten") ohne horizontalen Overflow prüfen
    await page.getByTestId('mobile-shopping-view-timeline').click()
    await expect(page.getByTestId('mobile-shopping-timeline')).toBeVisible()
    await expect(page.getByTestId('mobile-timeline-store-IKEA Furuset')).toBeVisible()
    await expect(page.getByTestId('mobile-timeline-store-Normal')).toBeVisible()
    await expect(page.getByTestId('mobile-timeline-store-Supermarkt')).toBeVisible()
    const timelineNoOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    )
    expect(timelineNoOverflow, 'Horizontaler Overflow in mobiler Timeline').toBe(true)

    await page.getByTestId('timeline-day-su').click()
    await expect(page.getByTestId('mobile-timeline-store-IKEA Furuset')).toContainText(
      'Geschlossen',
    )
    await page.getByTestId('mobile-shopping-view-focus').click()

    // Reload -> Working-Cache bewahrt Haken
    await page.reload({ waitUntil: 'networkidle' })
    await page.locator('nav[aria-label="Phasen-Navigation"] button', { hasText: 'Einkaufen' }).click()
    await expect(page.getByTestId('shopping-item-shop-006').locator('button').first()).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  test('PWA Offline-Modus (Service Worker Precache inkl. default-plan.json)', async ({
    page,
    context,
  }) => {
    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    page.on('pageerror', (err) => errors.push(err.message))

    await page.goto('/', { waitUntil: 'networkidle' })

    // Warten bis Service Worker registriert & aktiv ist
    const swReady = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false
      const reg = await navigator.serviceWorker.ready
      return Boolean(reg.active)
    })
    expect(swReady).toBe(true)

    // Einmaliger Reload, damit der Service Worker die Seite kontrolliert
    await page.reload({ waitUntil: 'networkidle' })
    const hasController = await page.evaluate(() => Boolean(navigator.serviceWorker.controller))
    expect(hasController).toBe(true)

    // Offline schalten & neu laden
    await context.setOffline(true)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('mobile-chip-all')).toBeVisible()
    await expect(page.getByTestId('offline-badge')).toBeVisible()
    await expect(page.getByTestId('mobile-chip-all')).toContainText('0/36')

    // Offline abhaken funktioniert
    await page.locator('div.lg\\:hidden [data-testid="checklist-item-pack-001"] button').first().click()
    await expect(page.getByTestId('mobile-chip-all')).toContainText('1/36')

    // Offline "Vorlage neu laden" lädt default-plan.json aus dem SW-Precache (über "Weitere")
    await page.getByTestId('mobile-file-button').click()
    // Kein doppelter direkter "Exportieren"-Button im Mobile-Sheet
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Exportieren', exact: true })).toHaveCount(0)
    await page.getByRole('dialog').getByTestId('file-more-actions-btn').click()
    await page.getByRole('dialog').getByRole('button', { name: 'Vorlage neu laden' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Vorlage laden' }).click()
    await expect(page.getByTestId('mobile-chip-all')).toContainText('0/36')

    expect(errors).toEqual([])
    await context.setOffline(false)
    await expect(page.getByTestId('offline-badge')).toHaveCount(0)

    // Mobile Legal-Modal prüfen (kein Overflow)
    await page.getByTestId('mobile-legal-privacy').click()
    const legalDialog = page.getByRole('dialog')
    await expect(legalDialog).toContainText('Datenschutzerklärung')
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    )
    expect(noOverflow).toBe(true)
    await legalDialog.getByRole('button', { name: 'Schließen', exact: true }).last().click()
  })
})
