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

    // Board: Sortierung nach Gewicht anwenden & als Reihenfolge übernehmen
    const checked1Col = page.getByTestId('board-column-checked-1')
    const getBoardIds = () =>
      checked1Col
        .locator('article[data-testid^="packing-item-"]')
        .evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')))

    await page.getByTestId('packing-sort-select').selectOption('weight-desc')
    const weightSortedIds = await getBoardIds()
    await expect(page.getByTestId('packing-apply-sort-btn')).toBeVisible()
    await page.getByTestId('packing-apply-sort-btn').click()
    await expect(page.getByTestId('packing-sort-select')).toHaveValue('manual')
    await expect(page.getByTestId('packing-apply-sort-btn')).toHaveCount(0)
    expect(await getBoardIds()).toEqual(weightSortedIds)

    // Board: Manuelles Umsortieren per Buttons + Same-Column Drag & Drop
    const firstBoardId = weightSortedIds[0]!.replace('packing-item-', '')
    const secondBoardId = weightSortedIds[1]!.replace('packing-item-', '')
    await checked1Col.getByTestId(`move-packing-down-${firstBoardId}`).click()
    const afterBoardDown = await getBoardIds()
    expect(afterBoardDown[0]).toBe(`packing-item-${secondBoardId}`)
    expect(afterBoardDown[1]).toBe(`packing-item-${firstBoardId}`)
    await checked1Col.getByTestId(`move-packing-up-${firstBoardId}`).click()
    const afterBoardUp = await getBoardIds()
    expect(afterBoardUp[0]).toBe(`packing-item-${firstBoardId}`)

    await checked1Col
      .getByTestId(`packing-item-${firstBoardId}`)
      .dragTo(checked1Col.getByTestId(`packing-item-${secondBoardId}`))
    const afterBoardDrag = await getBoardIds()
    expect(afterBoardDrag[0]).toBe(`packing-item-${secondBoardId}`)
    expect(afterBoardDrag[1]).toBe(`packing-item-${firstBoardId}`)

    // Listenansicht: Sortierung nach Name (A–Z) & manuelles Umsortieren
    await page.getByTestId('view-mode-list').click()
    const desktopList = page.locator('div.hidden.lg\\:block')
    const checked1List = desktopList.getByTestId('checklist-group-checked-1')
    const getListIds = () =>
      checked1List
        .locator('li[data-testid^="checklist-item-"]')
        .evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')))

    await page.getByTestId('packing-sort-select').selectOption('name-asc')
    const listNames = await checked1List
      .locator('li[data-testid^="checklist-item-"] span.text-sm')
      .evaluateAll((els) => els.map((el) => el.textContent?.trim() ?? ''))
    const expectedAlpha = listNames.slice().sort((a, b) => a.localeCompare(b, 'de'))
    expect(listNames).toEqual(expectedAlpha)
    await expect(checked1List.getByTestId(`move-packing-down-${firstBoardId}`)).toBeDisabled()

    await page.getByTestId('packing-sort-select').selectOption('manual')
    const manualListBefore = await getListIds()
    const listFirst = manualListBefore[0]!.replace('checklist-item-', '')
    const listSecond = manualListBefore[1]!.replace('checklist-item-', '')
    await checked1List.getByTestId(`move-packing-down-${listFirst}`).click()
    const manualListAfter = await getListIds()
    expect(manualListAfter[0]).toBe(`checklist-item-${listSecond}`)
    expect(manualListAfter[1]).toBe(`checklist-item-${listFirst}`)
    await checked1List.getByTestId(`move-packing-up-${listFirst}`).click()
    expect((await getListIds())[0]).toBe(`checklist-item-${listFirst}`)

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

    // Keine Edit-/Delete-/Add-/Move-/Reorder-Controls im DOM
    await expect(
      page.locator(
        '[data-testid^="edit-item-"], [data-testid^="delete-item-"], [data-testid^="quick-move-"], [data-testid^="move-packing-up-"], [data-testid^="move-packing-down-"], [data-testid="packing-apply-sort-btn"], [data-testid="add-item-btn"], [data-testid="manage-containers-btn"], [data-testid^="edit-container-"], [data-testid^="delete-container-"]',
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
    expect(rawJson).toContain('"tripStages": [')
    expect(rawJson).toContain('"stores": [')
    expect(rawJson).toContain('"linkedStore": "IKEA Furuset"')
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

  test('Vorab & einheitlicher Fahrplan (Stopps, Einkaufsliste, Öffnungszeiten & Fixiert)', async ({
    page,
  }) => {
    const externalRequests: string[] = []
    page.on('request', (req) => {
      const url = req.url()
      if (/^https?:\/\//.test(url) && !url.startsWith('http://127.0.0.1') && !url.startsWith('http://localhost')) {
        externalRequests.push(url)
      }
    })

    await page.goto('/', { waitUntil: 'networkidle' })

    // 3 Haupttabs in der Sidebar
    await expect(page.locator('aside nav button')).toHaveCount(3)

    // Vorab
    await page.locator('aside nav button', { hasText: 'Vorab' }).click()
    await expect(page.locator('[data-testid^="plan-task-"]')).toHaveCount(3)

    // Fahrplan: Desktop-Kanban (4 Etappen) & alle 18 Artikel eingeplant
    await page.locator('aside nav button', { hasText: 'Fahrplan' }).click()
    await expect(page.getByTestId('trip-board')).toBeVisible()
    await expect(page.locator('[data-testid^="trip-board-col-"]')).toHaveCount(4)
    await expect(page.getByTestId('shopping-coverage-banner')).toContainText(
      'Alle 18 Einkaufsartikel sind in Stopps eingeplant.',
    )

    // Klick auf IKEA Furuset Stopp öffnet fokussiertes Laden-Sheet mit 6 Artikeln
    await page.getByTestId('trip-card-task-005').getByTestId('open-stop-task-005').click()
    const sheet = page.getByTestId('store-stop-sheet')
    await expect(sheet).toBeVisible()
    await expect(sheet.locator('[data-testid^="stop-sheet-item-"]')).toHaveCount(6)
    await expect(sheet).toContainText('Steckdosenleiste')
    for (const id of ['shop-001', 'shop-002', 'shop-003', 'shop-004', 'shop-005', 'shop-006']) {
      await sheet.getByTestId(`stop-sheet-item-${id}`).locator('button').first().click()
    }
    await expect(sheet.getByTestId('stop-sheet-complete-banner')).toBeVisible()
    await sheet.getByTestId('store-stop-sheet-close').click()
    await expect(sheet).toHaveCount(0)
    await expect(page.getByTestId('trip-card-task-005')).toContainText('6/6 Artikel')

    // Reihenfolge innerhalb einer Etappe ändern (Buttons + Same-Column Drag & Drop)
    const tag1Col = page.getByTestId('trip-board-col-tag-1-einzug')
    const getTag1CardIds = () =>
      tag1Col
        .locator('article[data-testid^="trip-card-"]')
        .evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')))

    const initialIds = await getTag1CardIds()
    expect(initialIds.indexOf('trip-card-task-004')).toBeLessThan(
      initialIds.indexOf('trip-card-task-005'),
    )
    await tag1Col.getByTestId('move-task-down-task-004').click()
    const afterDownIds = await getTag1CardIds()
    expect(afterDownIds.indexOf('trip-card-task-005')).toBeLessThan(
      afterDownIds.indexOf('trip-card-task-004'),
    )
    await tag1Col.getByTestId('move-task-up-task-004').click()
    const afterUpIds = await getTag1CardIds()
    expect(afterUpIds.indexOf('trip-card-task-004')).toBeLessThan(
      afterUpIds.indexOf('trip-card-task-005'),
    )

    await tag1Col
      .getByTestId('trip-card-task-004')
      .dragTo(tag1Col.getByTestId('trip-card-task-005'))
    const afterDragIds = await getTag1CardIds()
    expect(afterDragIds.indexOf('trip-card-task-005')).toBeLessThan(
      afterDragIds.indexOf('trip-card-task-004'),
    )
    await tag1Col.getByTestId('move-task-up-task-004').click()
    const restoredIds = await getTag1CardIds()
    expect(restoredIds.indexOf('trip-card-task-004')).toBeLessThan(
      restoredIds.indexOf('trip-card-task-005'),
    )

    // Aufgabe mit Koordinaten anlegen & später in Route & Karte prüfen
    await page.getByTestId('board-add-task-details-tag-1-einzug').click()
    await page.getByTestId('task-modal-title').fill('Schlüsselübergabe Test')
    await page.locator('details summary', { hasText: 'Standort-Koordinaten' }).click()
    await page.getByTestId('task-modal-lat').fill('59.9537')
    await page.getByTestId('task-modal-lng').fill('10.7289')
    await page.getByTestId('task-modal-submit').click()
    await expect(tag1Col).toContainText('Schlüsselübergabe Test')

    // Quick-Move + Drag & Drop einer normalen Aufgabe zwischen Etappen
    await page.getByTestId('quick-move-task-task-009').selectOption('tag-1-einzug')
    await expect(
      page.getByTestId('trip-board-col-tag-1-einzug').getByTestId('trip-card-task-009'),
    ).toBeVisible()
    await page
      .getByTestId('trip-card-task-009')
      .dragTo(page.getByTestId('trip-board-col-tag-2-sonntag').locator('header'))
    await expect(
      page.getByTestId('trip-board-col-tag-2-sonntag').getByTestId('trip-card-task-009'),
    ).toBeVisible()

    // Neue Etappe anlegen ("Woche 2"), Aufgabe verschieben, löschen mit Migration
    await page.getByTestId('board-add-trip-stage-btn').click()
    await page.getByTestId('stage-modal-short').fill('Woche 2')
    await page.getByTestId('stage-modal-title').fill('Alltag')
    await page.getByTestId('stage-modal-submit').click()
    await expect(page.locator('[data-testid^="trip-board-col-"]')).toHaveCount(5)

    const woche2Col = page.locator('[data-testid^="trip-board-col-"]', {
      has: page.locator('h3', { hasText: 'Woche 2' }),
    })
    const woche2Id = ((await woche2Col.getAttribute('data-testid')) ?? '').replace(
      'trip-board-col-',
      '',
    )
    await page.getByTestId('quick-move-task-task-009').selectOption(woche2Id)
    await expect(woche2Col.getByTestId('trip-card-task-009')).toBeVisible()

    await page.getByTestId(`delete-trip-stage-col-${woche2Id}`).click()
    await page.getByTestId('delete-stage-target').selectOption('tag-2-sonntag')
    await page.getByTestId('confirm-delete-stage').click()
    await expect(page.locator('[data-testid^="trip-board-col-"]')).toHaveCount(4)

    // Einkaufsliste (Gesamtüberblick): Artikel unzugeordnet loggen -> Guard warnt -> zuordnen -> grün
    await page.getByTestId('fahrplan-tab-einkauf').click()
    await expect(page.getByTestId('shopping-catalog')).toBeVisible()
    await page.getByTestId('catalog-quick-add-name').fill('Spülbürste')
    await page.getByTestId('catalog-quick-add-store').fill('Normal')
    await page.getByTestId('catalog-quick-add-stage').selectOption('unassigned')
    await page.getByTestId('catalog-quick-add-submit').click()

    const spuelRow = page.locator('[data-testid^="catalog-item-"]', { hasText: 'Spülbürste' })
    const spuelId = ((await spuelRow.getAttribute('data-testid')) ?? '').replace(
      'catalog-item-',
      '',
    )

    await page.getByTestId('fahrplan-tab-ablauf').click()
    await expect(page.getByTestId('shopping-coverage-banner')).toContainText(
      '1 Artikel noch keinem Stopp zugeordnet',
    )

    await page.getByTestId('fahrplan-tab-einkauf').click()
    await page.getByTestId(`catalog-assign-stage-${spuelId}`).selectOption('tag-1-einzug')
    await page.getByTestId('fahrplan-tab-ablauf').click()
    await expect(page.getByTestId('shopping-coverage-banner')).toContainText(
      'Alle 19 Einkaufsartikel sind in Stopps eingeplant.',
    )

    // Öffnungszeiten-Check Modal (C2 Timeline)
    await page.getByTestId('open-timeline-btn').click()
    await expect(page.getByTestId('trip-timeline-modal')).toBeVisible()
    await expect(page.getByTestId('timeline-store-IKEA Furuset')).toContainText('10:00–18:00')
    await page.getByTestId('timeline-day-su').click()
    await expect(page.getByTestId('timeline-store-IKEA Furuset')).toContainText('Geschlossen')
    await page.getByTestId('timeline-day-sa').click()
    await page.getByTestId('timeline-edit-store-IKEA Furuset').click()
    await page.getByTestId('store-day-sa-open').fill('11:00')
    await page.getByTestId('store-modal-submit').click()
    await expect(page.getByTestId('timeline-store-IKEA Furuset')).toContainText('11:00–18:00')
    await page.getByTestId('trip-timeline-modal').getByRole('button', { name: 'Schließen' }).first().click()
    await expect(page.getByTestId('trip-timeline-modal')).toHaveCount(0)

    // Route & Karte Modal: Offline-Optimierung & 0 externe Requests vor 2-Klick-Consent
    await page.getByTestId('open-route-map-btn').click()
    const routeModal = page.getByTestId('trip-route-modal')
    await expect(routeModal).toBeVisible()
    await expect(routeModal.getByTestId('route-stop-list')).toContainText('IKEA Furuset')
    await expect(routeModal.getByTestId('route-stop-list')).toContainText('Schlüsselübergabe Test')
    await expect(routeModal).toContainText('km')
    await expect(routeModal.getByTestId('osm-privacy-gate')).toBeVisible()
    expect(externalRequests).toEqual([])

    // 2-Klick OpenStreetMap mit stubbed Tiles testen
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
          'base64',
        ),
      }),
    )
    await routeModal.getByTestId('load-osm-map-btn').click()
    await expect(routeModal.getByTestId('osm-map-container')).toBeVisible()
    await expect(routeModal.locator('.leaflet-container')).toBeVisible()
    await expect(routeModal).toContainText('OpenStreetMap')
    await routeModal.getByTestId('unload-osm-map-btn').click()
    await expect(routeModal.getByTestId('osm-privacy-gate')).toBeVisible()
    await routeModal.getByRole('button', { name: 'Schließen' }).first().click()
    await expect(routeModal).toHaveCount(0)

    // Fixierter Modus: lineare Schritt-Ansicht ohne CRUD- oder Umsortier-Controls
    await page.getByTestId('desktop-lock-toggle').click()
    await expect(page.getByTestId('trip-board')).toHaveCount(0)
    await expect(page.getByTestId('trip-step-view')).toBeVisible()
    await expect(page.getByTestId('manage-trip-stages-btn')).toHaveCount(0)
    await expect(page.getByTestId('manage-stores-btn')).toHaveCount(0)
    await expect(page.locator('[data-testid^="move-task-up-"], [data-testid^="move-task-down-"]')).toHaveCount(0)

    // Route & Karte im fixierten Modus ist read-only (kein Übernehmen / keine Start-Auswahl)
    await page.getByTestId('open-route-map-btn').click()
    await expect(page.getByTestId('trip-route-modal')).toBeVisible()
    await expect(page.getByTestId('apply-optimized-route-btn')).toHaveCount(0)
    await expect(page.getByTestId('route-start-select')).toHaveCount(0)
    await page.getByTestId('trip-route-modal').getByRole('button', { name: 'Schließen' }).first().click()

    // Im fixierten Modus öffnet Klick auf Supermarkt-Stopp das read-only Sheet
    await page.getByTestId('open-stop-task-004').click()
    const lockedSheet = page.getByTestId('store-stop-sheet')
    await expect(lockedSheet).toBeVisible()
    await expect(lockedSheet.getByTestId('stop-sheet-quick-add-name')).toHaveCount(0)
    await lockedSheet.getByTestId('stop-sheet-item-shop-009').locator('button').first().click()
    await lockedSheet.getByTestId('store-stop-sheet-close').click()
    await expect(page.getByTestId('trip-step-task-004')).toContainText('1/2 Artikel')

    // Rechtliches-Modal: Impressum, Datenschutz & Lizenzen prüfen
    await page.getByTestId('legal-link-impressum').click()
    const legalDialog = page.getByRole('dialog')
    await expect(legalDialog).toContainText('§ 5 DDG')
    await expect(legalDialog).toContainText('Björn Aheimer')
    await page.getByTestId('legal-tab-privacy').click()
    await expect(legalDialog).toContainText('GitHub Pages')
    await expect(legalDialog).toContainText('TDDDG')
    await expect(legalDialog).toContainText('OpenStreetMap')
    await page.getByTestId('legal-tab-licenses').click()
    await expect(legalDialog).toContainText('lucide-react')
    await expect(legalDialog).toContainText('leaflet')
    await expect(legalDialog).toContainText('BSD-2-Clause')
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

    // Mobile Packliste entsperrt: manuelles Umsortieren & Sortier-Dropdown im Filter-Drawer
    const mobilePackingList = page.locator('div.lg\\:hidden')
    const getMobileOnBodyIds = () =>
      mobilePackingList
        .getByTestId('checklist-group-on-body')
        .locator('li[data-testid^="checklist-item-"]')
        .evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')))
    const mobilePackingInitial = await getMobileOnBodyIds()
    expect(mobilePackingInitial[0]).toBe('checklist-item-pack-001')
    expect(mobilePackingInitial[1]).toBe('checklist-item-pack-002')
    await mobilePackingList.getByTestId('move-packing-down-pack-001').click()
    const mobilePackingSwapped = await getMobileOnBodyIds()
    expect(mobilePackingSwapped[0]).toBe('checklist-item-pack-002')
    await mobilePackingList.getByTestId('move-packing-up-pack-001').click()
    expect((await getMobileOnBodyIds())[0]).toBe('checklist-item-pack-001')

    await page.getByRole('button', { name: /Filter/ }).click()
    await page.getByTestId('mobile-packing-sort-select').selectOption('name-asc')
    await expect(page.getByTestId('mobile-packing-apply-sort-btn')).toBeVisible()
    const mobileSortNoOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    )
    expect(mobileSortNoOverflow, 'Horizontaler Overflow mit Mobile-Sortierung').toBe(true)
    await page.getByTestId('mobile-packing-sort-select').selectOption('manual')
    await page.getByRole('button', { name: /Filter/ }).click()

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

    // Keine Edit-/Reorder-Buttons sichtbar im fixierten Modus
    await expect(
      page.locator(
        '[data-testid^="edit-item-"], [data-testid^="delete-item-"], [data-testid^="quick-move-"], [data-testid^="move-packing-up-"], [data-testid^="move-packing-down-"], [data-testid="packing-apply-sort-btn"], [data-testid="add-item-btn"], [data-testid="manage-containers-btn"]',
      ),
    ).toHaveCount(0)

    // Abhaken auf Hinreise & Wechsel auf Rückreise
    await page.locator('div.lg\\:hidden [data-testid="checklist-item-pack-014"] button').first().click()
    await expect(page.getByTestId('packing-mode-outbound')).toContainText('1/36')
    await page.getByTestId('packing-mode-return').click()
    await expect(page.getByTestId('packing-mode-return')).toContainText('0/36')

    // Alle 3 Phasen ohne horizontalen Overflow
    for (const label of ['Vorab', 'Packen', 'Fahrplan']) {
      await page.locator('nav[aria-label="Phasen-Navigation"] button', { hasText: label }).click()
      const ok = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      )
      expect(ok, `Horizontaler Overflow in Phase ${label}`).toBe(true)
    }
    // Im fixierten mobilen Fahrplan öffnet Tipp auf Laden-Stopp direkt die Einkaufsliste
    await page.getByTestId('trip-step-task-005').getByTestId('open-stop-task-005').click()
    await expect(page.getByTestId('store-stop-sheet')).toBeVisible()
    await expect(page.getByTestId('store-stop-sheet')).toContainText('IKEA Furuset')
    await page.getByTestId('store-stop-sheet-close').click()
    await expect(
      page.locator('[data-testid^="move-task-up-"], [data-testid^="move-task-down-"]'),
    ).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('Fahrplan Laden-Stopp-Sheet (IKEA Furuset), Öffnungszeiten & Working-Cache', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.locator('nav[aria-label="Phasen-Navigation"] button', { hasText: 'Fahrplan' }).click()
    await expect(page.getByTestId('trip-step-view')).toBeVisible()

    // Mobile: Reihenfolge innerhalb der Etappe ändern (Buttons) & kein Overflow
    const mobileStepList = page.getByTestId('trip-step-view').getByTestId('trip-step-list')
    const getMobileIds = () =>
      mobileStepList
        .locator('li[data-testid^="trip-step-"]')
        .evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')))
    const mobileInitialIds = await getMobileIds()
    expect(mobileInitialIds.indexOf('trip-step-task-004')).toBeLessThan(
      mobileInitialIds.indexOf('trip-step-task-005'),
    )
    await mobileStepList.getByTestId('move-task-down-task-004').click()
    const mobileAfterDown = await getMobileIds()
    expect(mobileAfterDown.indexOf('trip-step-task-005')).toBeLessThan(
      mobileAfterDown.indexOf('trip-step-task-004'),
    )
    await mobileStepList.getByTestId('move-task-up-task-004').click()
    const mobileRestored = await getMobileIds()
    expect(mobileRestored.indexOf('trip-step-task-004')).toBeLessThan(
      mobileRestored.indexOf('trip-step-task-005'),
    )
    const mobileReorderNoOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    )
    expect(mobileReorderNoOverflow, 'Horizontaler Overflow in TripStepView mit Umsortier-Buttons').toBe(true)

    // Tipp auf IKEA Furuset Stopp öffnet fokussiertes Laden-Sheet
    await page.getByTestId('trip-step-task-005').getByTestId('open-stop-task-005').click()
    const sheet = page.getByTestId('store-stop-sheet')
    await expect(sheet).toBeVisible()
    await expect(sheet.locator('[data-testid^="stop-sheet-item-"]')).toHaveCount(6)
    await expect(sheet).toContainText('Steckdosenleiste')

    await sheet.getByTestId('stop-sheet-item-shop-006').locator('button').first().click()
    await expect(
      sheet.getByTestId('stop-sheet-item-shop-006').locator('button').first(),
    ).toHaveAttribute('aria-pressed', 'true')
    await sheet.getByTestId('store-stop-sheet-close').click()
    await expect(page.getByTestId('trip-step-task-005')).toContainText('1/6 Artikel')

    // Mobile Öffnungszeiten-Modal ohne horizontalen Overflow
    await page.getByTestId('open-timeline-btn').click()
    await expect(page.getByTestId('mobile-shopping-timeline')).toBeVisible()
    const timelineNoOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    )
    expect(timelineNoOverflow, 'Horizontaler Overflow in mobiler Timeline').toBe(true)
    await page.getByTestId('timeline-day-su').click()
    await expect(page.getByTestId('mobile-timeline-store-IKEA Furuset')).toContainText(
      'Geschlossen',
    )
    // Tipp direkt auf den Ladennamen im Öffnungszeiten-Modal öffnet das StoreStopSheet
    await page.getByTestId('mobile-timeline-open-IKEA Furuset').click()
    await expect(page.getByTestId('trip-timeline-modal')).toHaveCount(0)
    await expect(page.getByTestId('store-stop-sheet')).toBeVisible()
    await expect(page.getByTestId('store-stop-sheet')).toContainText('IKEA Furuset')
    await page.getByTestId('store-stop-sheet-close').click()

    // In der Einkaufsliste (Gruppierung Nach Laden) öffnet Tipp auf Laden-Kopf das Sheet
    await page.getByTestId('fahrplan-tab-einkauf').click()
    await page.getByTestId('catalog-open-store-IKEA Furuset').click()
    await expect(page.getByTestId('store-stop-sheet')).toBeVisible()
    await expect(page.getByTestId('store-stop-sheet')).toContainText('IKEA Furuset')
    await page.getByTestId('store-stop-sheet-close').click()
    await page.getByTestId('fahrplan-tab-ablauf').click()

    // Mobile Route & Karte Modal ohne horizontalen Overflow und 0 externe Requests
    const mobileExternal: string[] = []
    const onReq = (req: import('@playwright/test').Request) => {
      const url = req.url()
      if (/^https?:\/\//.test(url) && !url.startsWith('http://127.0.0.1') && !url.startsWith('http://localhost')) {
        mobileExternal.push(url)
      }
    }
    page.on('request', onReq)
    await page.getByTestId('open-route-map-btn').click()
    await expect(page.getByTestId('trip-route-modal')).toBeVisible()
    await expect(page.getByTestId('osm-privacy-gate')).toBeVisible()
    const routeNoOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    )
    expect(routeNoOverflow, 'Horizontaler Overflow in Route & Karte').toBe(true)
    expect(mobileExternal).toEqual([])
    page.off('request', onReq)
    await page.getByTestId('trip-route-modal').getByRole('button', { name: 'Schließen' }).first().click()

    // Reload -> Working-Cache bewahrt Haken im Stopp-Sheet
    await page.reload({ waitUntil: 'networkidle' })
    await page.locator('nav[aria-label="Phasen-Navigation"] button', { hasText: 'Fahrplan' }).click()
    await expect(page.getByTestId('trip-step-task-005')).toContainText('1/6 Artikel')
    await page.getByTestId('trip-step-task-005').getByTestId('open-stop-task-005').click()
    await expect(
      page.getByTestId('store-stop-sheet').getByTestId('stop-sheet-item-shop-006').locator('button').first(),
    ).toHaveAttribute('aria-pressed', 'true')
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
