package de.lambda9.ready2race.backend.schedule

sealed interface DynamicIntervalJobState {
    data object Initial : DynamicIntervalJobState
    data object Empty : DynamicIntervalJobState
    data object Processed : DynamicIntervalJobState
    data object Defect : DynamicIntervalJobState
    data class Fatal(val reason: String) : DynamicIntervalJobState

    /**
     * Der Job läuft in dieser Installation nicht, weil ihm die Einrichtung fehlt (etwa kein WebDAV
     * konfiguriert). Das ist kein Fehler: Er endet mit einer Info-Zeile statt mit einem ERROR bei
     * jedem Start.
     */
    data class Disabled(val reason: String) : DynamicIntervalJobState
}