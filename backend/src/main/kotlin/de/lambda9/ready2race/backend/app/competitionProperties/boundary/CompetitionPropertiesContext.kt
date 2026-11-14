package de.lambda9.ready2race.backend.app.competitionProperties.boundary

import de.lambda9.ready2race.backend.app.competitionProperties.entity.CompetitionPropertiesRequest

/**
 * Die Katalog-Objekte im Rumpf eines Wettkampfs bzw. einer Wettkampf-Vorlage, benannt wie in
 * `ContextParams`: Sie müssen dem Ausrichter der Anfrage gehören (ADR-0115, `requireInContext`),
 * sonst hängt eine Veranstaltung Kategorie, Gebühr oder Teilnehmertyp eines fremden Ausrichters an.
 */
fun CompetitionPropertiesRequest.contextObjects(): Array<Pair<String, Any?>> = arrayOf(
    "competitionCategoryId" to competitionCategory,
    "paceReferenceId" to paceReference,
    "competitionSetupTemplateId" to setupTemplate,
    "namedParticipantId" to namedParticipants.map { it.namedParticipant },
    "feeId" to fees.map { it.fee },
)
