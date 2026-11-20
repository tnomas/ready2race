package de.lambda9.ready2race.backend.app.contactInformation.entity

data class AssignedContactInformationDto(
    val assigned: ContactInformationDto?,
    /** Nur mit `event`: die Vorgabe des Ausrichters, die gilt, solange die Veranstaltung keine eigene hat. */
    val inherited: ContactInformationDto? = null,
)
