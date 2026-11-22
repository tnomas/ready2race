package de.lambda9.ready2race.backend.app.event.entity

/**
 * Was gerade an einer App mit Außenwirkung hängt (ADR-0125, Konsequenzen): Wer sie abschaltet, legt
 * diese Geräte-Links still. Die Oberfläche nennt es in der Rückfrage, bevor sie abschaltet.
 *
 * - [deviceLinks]: gültige Geräte-Links (nicht widerrufen, nicht abgelaufen) der Posten, Boards bzw. Szenen.
 * - [connectedDevices]: davon jetzt offene Verbindungen (Websockets) auf diesem Server.
 */
data class EventAppUsageDto(
    val app: EventAppKey,
    val deviceLinks: Int,
    val connectedDevices: Int,
)
