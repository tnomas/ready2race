package de.lambda9.ready2race.backend.app.material.control

import de.lambda9.ready2race.backend.database.delete
import de.lambda9.ready2race.backend.database.exists
import de.lambda9.ready2race.backend.database.generated.tables.records.MaterialProviderClaimRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_PROVIDER_CLAIM
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import java.time.LocalDateTime
import java.util.UUID

/** Der Übernahme-Link eines Anbieters, den ein Ausrichter angelegt hat: höchstens einer je Anbieter. */
object MaterialProviderClaimRepo {

    /** Ein zweites Senden ersetzt Token und Ablauf; der alte Link gilt nicht mehr. */
    fun upsert(record: MaterialProviderClaimRecord): JIO<Int> = Jooq.query {
        insertInto(MATERIAL_PROVIDER_CLAIM)
            .set(record)
            .onConflict(MATERIAL_PROVIDER_CLAIM.MATERIAL_PROVIDER)
            .doUpdate()
            .set(MATERIAL_PROVIDER_CLAIM.TOKEN, record.token)
            .set(MATERIAL_PROVIDER_CLAIM.EMAIL, record.email)
            .set(MATERIAL_PROVIDER_CLAIM.EXPIRES_AT, record.expiresAt)
            .set(MATERIAL_PROVIDER_CLAIM.CREATED_AT, record.createdAt)
            .set(MATERIAL_PROVIDER_CLAIM.CREATED_BY, record.createdBy)
            .execute()
    }

    fun validByToken(token: String): JIO<MaterialProviderClaimRecord?> = MATERIAL_PROVIDER_CLAIM.selectOne {
        TOKEN.eq(token).and(EXPIRES_AT.gt(LocalDateTime.now()))
    }

    /** Verbraucht den Link: Nur wer ihn hier löscht (Ergebnis 1), übernimmt - auch bei zwei gleichzeitigen Klicks. */
    fun consume(token: String): JIO<Int> = MATERIAL_PROVIDER_CLAIM.delete {
        TOKEN.eq(token).and(EXPIRES_AT.gt(LocalDateTime.now()))
    }

    fun hasOpen(providerId: UUID): JIO<Boolean> = MATERIAL_PROVIDER_CLAIM.exists {
        MATERIAL_PROVIDER.eq(providerId).and(EXPIRES_AT.gt(LocalDateTime.now()))
    }

    fun deleteExpired(): JIO<Int> = MATERIAL_PROVIDER_CLAIM.delete { EXPIRES_AT.le(LocalDateTime.now()) }

    fun delete(providerId: UUID): JIO<Int> = MATERIAL_PROVIDER_CLAIM.delete { MATERIAL_PROVIDER.eq(providerId) }
}
