package de.lambda9.ready2race.backend.app.event.entity

/**
 * Die wählbaren Apps einer Veranstaltung (ADR-0125). Die Namen sind die Kennungen des App-Verzeichnisses
 * im Frontend (`pages/event/eventApps.ts`) und stehen so in `event.apps`, `documentation.yaml` und
 * `api/src/event.tsp`; `EventAppsTest` hält Enum und Vertrag deckungsgleich. Die App „Verein"
 * ist nicht wählbar.
 *
 * Aktivierung ist Darstellung: Routen mit Konto prüfen weiter nur Rechte. Was ohne Konto nach außen
 * wirkt, ruht, solange die App aus ist (Geräte-Links, Materialangebote im Meldeassistenten).
 */
@Suppress("EnumEntryName")
enum class EventAppKey {
    raceOffice,
    referee,
    timing,
    boards,
    speaker,
    livestream,
    helpers,
    material;

    companion object {
        /** Neue Veranstaltung ohne Angabe: nur das Regattabüro (Design 8). */
        val DEFAULT_FOR_NEW = listOf(raceOffice)

        /**
         * Die gespeicherte Liste: das Regattabüro immer, jede App einmal, Reihenfolge des Enums.
         */
        fun normalize(apps: Collection<EventAppKey>): List<EventAppKey> =
            entries.filter { it == raceOffice || it in apps }

        /** Aus der Spalte: unbekannte Kennungen (aus einem neueren Stand) zählen nicht. */
        fun fromColumn(column: Array<String?>?): List<EventAppKey> =
            normalize(column.orEmpty().mapNotNull { name -> entries.firstOrNull { it.name == name } })

        fun toColumn(apps: Collection<EventAppKey>): Array<String?> =
            normalize(apps).map { it.name }.toTypedArray()
    }
}
