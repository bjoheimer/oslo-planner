import { useEffect, useState } from 'react'
import { FileText, Scale, Shield, X } from 'lucide-react'
import { APP_LICENSE, THIRD_PARTY_LICENSES } from '../constants/licenses.ts'
import type { ThirdPartyLicense } from '../constants/licenses.ts'

export type LegalTab = 'impressum' | 'privacy' | 'licenses'

interface LegalModalProps {
  open: boolean
  initialTab: LegalTab
  onClose: () => void
}

function LicenseCard({ entry }: { entry: ThirdPartyLicense }) {
  return (
    <details className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-3.5 py-2.5">
      <summary className="flex min-h-[32px] cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-[var(--ink-primary)]">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate font-semibold">{entry.name}</span>
          <span className="shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 tabular-nums text-[10px] font-medium text-[var(--ink-secondary)]">
            {entry.version}
          </span>
        </span>
        <span className="shrink-0 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
          {entry.license}
        </span>
      </summary>
      <div className="mt-2.5 space-y-2 border-t border-[var(--border-hairline)] pt-2.5 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
        {entry.note && <p className="italic">{entry.note}</p>}
        <p className="font-medium text-[var(--ink-primary)]">{entry.copyright}</p>
        <pre className="whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-[var(--ink-secondary)]">
          {entry.text}
        </pre>
      </div>
    </details>
  )
}

function LegalModalContent({
  initialTab,
  onClose,
}: Omit<LegalModalProps, 'open'>) {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab)

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const tabClass = (tab: LegalTab) =>
    `inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors ${
      activeTab === tab
        ? 'bg-[var(--ink-primary)] text-white'
        : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
    }`

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14212b]/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-modal-title"
        className="flex max-h-[90svh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl sm:max-h-[86vh] sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-[var(--border-hairline)] sm:hidden"
          aria-hidden="true"
        />

        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-[var(--ink-secondary)]" aria-hidden="true" />
            <h2
              id="legal-modal-title"
              className="text-sm font-semibold text-[var(--ink-primary)]"
            >
              Rechtliches &amp; Open-Source-Lizenzen
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Rechtliche Bereiche"
          className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-4 py-2 sm:px-5"
        >
          <button
            type="button"
            role="tab"
            data-testid="legal-tab-impressum"
            aria-selected={activeTab === 'impressum'}
            onClick={() => setActiveTab('impressum')}
            className={tabClass('impressum')}
          >
            <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Impressum
          </button>
          <button
            type="button"
            role="tab"
            data-testid="legal-tab-privacy"
            aria-selected={activeTab === 'privacy'}
            onClick={() => setActiveTab('privacy')}
            className={tabClass('privacy')}
          >
            <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Datenschutz
          </button>
          <button
            type="button"
            role="tab"
            data-testid="legal-tab-licenses"
            aria-selected={activeTab === 'licenses'}
            onClick={() => setActiveTab('licenses')}
            className={tabClass('licenses')}
          >
            <Scale className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Open-Source-Lizenzen
          </button>
        </div>

        {/* Inhalt */}
        <div className="flex-1 overflow-y-auto px-4 py-4 text-xs leading-relaxed text-[var(--ink-secondary)] sm:px-5">
          {activeTab === 'impressum' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">Impressum</h3>
                <p className="mt-1">Angaben gemäß § 5 DDG:</p>
              </div>

              <div className="space-y-0.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3.5 text-[var(--ink-primary)]">
                <p className="font-semibold">Björn Aheimer</p>
                <p>Ernsthaldenstraße 49</p>
                <p>70565 Stuttgart</p>
              </div>

              <div>
                <h4 className="font-semibold text-[var(--ink-primary)]">Kontakt</h4>
                <p className="mt-1">
                  E-Mail:{' '}
                  <a
                    href="mailto:bjoheimer.legal@gmail.com"
                    className="font-medium text-[var(--accent-plan)] hover:underline"
                  >
                    bjoheimer.legal@gmail.com
                  </a>
                </p>
              </div>

              <div className="space-y-1 border-t border-[var(--border-hairline)] pt-3">
                <h4 className="font-semibold text-[var(--ink-primary)]">Projekt &amp; Lizenz</h4>
                <p>
                  Nicht-kommerzielles Open-Source- und Portfolio-Projekt, veröffentlicht unter der
                  MIT-Lizenz. Der Nutzung der im Rahmen der Impressumspflicht veröffentlichten
                  Kontaktdaten für nicht ausdrücklich angeforderte Werbung wird widersprochen.
                </p>
                <p>
                  Quellcode:{' '}
                  <a
                    href="https://github.com/bjoheimer/oslo-planner"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-[var(--accent-plan)] hover:underline"
                  >
                    github.com/bjoheimer/oslo-planner
                  </a>
                </p>
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                Datenschutzerklärung (DSGVO &amp; TDDDG)
              </h3>

              <div className="space-y-1.5 rounded-lg border border-[var(--accent-lock)]/25 bg-[var(--accent-lock-tint)]/60 p-3.5 text-[var(--ink-primary)]">
                <h4 className="font-semibold text-[var(--accent-lock)]">Kurzüberblick</h4>
                <p>
                  Der Oslo Semester Planner ist eine rein clientseitige Web-App (PWA) ohne eigenes
                  Backend, ohne Benutzerkonto, ohne Cookies, ohne Tracking- oder Analyse-Tools und
                  ohne externe Schriftarten oder CDNs. Ihre Planungsdaten verlassen Ihr Endgerät
                  nicht in Richtung des Betreibers.
                </p>
              </div>

              <section className="space-y-1.5">
                <h4 className="font-semibold text-[var(--ink-primary)]">
                  1. Verantwortlicher (Art. 4 Nr. 7 DSGVO)
                </h4>
                <p>
                  Björn Aheimer, Ernsthaldenstraße 49, 70565 Stuttgart
                  <br />
                  E-Mail:{' '}
                  <a
                    href="mailto:bjoheimer.legal@gmail.com"
                    className="font-medium text-[var(--accent-plan)] hover:underline"
                  >
                    bjoheimer.legal@gmail.com
                  </a>
                </p>
              </section>

              <section className="space-y-1.5 border-t border-[var(--border-hairline)] pt-3">
                <h4 className="font-semibold text-[var(--ink-primary)]">
                  2. Hosting über GitHub Pages (Drittland USA)
                </h4>
                <p>
                  Die statischen Programmdateien dieser Website werden über{' '}
                  <strong className="font-semibold text-[var(--ink-primary)]">GitHub Pages</strong>{' '}
                  bereitgestellt (GitHub, Inc., 88 Colin P. Kelly Jr. St., San Francisco, CA 94107,
                  USA; EU-Vertretung: GitHub B.V., Prins Bernhardplein 200, 1097 JB Amsterdam,
                  Niederlande).
                </p>
                <p>
                  Beim Aufruf erfasst GitHub technisch bedingt Server-Logdaten (z. B. IP-Adresse,
                  Datum/Uhrzeit, abgerufene Datei, Browsertyp/Betriebssystem, Referrer-URL) zur
                  sicheren und stabilen Auslieferung (Art. 6 Abs. 1 lit. f DSGVO). Die Verbindung
                  erfolgt ausschließlich TLS-/HTTPS-verschlüsselt.
                </p>
                <p>
                  GitHub, Inc. ist nach eigenen Angaben unter dem EU-US Data Privacy Framework
                  (DPF) zertifiziert. Weitere Informationen:{' '}
                  <a
                    href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-[var(--accent-plan)] hover:underline"
                  >
                    GitHub Privacy Statement
                  </a>
                  .
                </p>
              </section>

              <section className="space-y-2 border-t border-[var(--border-hairline)] pt-3">
                <h4 className="font-semibold text-[var(--ink-primary)]">
                  3. Lokale Speicherung im Endgerät (§ 25 Abs. 2 Nr. 2 TDDDG)
                </h4>
                <ul className="list-disc space-y-1.5 pl-4">
                  <li>
                    <strong className="font-semibold text-[var(--ink-primary)]">
                      localStorage &amp; IndexedDB:
                    </strong>{' '}
                    Speichern Ihren Arbeitsstand temporär als Offline-Working-Cache (in
                    Chromium-Browsern inkl. des lokalen <code>FileSystemFileHandle</code>), damit
                    Änderungen bei Tab-Reloads nicht verloren gehen.
                  </li>
                  <li>
                    <strong className="font-semibold text-[var(--ink-primary)]">
                      Service Worker / Cache Storage:
                    </strong>{' '}
                    Speichert ausschließlich die App-Shell sowie die anonyme Demo-Vorlage (
                    <code>default-plan.json</code>) für die Offline-Nutzung.
                  </li>
                  <li>
                    <strong className="font-semibold text-[var(--ink-primary)]">
                      File System Access API &amp; Web Share API:
                    </strong>{' '}
                    Dateizugriffe, Downloads und Exporte (<code>oslo-plan.json</code>) erfolgen
                    ausschließlich nach Ihrer ausdrücklichen Aktion und werden nicht an Server des
                    Betreibers übermittelt.
                  </li>
                </ul>
                <p>
                  Ein Einwilligungs-Banner ist nicht erforderlich, da sämtliche lokalen
                  Speicherzugriffe technisch unbedingt für die ausdrücklich gewünschte Speicher- und
                  Offline-Funktion erforderlich sind (§ 25 Abs. 2 Nr. 2 TDDDG). Sie können alle
                  lokal gespeicherten Daten jederzeit in den Browser-Einstellungen (Website-Daten /
                  Cache löschen) entfernen.
                </p>
              </section>

              <section className="space-y-1.5 border-t border-[var(--border-hairline)] pt-3">
                <h4 className="font-semibold text-[var(--ink-primary)]">
                  4. Optionale Kartenansicht (OpenStreetMap, 2-Klick-Lösung)
                </h4>
                <p>
                  Die Routenberechnung selbst erfolgt vollständig lokal und offline in Ihrem
                  Browser. Kartenkacheln von{' '}
                  <strong className="font-semibold text-[var(--ink-primary)]">
                    OpenStreetMap
                  </strong>{' '}
                  (<code>tile.openstreetmap.org</code>, betrieben von der OpenStreetMap Foundation,
                  St John&apos;s Innovation Centre, Cowley Road, Cambridge, CB4 0WS, UK) werden{' '}
                  <strong className="font-semibold text-[var(--ink-primary)]">
                    nicht automatisch
                  </strong>{' '}
                  geladen, sondern erst nach Ihrem ausdrücklichen Klick auf „OpenStreetMap-Karte
                  laden“ (Art. 6 Abs. 1 lit. a DSGVO).
                </p>
                <p>
                  Erst ab diesem Moment übermittelt Ihr Browser technisch bedingt Ihre IP-Adresse
                  und den User-Agent an die OpenStreetMap Foundation (ohne Cookies durch unsere
                  App). Kartendaten stehen unter der Open Database License (ODbL),{' '}
                  <code>© OpenStreetMap-Mitwirkende</code>. Weitere Informationen:{' '}
                  <a
                    href="https://osmfoundation.org/wiki/Privacy_Policy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-[var(--accent-plan)] hover:underline"
                  >
                    OSMF Privacy Policy
                  </a>
                  .
                </p>
              </section>

              <section className="space-y-1.5 border-t border-[var(--border-hairline)] pt-3">
                <h4 className="font-semibold text-[var(--ink-primary)]">
                  5. Ihre Rechte (Art. 15–21, 77 DSGVO)
                </h4>
                <p>
                  Sie haben gegenüber dem Verantwortlichen das Recht auf Auskunft, Berichtigung,
                  Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit sowie auf
                  Widerspruch gegen eine Verarbeitung auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO
                  (Art. 21 DSGVO). Zudem steht Ihnen ein Beschwerderecht bei einer
                  Datenschutzaufsichtsbehörde zu (z. B. Landesbeauftragter für den Datenschutz und
                  die Informationsfreiheit Baden-Württemberg). Da diese App keine Planungsdaten
                  serverseitig speichert, liegen dem Betreiber keine entsprechenden Inhaltsdaten
                  vor.
                </p>
              </section>

              <section className="space-y-1 border-t border-[var(--border-hairline)] pt-3">
                <h4 className="font-semibold text-[var(--ink-primary)]">
                  6. Hinweis zu Markennamen in der Demo-Vorlage
                </h4>
                <p>
                  In der Demo-Vorlage genannte Laden- oder Ortsnamen (z. B. IKEA, Normal, Kiwi,
                  Rema 1000) dienen ausschließlich der geografischen und praktischen Orientierung
                  und stehen in keiner geschäftlichen Verbindung zum Projekt.
                </p>
              </section>
            </div>
          )}

          {activeTab === 'licenses' && (
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                  Open-Source-Lizenzen
                </h3>
                <p className="mt-1">
                  Übersicht der eigenen Lizenz sowie aller im Production-Bundle enthaltenen
                  Drittanbieter-Bibliotheken (ausschließlich MIT/ISC/BSD-2-Clause, keine
                  Copyleft-Lizenzen).
                </p>
              </div>
              <div className="space-y-2">
                <LicenseCard entry={APP_LICENSE} />
                {THIRD_PARTY_LICENSES.map((entry) => (
                  <LicenseCard key={entry.name} entry={entry} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5 sm:py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-md bg-[var(--ink-primary)] px-4 text-sm font-medium text-white transition-opacity hover:opacity-90 sm:min-h-[36px] sm:text-xs"
          >
            Schließen
          </button>
        </div>
      </div>
    </div>
  )
}

export function LegalModal(props: LegalModalProps) {
  if (!props.open) return null
  return (
    <LegalModalContent
      key={props.initialTab}
      initialTab={props.initialTab}
      onClose={props.onClose}
    />
  )
}
