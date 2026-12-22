package de.lambda9.ready2race.backend.app.event.control

import de.lambda9.ready2race.backend.database.generated.tables.references.*
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.Condition
import org.jooq.DSLContext
import org.jooq.Field
import org.jooq.JSONB
import org.jooq.Table
import org.jooq.TableField
import org.jooq.TableRecord
import java.time.LocalDateTime
import java.util.*

/**
 * Kopiert die Struktur einer Veranstaltung in eine neue (ADR-0135).
 *
 * Eine Stelle, eine Liste: Was hier nicht steht, wird nicht kopiert. Das sind mit Absicht Läufe und
 * Ergebnisse, Rechnungen, Zuweisungen des Teams, Geräte-Links, Materialanfragen, Dokumente, Rennen des
 * angebundenen Zeitnahmedienstes und der Laufzustand der Zeitnahme; Meldungen nur auf ausdrücklichen
 * Wunsch und nur in eine Testveranstaltung ([Plan.withRegistrations]).
 *
 * Jede Zeile bekommt eine neue Kennung; alle Verweise innerhalb der Kopie (auch in den JSON-Spalten der
 * Boards und Stream-Grafiken) zeigen danach auf die neuen Zeilen. Verweise auf Kataloge des Ausrichters
 * und auf Plattform-Daten (Gebühren, Wertungskategorien, Vereine, Personen) bleiben, wie sie sind.
 */
object EventCopyRepo {

    data class Plan(
        val newId: UUID,
        val name: String,
        val test: Boolean,
        /** Verschiebung aller Termine in Tagen (neuer erster Tag minus alter erster Tag). */
        val offsetDays: Long,
        val withRegistrations: Boolean,
        val userId: UUID,
        val now: LocalDateTime,
    )

    fun copy(source: UUID, plan: Plan): JIO<Unit> = Jooq.query { Copier(this, source, plan).run() }

    private val uuidPattern = Regex("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")

    private class Copier(val dsl: DSLContext, val source: UUID, val plan: Plan) {

        /** alte Kennung → neue Kennung, über alle kopierten Tabellen. */
        val ids = HashMap<UUID, UUID>().apply { put(source, plan.newId) }

        fun LocalDateTime.shifted(): LocalDateTime = plusDays(plan.offsetDays)

        /**
         * Kopiert die Zeilen einer Tabelle und liefert ihre alten Kennungen (leer bei Tabellen ohne `id`).
         * [selfReference]: Spalte, die auf die eigene Tabelle zeigt; sie wird erst nach dem Einfügen
         * gesetzt, weil die Zeilen einzeln eingefügt werden und der Fremdschlüssel sofort prüft.
         */
        fun <R : TableRecord<R>> copy(
            table: Table<R>,
            condition: Condition,
            selfReference: TableField<R, UUID?>? = null,
            adjust: R.() -> Unit = {},
        ): List<UUID> {
            val rows = dsl.selectFrom(table).where(condition).fetch()
            if (rows.isEmpty()) return emptyList()

            val idField = table.field("id", UUID::class.java)
            val oldIds = if (idField == null) emptyList() else rows.map { it.get(idField)!! }
            // putIfAbsent: Die Kennung der neuen Veranstaltung steht schon fest.
            oldIds.forEach { ids.putIfAbsent(it, UUID.randomUUID()) }

            val deferred = mutableListOf<Pair<UUID, UUID>>()
            rows.forEach { row ->
                table.fields().forEach { field ->
                    val value = row.get(field)
                    when {
                        value is UUID -> ids[value]?.let { row.setValue(field, it) }
                        value is JSONB -> row.setValue(field, JSONB.valueOf(remap(value.data())))
                        value is LocalDateTime && field.name in auditTimes -> row.setValue(field, plan.now)
                    }
                    if (field.name in auditUsers && field.type == UUID::class.java) row.setValue(field, plan.userId)
                }
                row.adjust()
                if (selfReference != null && idField != null) {
                    row.get(selfReference)?.let { target -> deferred += row.get(idField)!! to target }
                    row.set(selfReference, null)
                }
                row.changed(true)
            }
            dsl.batchInsert(rows).execute()
            if (selfReference != null && idField != null) {
                deferred.forEach { (id, target) ->
                    dsl.update(table).set(selfReference, target).where(idField.eq(id)).execute()
                }
            }
            return oldIds
        }

        @Suppress("UNCHECKED_CAST")
        private fun <T> org.jooq.Record.setValue(field: Field<T>, value: Any?) = set(field, value as T)

        private fun remap(json: String): String =
            uuidPattern.replace(json) { match ->
                runCatching { ids[UUID.fromString(match.value)] }.getOrNull()?.toString() ?: match.value
            }

        fun run() {
            copy(EVENT, EVENT.ID.eq(source)) {
                name = plan.name
                test = plan.test
                published = false
                // Stand, kein Aufbau: Rechnungslauf, Hinweis für alle, Abruf beim Zeitnahmedienst.
                invoicesProduced = null
                lateInvoicesProduced = null
                noticeText = null
                noticeSeverity = null
                raceclockerAutoPull = false
                // Die Regel entsteht mit der Fixierung der Meldungen, und fixiert wird in der Kopie neu
                // (auch mitgereiste Meldungen kommen ohne Meldungsnummer an, siehe unten).
                teamNumbersAsStartNumbers = false
                registrationAvailableFrom = registrationAvailableFrom?.shifted()
                registrationAvailableTo = registrationAvailableTo?.shifted()
                lateRegistrationAvailableTo = lateRegistrationAvailableTo?.shifted()
                paymentDueBy = paymentDueBy?.plusDays(plan.offsetDays)
                latePaymentDueBy = latePaymentDueBy?.plusDays(plan.offsetDays)
            }

            val days = copy(EVENT_DAY, EVENT_DAY.EVENT.eq(source)) {
                date = date.plusDays(plan.offsetDays)
                operationsStart = operationsStart?.shifted()
            }

            // Wettkämpfe mit Eigenschaften, Gebühren, Besetzung, Bedarf und Rundenaufbau
            val competitions = copy(COMPETITION, COMPETITION.EVENT.eq(source))
            val properties = copy(COMPETITION_PROPERTIES, COMPETITION_PROPERTIES.COMPETITION.`in`(competitions))
            copy(COMPETITION_PROPERTIES_HAS_FEE, COMPETITION_PROPERTIES_HAS_FEE.COMPETITION_PROPERTIES.`in`(properties))
            copy(
                COMPETITION_PROPERTIES_HAS_NAMED_PARTICIPANT,
                COMPETITION_PROPERTIES_HAS_NAMED_PARTICIPANT.COMPETITION_PROPERTIES.`in`(properties),
            )
            copy(
                COMPETITION_PROPERTIES_HAS_MATERIAL_TYPE,
                COMPETITION_PROPERTIES_HAS_MATERIAL_TYPE.COMPETITION_PROPERTIES.`in`(properties),
            )
            copy(
                COMPETITION_PROPERTIES_CHALLENGE_CONFIG,
                COMPETITION_PROPERTIES_CHALLENGE_CONFIG.COMPETITION_PROPERTIES.`in`(properties),
            ) {
                startAt = startAt.shifted()
                endAt = endAt.shifted()
            }
            copy(COMPETITION_SETUP, COMPETITION_SETUP.COMPETITION_PROPERTIES.`in`(properties))
            val rounds = copy(
                COMPETITION_SETUP_ROUND,
                COMPETITION_SETUP_ROUND.COMPETITION_SETUP.`in`(properties),
                selfReference = COMPETITION_SETUP_ROUND.NEXT_ROUND,
            ) {
                // Die Kopie hat keine Läufe: keine Runde ist angelegt.
                materializedAt = null
            }
            val matchCondition = COMPETITION_SETUP_MATCH.COMPETITION_SETUP_ROUND.`in`(rounds)
            // Gruppen hängen an keiner Runde; sie gehören zur Kopie, wenn ein Lauf oder ein Setzplatz sie nennt.
            val groups = copy(
                COMPETITION_SETUP_GROUP,
                COMPETITION_SETUP_GROUP.ID.`in`(
                    dsl.select(COMPETITION_SETUP_MATCH.COMPETITION_SETUP_GROUP).from(COMPETITION_SETUP_MATCH)
                        .where(matchCondition)
                ),
            )
            val matches = copy(COMPETITION_SETUP_MATCH, matchCondition)
            copy(
                COMPETITION_SETUP_PARTICIPANT,
                COMPETITION_SETUP_PARTICIPANT.COMPETITION_SETUP_MATCH.`in`(matches)
                    .or(COMPETITION_SETUP_PARTICIPANT.COMPETITION_SETUP_GROUP.`in`(groups)),
            )
            copy(COMPETITION_SETUP_PLACE, COMPETITION_SETUP_PLACE.COMPETITION_SETUP_ROUND.`in`(rounds))
            copy(
                COMPETITION_SETUP_GROUP_STATISTIC_EVALUATION,
                COMPETITION_SETUP_GROUP_STATISTIC_EVALUATION.COMPETITION_SETUP_ROUND.`in`(rounds),
            )
            copy(COMPETITION_SETUP_MATCH_NAMING, COMPETITION_SETUP_MATCH_NAMING.COMPETITION_SETUP_ROUND.`in`(rounds))
            copy(EVENT_DAY_HAS_COMPETITION, EVENT_DAY_HAS_COMPETITION.EVENT_DAY.`in`(days))

            // Wertung, Bedingungen, Vorgaben und Vorlagen der Veranstaltung
            copy(EVENT_RATING_CATEGORY, EVENT_RATING_CATEGORY.EVENT.eq(source))
            copy(EVENT_HAS_PARTICIPANT_REQUIREMENT, EVENT_HAS_PARTICIPANT_REQUIREMENT.EVENT.eq(source))
            copy(COMPETITION_CHECK_SEVERITY, COMPETITION_CHECK_SEVERITY.COMPETITION.`in`(competitions))
            copy(CONTACT_INFORMATION_USAGE, CONTACT_INFORMATION_USAGE.EVENT.eq(source))
            copy(PAYEE_BANK_ACCOUNT, PAYEE_BANK_ACCOUNT.EVENT.eq(source))
            copy(EVENT_DOCUMENT_TEMPLATE_USAGE, EVENT_DOCUMENT_TEMPLATE_USAGE.EVENT.eq(source))

            // Zeitnahme: Ton-Sätze, Zeitnahmetypen, Posten, Distanzen, Profile. Laufende Sequenzen,
            // Marken und die Rennen des angebundenen Dienstes gehören zur Quelle.
            copy(TIMING_TONE_SET, TIMING_TONE_SET.EVENT.eq(source))
            copy(TIMING_MODE, TIMING_MODE.EVENT.eq(source))
            copy(TIMING_STATION, TIMING_STATION.EVENT.eq(source), selfReference = TIMING_STATION.LINKED_STATION) {
                // Scharf geschaltet wird am Renntag; das ist Stand, kein Aufbau.
                armed = false
            }
            copy(COMPETITION_TIMING_STATION, COMPETITION_TIMING_STATION.COMPETITION.`in`(competitions))
            copy(
                TIMING_PROFILE_ASSIGNMENT,
                TIMING_PROFILE_ASSIGNMENT.EVENT.eq(source).and(TIMING_PROFILE_ASSIGNMENT.RACECLOCKER_RACE.isNull),
            )

            // Anzeigen und Livestream, ohne Geräte-Links
            copy(BOARD, BOARD.EVENT_ID.eq(source))
            val scenes = copy(STREAM_SCENE, STREAM_SCENE.EVENT.eq(source)) {
                // Der Probemodus und seine Phase gehören zum Betrieb der Quelle.
                trialMode = false
                trialPhase = "PREPARING"
                trialPhaseSince = null
            }
            copy(STREAM_SCENE_GRAPHIC, STREAM_SCENE_GRAPHIC.SCENE.`in`(scenes))

            // Zeitplan, Helfer und Materialangebote
            copy(EVENT_SCHEDULE_SLOT, EVENT_SCHEDULE_SLOT.EVENT.eq(source)) {
                startTime = startTime.shifted()
                skippedAt = null
                skippedBy = null
            }
            copy(TASK, TASK.EVENT.eq(source)) {
                dueDate = dueDate?.shifted()
                state = de.lambda9.ready2race.backend.database.generated.enums.TaskState.OPEN
            }
            copy(WORK_SHIFT, WORK_SHIFT.EVENT.eq(source)) {
                timeFrom = timeFrom.shifted()
                timeTo = timeTo.shifted()
            }
            copy(EVENT_HAS_MATERIAL_PROVIDER, EVENT_HAS_MATERIAL_PROVIDER.EVENT.eq(source)) {
                requestsClosed = false
            }
            copy(MATERIAL_OFFER, MATERIAL_OFFER.EVENT.eq(source))

            if (plan.withRegistrations) {
                copy(EVENT_REGISTRATION, EVENT_REGISTRATION.EVENT.eq(source))
                // Ohne Meldungsnummer: Die Fixierung (ihr Bericht) reist nicht mit, und Nummern ohne
                // Fixierung ließen die Kopie in einem Zustand zurück, den es sonst nicht gibt - „nicht
                // fixiert“, aber nichts zu vergeben. In der Kopie wird regulär fixiert; das gehört zur Probe.
                val registrations =
                    copy(COMPETITION_REGISTRATION, COMPETITION_REGISTRATION.COMPETITION.`in`(competitions)) {
                        teamNumber = null
                    }
                copy(
                    COMPETITION_REGISTRATION_NAMED_PARTICIPANT,
                    COMPETITION_REGISTRATION_NAMED_PARTICIPANT.COMPETITION_REGISTRATION.`in`(registrations),
                )
                copy(
                    COMPETITION_REGISTRATION_OPTIONAL_FEE,
                    COMPETITION_REGISTRATION_OPTIONAL_FEE.COMPETITION_REGISTRATION.`in`(registrations),
                )
            }
        }
    }

    private val auditTimes = setOf("created_at", "updated_at")
    private val auditUsers = setOf("created_by", "updated_by")
}
