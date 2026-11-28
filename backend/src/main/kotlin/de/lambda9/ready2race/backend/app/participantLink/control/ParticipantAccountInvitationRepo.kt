package de.lambda9.ready2race.backend.app.participantLink.control

import de.lambda9.ready2race.backend.database.delete
import de.lambda9.ready2race.backend.database.generated.tables.records.ParticipantAccountInvitationRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.PARTICIPANT_ACCOUNT_INVITATION
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import java.time.LocalDateTime
import java.util.UUID

/** Offene Einladungen zur Verbindung Person–Konto, höchstens eine je Person (ADR-0129). */
object ParticipantAccountInvitationRepo {

    /** Legt die Einladung an oder ersetzt Token, Adresse und Ablauf der bestehenden („Erneut senden“). */
    fun upsert(record: ParticipantAccountInvitationRecord): JIO<Int> = Jooq.query {
        insertInto(PARTICIPANT_ACCOUNT_INVITATION)
            .set(record)
            .onConflict(PARTICIPANT_ACCOUNT_INVITATION.PARTICIPANT)
            .doUpdate()
            .set(PARTICIPANT_ACCOUNT_INVITATION.TOKEN, record.token)
            .set(PARTICIPANT_ACCOUNT_INVITATION.EMAIL, record.email)
            .set(PARTICIPANT_ACCOUNT_INVITATION.EXPIRES_AT, record.expiresAt)
            .set(PARTICIPANT_ACCOUNT_INVITATION.CREATED_AT, record.createdAt)
            .set(PARTICIPANT_ACCOUNT_INVITATION.CREATED_BY, record.createdBy)
            .execute()
    }

    /** Die noch gültige Einladung der Person. */
    fun validFor(participant: UUID): JIO<ParticipantAccountInvitationRecord?> = PARTICIPANT_ACCOUNT_INVITATION.selectOne {
        PARTICIPANT.eq(participant).and(EXPIRES_AT.gt(LocalDateTime.now()))
    }

    /** Die noch gültige Einladung zum Token; abgelaufene und unbekannte sind gleich unsichtbar. */
    fun validByToken(token: String): JIO<ParticipantAccountInvitationRecord?> = PARTICIPANT_ACCOUNT_INVITATION.selectOne {
        TOKEN.eq(token).and(EXPIRES_AT.gt(LocalDateTime.now()))
    }

    fun delete(participant: UUID): JIO<Int> = PARTICIPANT_ACCOUNT_INVITATION.delete { PARTICIPANT.eq(participant) }

    fun deleteExpired(): JIO<Int> = PARTICIPANT_ACCOUNT_INVITATION.delete { EXPIRES_AT.le(LocalDateTime.now()) }
}
