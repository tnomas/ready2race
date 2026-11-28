package de.lambda9.ready2race.backend.app.participant.control

import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_REGISTRATION
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_REGISTRATION_NAMED_PARTICIPANT
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import org.jooq.Condition
import org.jooq.Field
import org.jooq.impl.DSL
import java.util.UUID

/**
 * Wie weit ein Konto in den Personenbestand eines Vereins sieht (Design 6.4, ADR-0129): der ganze Verein
 * (eigener Verein, OWN-Filter, Betreiber) oder nur Personen mit Meldung zu einer Veranstaltung des
 * Ausrichters der Anfrage (Ausrichter-Konten mit READ CLUB).
 */
sealed interface PersonReach {
    data object WholeClub : PersonReach

    /** [organizer] `null`: kein Ausrichter bestimmbar - dann sieht das Konto niemanden. */
    data class RegisteredAt(val organizer: UUID?) : PersonReach

    fun on(participantId: Field<UUID?>): Condition = when (this) {
        WholeClub -> DSL.trueCondition()
        is RegisteredAt -> if (organizer == null) DSL.falseCondition() else participantId.`in`(
            DSL.select(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.PARTICIPANT)
                .from(COMPETITION_REGISTRATION_NAMED_PARTICIPANT)
                .join(COMPETITION_REGISTRATION)
                .on(COMPETITION_REGISTRATION.ID.eq(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.COMPETITION_REGISTRATION))
                .join(COMPETITION).on(COMPETITION.ID.eq(COMPETITION_REGISTRATION.COMPETITION))
                .join(EVENT).on(EVENT.ID.eq(COMPETITION.EVENT))
                .where(EVENT.ORGANIZER.eq(organizer))
        )
    }
}
