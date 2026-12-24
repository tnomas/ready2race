package de.lambda9.ready2race.backend.app.event.control

import com.fasterxml.jackson.databind.JsonNode
import com.fasterxml.jackson.databind.node.ArrayNode
import com.fasterxml.jackson.databind.node.ObjectNode
import de.lambda9.ready2race.backend.app.event.entity.EventCopyDates
import de.lambda9.ready2race.backend.app.event.entity.EventCopyPart
import de.lambda9.ready2race.backend.app.event.entity.EventCopyPart.*
import de.lambda9.ready2race.backend.app.material.entity.MaterialInvitationStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferOrigin
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferStatus
import de.lambda9.ready2race.backend.calls.serialization.jsonMapper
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
import org.jooq.impl.DSL
import java.time.LocalDateTime
import java.util.*

/**
 * Kopiert die Struktur einer Veranstaltung in eine neue (ADR-0135).
 *
 * Eine Stelle, eine Liste: Was hier nicht steht, wird nicht kopiert. Das sind mit Absicht Läufe und
 * Ergebnisse, Rechnungen, Geräte-Links, Materialanfragen, Rennen des angebundenen Zeitnahmedienstes,
 * der Laufzustand der Zeitnahme und wer für Aufgaben und Schichten eingeteilt ist; Meldungen nur auf
 * ausdrücklichen Wunsch und nur in eine Testveranstaltung ([Plan.withRegistrations]).
 *
 * Stammdaten und Einstellungen reisen immer mit; alles Weitere ist in Teile gegliedert, die die
 * Anfrage wählt ([Plan.parts], ADR-0141). Ein Verweis auf eine Zeile, die nicht mitkommt, wird in
 * der Kopie geleert und zeigt nie zurück in die Quelle ([Copier.dropped]).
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
        /** Die gewählten Teile; ihre Abhängigkeiten hat `EventCopyLogic.check` schon geprüft. */
        val parts: Set<EventCopyPart> = EventCopyPart.DEFAULT,
        val dates: EventCopyDates = EventCopyDates.SHIFT,
        val userId: UUID,
        val now: LocalDateTime,
    )

    fun copy(source: UUID, plan: Plan): JIO<Unit> = Jooq.query { Copier(this, source, plan).run() }

    /** Die Zuweisungen an der Veranstaltung als Konto → Rollen: was der Teil TEAM kopieren würde. */
    fun teamOf(source: UUID): JIO<Map<UUID, List<UUID>>> = Jooq.query {
        select(APP_USER_HAS_ROLE.APP_USER, APP_USER_HAS_ROLE.ROLE).from(APP_USER_HAS_ROLE)
            .where(APP_USER_HAS_ROLE.EVENT.eq(source))
            .fetchGroups({ it.value1()!! }, { it.value2()!! })
    }

    private val uuidPattern = Regex("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")

    private class Copier(val dsl: DSLContext, val source: UUID, val plan: Plan) {

        /** alte Kennung → neue Kennung, über alle kopierten Tabellen. */
        val ids = HashMap<UUID, UUID>().apply { put(source, plan.newId) }

        /**
         * Kennungen der Quelle, deren Zeilen nicht mitkommen, auf die eine JSON-Spalte der Kopie aber
         * zeigen kann (Wettkampf einer Ehrungs-Kachel, Streckenbild einer Stream-Grafik). Solche
         * Verweise werden geleert: Sie zeigten sonst in eine andere Veranstaltung.
         */
        val dropped = HashSet<String>()

        val keepDates = plan.dates == EventCopyDates.SHIFT

        fun LocalDateTime.shifted(): LocalDateTime = plusDays(plan.offsetDays)

        operator fun EventCopyPart.unaryPlus(): Boolean = this in plan.parts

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

        private fun remap(json: String): String {
            val mapped = uuidPattern.replace(json) { match ->
                runCatching { ids[UUID.fromString(match.value)] }.getOrNull()?.toString() ?: match.value
            }
            return if (dropped.none { mapped.contains(it, ignoreCase = true) }) mapped
            else jsonMapper.writeValueAsString(jsonMapper.readTree(mapped).also(::clearDropped))
        }

        /** Leert jeden Wert, der eine nicht kopierte Zeile der Quelle nennt; in Listen fällt er heraus. */
        private fun clearDropped(node: JsonNode) {
            fun JsonNode.isDropped() = isTextual && asText().lowercase() in dropped
            when (node) {
                is ObjectNode -> node.fieldNames().asSequence().toList().forEach { name ->
                    val child = node.get(name)
                    if (child.isDropped()) node.putNull(name) else clearDropped(child)
                }

                is ArrayNode -> {
                    (node.size() - 1 downTo 0).forEach { if (node.get(it).isDropped()) node.remove(it) }
                    node.forEach(::clearDropped)
                }

                else -> Unit
            }
        }

        private fun drop(table: Table<*>, id: Field<UUID?>, condition: Condition) {
            dsl.select(id).from(table).where(condition).fetch { it.value1()!!.toString().lowercase() }
                .let(dropped::addAll)
        }

        fun run() {
            // Stammdaten und Einstellungen: immer.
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
                registrationAvailableFrom = registrationAvailableFrom?.takeIf { keepDates }?.shifted()
                registrationAvailableTo = registrationAvailableTo?.takeIf { keepDates }?.shifted()
                lateRegistrationAvailableTo = lateRegistrationAvailableTo?.takeIf { keepDates }?.shifted()
                paymentDueBy = paymentDueBy?.takeIf { keepDates }?.plusDays(plan.offsetDays)
                latePaymentDueBy = latePaymentDueBy?.takeIf { keepDates }?.plusDays(plan.offsetDays)
            }
            // Wertung, Bedingungen, Vorgaben und Vorlagen der Veranstaltung: Einstellungen, die auf
            // Kataloge des Ausrichters zeigen.
            copy(EVENT_RATING_CATEGORY, EVENT_RATING_CATEGORY.EVENT.eq(source))
            copy(EVENT_HAS_PARTICIPANT_REQUIREMENT, EVENT_HAS_PARTICIPANT_REQUIREMENT.EVENT.eq(source))
            copy(CONTACT_INFORMATION_USAGE, CONTACT_INFORMATION_USAGE.EVENT.eq(source))
            copy(PAYEE_BANK_ACCOUNT, PAYEE_BANK_ACCOUNT.EVENT.eq(source))
            copy(EVENT_DOCUMENT_TEMPLATE_USAGE, EVENT_DOCUMENT_TEMPLATE_USAGE.EVENT.eq(source))

            val days = if (+DAYS) {
                copy(EVENT_DAY, EVENT_DAY.EVENT.eq(source)) {
                    date = date.plusDays(plan.offsetDays)
                    operationsStart = operationsStart?.shifted()
                }
            } else emptyList()

            val competitions = if (+COMPETITIONS) copyCompetitions() else {
                drop(COMPETITION, COMPETITION.ID, COMPETITION.EVENT.eq(source))
                emptyList()
            }
            if (+DAYS && +COMPETITIONS) {
                copy(EVENT_DAY_HAS_COMPETITION, EVENT_DAY_HAS_COMPETITION.EVENT_DAY.`in`(days))
            }

            // Zeitnahme: Ton-Sätze, Zeitnahmetypen, Posten, Distanzen, Profile. Laufende Sequenzen,
            // Marken und die Rennen des angebundenen Dienstes gehören zur Quelle.
            if (+TIMING) {
                copy(TIMING_TONE_SET, TIMING_TONE_SET.EVENT.eq(source))
                copy(TIMING_MODE, TIMING_MODE.EVENT.eq(source))
                copy(TIMING_STATION, TIMING_STATION.EVENT.eq(source), selfReference = TIMING_STATION.LINKED_STATION) {
                    // Scharf geschaltet wird am Renntag; das ist Stand, kein Aufbau.
                    armed = false
                }
                copy(COMPETITION_TIMING_STATION, COMPETITION_TIMING_STATION.COMPETITION.`in`(competitions))
                copy(
                    TIMING_PROFILE_ASSIGNMENT,
                    TIMING_PROFILE_ASSIGNMENT.EVENT.eq(source).and(TIMING_PROFILE_ASSIGNMENT.RACECLOCKER_RACE.isNull)
                        // Ohne Wettkämpfe bleibt nur das Profil der Veranstaltung selbst.
                        .and(if (+COMPETITIONS) DSL.noCondition() else TIMING_PROFILE_ASSIGNMENT.COMPETITION.isNull),
                )
            }

            // Dokumente vor dem Livestream: Das Streckenbild einer Szene ist ein Dokument.
            if (+DOCUMENTS) {
                copy(EVENT_DOCUMENT, EVENT_DOCUMENT.EVENT.eq(source)).forEach { old ->
                    // Die Datei wandert in der Datenbank, nicht durch den Arbeitsspeicher.
                    dsl.insertInto(EVENT_DOCUMENT_DATA, EVENT_DOCUMENT_DATA.EVENT_DOCUMENT, EVENT_DOCUMENT_DATA.DATA)
                        .select(
                            dsl.select(DSL.inline(ids[old]), EVENT_DOCUMENT_DATA.DATA).from(EVENT_DOCUMENT_DATA)
                                .where(EVENT_DOCUMENT_DATA.EVENT_DOCUMENT.eq(old))
                        ).execute()
                }
            } else drop(EVENT_DOCUMENT, EVENT_DOCUMENT.ID, EVENT_DOCUMENT.EVENT.eq(source))

            // Anzeigen und Livestream, ohne Geräte-Links
            if (+BOARDS) copy(BOARD, BOARD.EVENT_ID.eq(source))
            if (+STREAM) {
                val scenes = copy(STREAM_SCENE, STREAM_SCENE.EVENT.eq(source)) {
                    // Der Probemodus und seine Phase gehören zum Betrieb der Quelle.
                    trialMode = false
                    trialPhase = "PREPARING"
                    trialPhaseSince = null
                }
                copy(STREAM_SCENE_GRAPHIC, STREAM_SCENE_GRAPHIC.SCENE.`in`(scenes))
            }

            if (+SCHEDULE) {
                copy(EVENT_SCHEDULE_SLOT, EVENT_SCHEDULE_SLOT.EVENT.eq(source)) {
                    startTime = startTime.shifted()
                    skippedAt = null
                    skippedBy = null
                }
            }
            // Helfer: Wer zuständig oder eingeteilt ist, gehört zur Quelle.
            if (+TASKS) {
                copy(TASK, TASK.EVENT.eq(source)) {
                    dueDate = dueDate?.takeIf { keepDates }?.shifted()
                    state = de.lambda9.ready2race.backend.database.generated.enums.TaskState.OPEN
                }
            }
            if (+SHIFTS) {
                copy(WORK_SHIFT, WORK_SHIFT.EVENT.eq(source)) {
                    timeFrom = timeFrom.shifted()
                    timeTo = timeTo.shifted()
                }
            }
            if (+MATERIAL) {
                // In eine Testveranstaltung reisen Einladungen und Angebote mit ihrem Zustand, damit sich
                // proben lässt. In eine echte Kopie (Folgejahr) reisen sie als Frage an den Anbieter:
                // Einladung INVITED, Angebote als Bedarf des Ausrichters (PROPOSED) - er sagt für das neue
                // Jahr neu zu (ADR-0142). Was abgelehnt war, bleibt zurück; verschickt wird hier nichts.
                if (plan.test) {
                    copy(EVENT_HAS_MATERIAL_PROVIDER, EVENT_HAS_MATERIAL_PROVIDER.EVENT.eq(source)) {
                        requestsClosed = false
                        requestsClosedAs = null
                    }
                    copy(MATERIAL_OFFER, MATERIAL_OFFER.EVENT.eq(source))
                } else {
                    val declined = MaterialInvitationStatus.DECLINED.name
                    // Einen Anbieter, den der Ausrichter selbst angelegt hat und noch vertritt, fragt niemand:
                    // Einladung und Angebote gelten weiter, der Ausrichter passt sie an.
                    val represented = MATERIAL_PROVIDER.CREATED_BY_ORGANIZER.isNotNull.and(MATERIAL_PROVIDER.CONFIRMED_AT.isNull)
                    val representedIds = dsl.select(MATERIAL_PROVIDER.ID).from(MATERIAL_PROVIDER).where(represented)
                        .fetch { it.value1()!! }.toSet()
                    copy(
                        EVENT_HAS_MATERIAL_PROVIDER,
                        EVENT_HAS_MATERIAL_PROVIDER.EVENT.eq(source).and(EVENT_HAS_MATERIAL_PROVIDER.STATUS.ne(declined)),
                    ) {
                        requestsClosed = false
                        requestsClosedAs = null
                        message = null
                        responseNote = null
                        if (materialProvider !in representedIds) {
                            status = MaterialInvitationStatus.INVITED.name
                            respondedAt = null
                            respondedBy = null
                        }
                    }
                    copy(
                        MATERIAL_OFFER,
                        MATERIAL_OFFER.EVENT.eq(source)
                            .and(MATERIAL_OFFER.STATUS.ne(MaterialOfferStatus.DECLINED.name))
                            .and(
                                MATERIAL_OFFER.MATERIAL_PROVIDER.notIn(
                                    DSL.select(EVENT_HAS_MATERIAL_PROVIDER.MATERIAL_PROVIDER)
                                        .from(EVENT_HAS_MATERIAL_PROVIDER)
                                        .where(EVENT_HAS_MATERIAL_PROVIDER.EVENT.eq(source))
                                        .and(EVENT_HAS_MATERIAL_PROVIDER.STATUS.eq(declined))
                                )
                            ),
                    ) {
                        if (materialProvider !in representedIds) {
                            status = MaterialOfferStatus.PROPOSED.name
                            origin = MaterialOfferOrigin.ORGANIZER.name
                            // Was zuletzt galt, ist der Wunsch für das neue Jahr.
                            requestedCount = plannedCount?.takeIf { it > 0 }
                            providerNote = null
                            decidedAt = null
                            decidedBy = null
                        }
                    }
                }
            }
            // Team: die Zuweisungen an der Veranstaltung. Die eigene des Kopierenden bleibt zurück -
            // niemand weist sich selbst eine Rolle zu, auch nicht über eine Kopie.
            if (+TEAM) {
                copy(
                    APP_USER_HAS_ROLE,
                    APP_USER_HAS_ROLE.EVENT.eq(source).and(APP_USER_HAS_ROLE.APP_USER.ne(plan.userId)),
                )
            }

            if (plan.withRegistrations && +COMPETITIONS) {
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

        /** Wettkämpfe mit Eigenschaften, Gebühren, Besetzung, Bedarf, Rundenaufbau und Prüfungsschweregrad. */
        private fun copyCompetitions(): List<UUID> {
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
            // Der Challenge-Zeitraum ist Pflicht am Wettkampf: Ohne Termine bleibt er, wie er war
            // (die Verschiebung ist dann null).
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
            copy(COMPETITION_CHECK_SEVERITY, COMPETITION_CHECK_SEVERITY.COMPETITION.`in`(competitions))
            return competitions
        }
    }

    private val auditTimes = setOf("created_at", "updated_at")
    private val auditUsers = setOf("created_by", "updated_by")
}
