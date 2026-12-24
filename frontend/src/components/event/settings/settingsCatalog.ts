import type {
    EventAppId,
    SettingsSectionId,
    SettingsWorkplace,
} from '../../../pages/event/eventApps.ts'

/**
 * Der Katalog der Einstellungen (Spec 4.6): jede Einstellung der Einstellungsseite genau einmal,
 * mit Abschnitt, Bezeichnung, Satz und Stichwörtern für die Suche. Die Zeilen holen Bezeichnung und
 * Satz von hier (`useSettingText`), die Suche (`settingsSearchLogic.ts`) und der Schnellsprung
 * ebenso – es gibt keine zweite Quelle für diese Texte.
 *
 * Stichwörter sind Suchhilfe, keine Anzeige: Wörter, die Leute tippen, ohne die Bezeichnung zu
 * kennen („Deadline“ → Meldezeitraum, „IBAN“ → Bankverbindung). Sie sind nicht übersetzt.
 *
 * Ob jemand einen Eintrag sieht, entscheidet allein der Abschnitt (App-Verzeichnis,
 * `visibleSettingsSectionIds`) bzw. für die Arbeitsplätze `settingsNav`.
 */

export type SettingsCatalogEntry = {
    id: string
    section: SettingsSectionId
    labelKey: string
    effectKey: string
    keywords?: readonly string[]
    /**
     * Nur „Dieses Gerät“: die App, zu der die Zeile gehört. Der Abschnitt zeigt je App nur ihren
     * Teil (`deviceSettingsApps`), die Suche ebenso (`settingsCatalogFor`).
     */
    deviceApp?: EventAppId
}

/** „Zeitnahme einrichten ↗“, „Livestream einrichten ↗“: kein Abschnitt, ein Weg in den Arbeitsplatz. */
export type SettingsWorkplaceEntry = {
    id: string
    workplace: SettingsWorkplace
    labelKey: string
    effectKey: string
    keywords?: readonly string[]
}

const raceOffice = <S extends SettingsSectionId, K extends string>(
    section: S,
    key: K,
    keywords: readonly string[],
) => ({
    id: `${section}.${key}` as `${S}.${K}`,
    section,
    labelKey: `settings.raceOffice.${key}.label`,
    effectKey: `settings.raceOffice.${key}.effect`,
    keywords,
})

const setup = <S extends SettingsSectionId, K extends string>(
    section: S,
    key: K,
    keywords: readonly string[],
) => ({
    id: `${section}.${key}` as `${S}.${K}`,
    section,
    labelKey: `settings.setup.${key}.label`,
    effectKey: `settings.setup.${key}.effect`,
    keywords,
})

const app = <A extends string>(id: A, keywords: readonly string[]) => ({
    id: `apps.${id}` as `apps.${A}`,
    section: 'apps' as const,
    labelKey: `apps.ids.${id}.name`,
    effectKey: `settings.setup.apps.${id}`,
    keywords: ['App', 'aktivieren', 'einschalten', 'abschalten', ...keywords],
})

export const SETTINGS_CATALOG = [
    // Veranstaltung
    setup('basics', 'name', ['Titel', 'Veranstaltungsname', 'Regatta', 'title']),
    setup('basics', 'description', ['Text', 'Info', 'Beschreibungstext']),
    setup('basics', 'location', ['Adresse', 'Austragungsort', 'Revier', 'Gewässer', 'venue']),
    setup('basics', 'challenge', ['Challenge', 'Modus']),
    setup('publication', 'published', ['öffentlich', 'sichtbar', 'online', 'freischalten']),
    setup('publication', 'documents', ['Ausschreibung', 'PDF', 'Datei', 'Anhang', 'Download']),
    app('raceOffice', ['Regattabüro']),
    app('referee', ['Schiedsrichter', 'Dashboard', 'Steg']),
    app('timing', ['Zeitmessung', 'Leitstand', 'Posten']),
    app('boards', ['Bildschirm', 'Monitor', 'Board']),
    app('speaker', ['Moderation', 'Kommentator']),
    app('livestream', ['Stream', 'Regie', 'OBS', 'Wirecast']),
    app('helpers', ['Helfer', 'Schichten', 'Volunteers']),
    app('material', ['Leihboote', 'Bootsverleih', 'Vermietung', 'Leihmaterial']),
    {
        id: 'providers.providers',
        section: 'providers',
        labelKey: 'settings.sections.providers',
        effectKey: 'settings.material.providers.effect',
        keywords: ['Materialanbieter', 'Verleiher', 'einladen', 'anlegen', 'Bootsverleih'],
    },
    {
        id: 'team.team',
        section: 'team',
        labelKey: 'settings.sections.team',
        effectKey: 'settings.team.effect',
        keywords: ['Rollen', 'Zuweisung', 'Mitarbeiter', 'Personal', 'Rechte', 'Zugang', 'staff'],
    },
    // Regattabüro
    raceOffice('planning', 'eventDays', ['Datum', 'Tage', 'Betrieb ab', 'Termine']),
    raceOffice('planning', 'ratingCategories', [
        'Altersklasse',
        'Jahrgang',
        'Wertung',
        'Kategorie',
    ]),
    raceOffice('planning', 'mixedTeamTerm', ['Renngemeinschaft', 'RG', 'Vereinskette', 'gemischt']),
    raceOffice('registrations', 'registrationPeriod', [
        'Deadline',
        'Frist',
        'Meldefrist',
        'Meldeschluss',
        'Meldung ab',
        'Meldebeginn',
        'Anmeldeschluss',
        'Nachmeldung',
    ]),
    raceOffice('registrations', 'selfRegistration', ['Anmeldung', 'Einzelanmeldung', 'Athleten']),
    raceOffice('registrations', 'crossClub', ['fremde Vereine', 'vereinsübergreifend', 'Gäste']),
    raceOffice('registrations', 'teamNumbers', [
        'Bootsnummer',
        'Startnummer',
        'Leihboot',
        'Fixierung',
        'Meldungsnummer',
    ]),
    raceOffice('registrations', 'requirements', [
        'Bedingungen',
        'Nachweis',
        'Attest',
        'Lizenz',
        'Startberechtigung',
        'Voraussetzung',
    ]),
    raceOffice('registrations', 'selfSubmission', ['Challenge', 'einreichen']),
    raceOffice('registrations', 'verification', ['Challenge', 'Freigabe', 'kontrollieren']),
    raceOffice('raceDay', 'chainProgression', ['Kette', 'Aufruf', 'nächster Lauf', 'automatisch']),
    raceOffice('raceDay', 'followingRounds', ['Folgerunde', 'Finale', 'Hoffnungslauf', 'Setzung']),
    raceOffice('raceDay', 'autoRefresh', ['aktualisieren', 'Takt', 'neu laden', 'Sekunden']),
    raceOffice('results', 'publicResults', ['öffentlich', 'Veröffentlichung', 'Ergebnisse zeigen']),
    raceOffice('results', 'resultsRelease', ['Freigabe', 'Ergebnis folgt', 'Kontrolle']),
    raceOffice('results', 'templates', [
        'Urkunde',
        'Siegerurkunde',
        'Teilnahmeurkunde',
        'Startliste',
        'Meldeergebnis',
        'Layout',
    ]),
    raceOffice('results', 'exportBundle', ['Sammelexport', 'PDF', 'Mappe', 'Drucken', 'Export']),
    raceOffice('cash', 'invoicePrefix', ['Rechnungsnummer', 'Nummernkreis', 'Präfix']),
    raceOffice('cash', 'paymentDue', ['Zahlungsfrist', 'Fälligkeit', 'Frist', 'bezahlen']),
    raceOffice('cash', 'bankAccount', ['IBAN', 'BIC', 'Konto', 'Bank', 'Überweisung']),
    raceOffice('cash', 'contact', ['Absender', 'Ansprechpartner', 'Adresse', 'E-Mail', 'Telefon']),
    raceOffice('cash', 'invoiceTemplate', ['Rechnung', 'Vorlage', 'Layout', 'Briefpapier']),
    // Schiedsrichter, Anzeigen, Materialvermietung
    {
        id: 'checks.severity',
        section: 'checks',
        labelKey: 'settings.referee.checks.label',
        effectKey: 'settings.referee.checks.effect',
        keywords: ['Prüfungen', 'Schweregrad', 'Warnung', 'Bedingungen', 'Ampel'],
    },
    {
        id: 'displays.showBreaks',
        section: 'displays',
        labelKey: 'settings.boards.showBreaks.label',
        effectKey: 'settings.boards.showBreaks.effect',
        keywords: ['Pause', 'Programmpunkt', 'Board', 'Bildschirm'],
    },
    {
        id: 'offers.requestsClosed',
        section: 'offers',
        labelKey: 'material.settings.requestsClosed',
        effectKey: 'material.settings.requestsClosedHint',
        keywords: ['Anfragen', 'schließen', 'sperren'],
    },
    {
        id: 'offers.offers',
        section: 'offers',
        labelKey: 'material.offer.offers',
        effectKey: 'settings.material.offers.effect',
        keywords: ['Preis', 'Anzahl', 'Leihboot', 'Wechselzeit'],
    },
    // Dieses Gerät
    {
        id: 'device.shortLabels',
        section: 'device',
        deviceApp: 'raceOffice',
        labelKey: 'settings.device.schedule.shortLabels.label',
        effectKey: 'settings.device.schedule.shortLabels.effect',
        keywords: ['Kurzname', 'Rennnummer', 'Zeitplan', 'Darstellung'],
    },
    {
        id: 'device.newWindow',
        section: 'device',
        deviceApp: 'raceOffice',
        labelKey: 'settings.device.schedule.newWindow.label',
        effectKey: 'settings.device.schedule.newWindow.effect',
        keywords: ['Fenster', 'Tab', 'Durchführung'],
    },
    {
        id: 'device.refereeDashboard',
        section: 'device',
        deviceApp: 'referee',
        labelKey: 'settings.device.refereeTitle',
        effectKey: 'settings.device.referee.effect',
        keywords: ['Dashboard', 'Filter', 'Schriftgröße', 'Kompakt', 'nur heute', 'Crew', 'Takt'],
    },
] as const satisfies readonly SettingsCatalogEntry[]

export const SETTINGS_WORKPLACE_CATALOG = [
    {
        id: 'workplace.leitstand',
        workplace: 'leitstand',
        labelKey: 'settings.nav.workplaces.leitstand',
        effectKey: 'settings.workplaces.leitstand.effect',
        keywords: [
            'Zeitnahme',
            'Posten',
            'Strecke',
            'Startsequenz',
            'Töne',
            'Zeitnahmeprofil',
            'RaceClocker',
            'Scharfschaltung',
        ],
    },
    {
        id: 'workplace.director',
        workplace: 'director',
        labelKey: 'settings.nav.workplaces.director',
        effectKey: 'settings.workplaces.director.effect',
        keywords: ['Livestream', 'Regie', 'Szene', 'Grafik', 'Overlay', 'OBS', 'Wirecast'],
    },
] as const satisfies readonly SettingsWorkplaceEntry[]

export type SettingId = (typeof SETTINGS_CATALOG)[number]['id']

const BY_ID = new Map<string, SettingsCatalogEntry>(SETTINGS_CATALOG.map(e => [e.id, e]))

/** Der Eintrag einer Einstellung (die Kennung ist typisiert, es gibt ihn also immer). */
export const settingsCatalogEntry = (id: SettingId): SettingsCatalogEntry => BY_ID.get(id)!
