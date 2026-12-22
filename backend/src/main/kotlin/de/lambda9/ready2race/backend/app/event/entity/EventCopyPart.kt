package de.lambda9.ready2race.backend.app.event.entity

/**
 * Die Teile des Aufbaus, die sich beim Duplizieren einzeln an- und abwählen lassen (ADR-0141).
 * Stammdaten und Einstellungen der Veranstaltung gehören zu keinem Teil: Sie reisen immer mit.
 *
 * [requires]: Teile, ohne die dieser Teil nicht kopiert werden kann, weil seine Zeilen auf deren
 * Zeilen zeigen. [needsDates]: Der Teil besteht aus Terminen und entfällt mit
 * [EventCopyDates.NONE].
 */
enum class EventCopyPart(val needsDates: Boolean = false) {
    /** Veranstaltungstage mit „Betrieb ab“; mit [COMPETITIONS] auch, welcher Wettkampf an welchem Tag liegt. */
    DAYS(needsDates = true),

    /** Wettkämpfe mit Eigenschaften, Gebühren, Besetzung, Bedarf, Rundenaufbau und Prüfungsschweregrad. */
    COMPETITIONS,

    /** Zeitplan: Läufe des Rundenaufbaus und Pausen mit ihren Uhrzeiten. */
    SCHEDULE(needsDates = true),

    /** Zeitnahme: Ton-Sätze, Zeitnahmetypen, Posten, Zeitnahmeprofile; mit [COMPETITIONS] auch je Wettkampf. */
    TIMING,

    /** Anzeigen (Boards), ohne Geräte-Links. */
    BOARDS,

    /** Livestream: Szenen und Grafiken, ohne Geräte-Links. */
    STREAM,

    /** Aufgaben der Helfer, offen und ohne Zuständige. */
    TASKS,

    /** Schichten der Helfer, ohne Eingeteilte. */
    SHIFTS(needsDates = true),

    /** Materialvermietung: eingeladene Anbieter und ihre Angebote, Vergabe offen. */
    MATERIAL,

    /** Dokumente der Veranstaltung samt Dateien (auch das Streckenbild des Livestreams). */
    DOCUMENTS,

    /** Team: die Zuweisungen an der Veranstaltung. Verlangt zusätzlich das Recht, sie dort zu vergeben. */
    TEAM;

    val requires: Set<EventCopyPart>
        get() = when (this) {
            SCHEDULE -> setOf(DAYS, COMPETITIONS)
            else -> emptySet()
        }

    companion object {
        /**
         * Was eine Anfrage ohne `parts` kopiert: der Aufbau wie vor der Auswahl (ADR-0135). Dokumente
         * und Team sind erst mit der Auswahl dazugekommen und reisen nur ausdrücklich mit.
         */
        val DEFAULT: Set<EventCopyPart> = entries.toSet() - setOf(DOCUMENTS, TEAM)
    }
}

/** Was beim Duplizieren mit den Terminen geschieht (ADR-0141). */
enum class EventCopyDates {
    /** Alle Termine wandern um den Abstand zwischen bisherigem und neuem ersten Tag. */
    SHIFT,

    /**
     * Die Kopie hat keine Termine: Meldezeitraum, Zahlungsziele und Fälligkeiten der Aufgaben bleiben
     * leer; Teile, die aus Terminen bestehen ([EventCopyPart.needsDates]), lassen sich nicht wählen.
     */
    NONE,
}
