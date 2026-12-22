package de.lambda9.ready2race.backend.app.material.control

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_HAS_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.database.generated.tables.references.PRIVILEGE
import de.lambda9.ready2race.backend.database.generated.tables.references.ROLE_HAS_PRIVILEGE
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import java.util.UUID

/**
 * Wen die Mails zwischen Ausrichter und Anbieter erreichen (ADR-0142). Jede Adresse steht mit der
 * Sprache ihres Kontos; eine Adresse ohne Konto (Kontaktadresse des Anbieters) hat keine.
 */
object MaterialRecipientRepo {

    data class Recipient(val email: String, val language: String?)

    /** Die Konten, die dem Anbieter zugeordnet sind. */
    fun accountsOfProvider(providerId: UUID): JIO<List<Recipient>> = Jooq.query {
        select(APP_USER.EMAIL, APP_USER.LANGUAGE)
            .from(APP_USER)
            .where(APP_USER.MATERIAL_PROVIDER.eq(providerId))
            .fetch { Recipient(it[APP_USER.EMAIL]!!, it[APP_USER.LANGUAGE]) }
    }

    /**
     * Die Konten, die die Veranstaltung einrichten: UPDATE EVENT (voll) aus einer Zuweisung an der
     * Veranstaltung oder bei ihrem Ausrichter. Plattformweite Zuweisungen (Betreiber) zählen nicht - sie
     * bekämen sonst die Post jedes Ausrichters; wer selbst gefragt hat, steht über [account] dabei.
     */
    fun eventManagers(eventId: UUID): JIO<List<Recipient>> = Jooq.query {
        selectDistinct(APP_USER.EMAIL, APP_USER.LANGUAGE)
            .from(APP_USER_HAS_ROLE)
            .join(APP_USER).on(APP_USER.ID.eq(APP_USER_HAS_ROLE.APP_USER))
            .join(ROLE_HAS_PRIVILEGE).on(ROLE_HAS_PRIVILEGE.ROLE.eq(APP_USER_HAS_ROLE.ROLE))
            .join(PRIVILEGE).on(PRIVILEGE.ID.eq(ROLE_HAS_PRIVILEGE.PRIVILEGE))
            .join(EVENT).on(EVENT.ID.eq(eventId))
            .where(PRIVILEGE.ACTION.eq(Privilege.Action.UPDATE.name))
            .and(PRIVILEGE.RESOURCE.eq(Privilege.Resource.EVENT.name))
            .and(PRIVILEGE.SCOPE.eq(Privilege.Scope.GLOBAL.name))
            .and(
                APP_USER_HAS_ROLE.EVENT.eq(eventId)
                    .or(APP_USER_HAS_ROLE.EVENT.isNull.and(APP_USER_HAS_ROLE.ORGANIZER.eq(EVENT.ORGANIZER)))
            )
            .fetch { Recipient(it[APP_USER.EMAIL]!!, it[APP_USER.LANGUAGE]) }
    }

    /** Ein einzelnes Konto als Empfänger (wer eingeladen bzw. den Bedarf gemeldet hat). */
    fun account(userId: UUID?): JIO<Recipient?> = Jooq.query {
        if (userId == null) null
        else select(APP_USER.EMAIL, APP_USER.LANGUAGE)
            .from(APP_USER)
            .where(APP_USER.ID.eq(userId))
            .fetchOne { Recipient(it[APP_USER.EMAIL]!!, it[APP_USER.LANGUAGE]) }
    }
}
