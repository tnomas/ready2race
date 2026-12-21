package de.lambda9.ready2race.backend.app.competitionExecution.control

import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH_TEAM
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_PROPERTIES
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_SETUP_MATCH
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_SETUP_ROUND
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.Condition
import org.jooq.impl.DSL
import java.time.LocalDateTime
import java.util.UUID

/**
 * Die eine Stelle für „Ergebnis öffentlich freigegeben“ (ADR-0122, Entscheidung vom 21.11.2026:
 * Freigabe optional). Ohne den Schalter `event.results_require_release` gilt jedes Ergebnis als
 * freigegeben – alles bleibt wie bisher. Mit Schalter erst, wenn jemand mit UPDATE RESULT es
 * freigegeben hat (`competition_match.result_released_at`).
 *
 * Wer sie liest: [CompetitionMatchRepo.getMatchResults] (öffentliche Ergebnisseite, letzte
 * Ergebnisse, Boards, Stream-Grafiken, Mein Event) und `MyEventRepo` über [publiclyReleased];
 * öffentliche Platzierungen und das Ergebnis-PDF über [competitionHasUnreleasedResults]. Die View
 * `competition_having_results` führt einen Wettkampf schon mit einem beendeten, nicht freigegebenen
 * Lauf (die Ergebnisliste zeigt ihn als „Ergebnis folgt“). Arbeitsplätze mit READ RESULT GLOBAL
 * sehen das Ergebnis immer, mit dem Vermerk aus
 * [CompetitionMatchDto.resultReleasedAt][de.lambda9.ready2race.backend.app.competitionExecution.entity.CompetitionMatchDto].
 */
object ResultRelease {

    /** Reine Regel, gleichlautend mit [publiclyReleased]. */
    fun isPubliclyReleased(requireRelease: Boolean, releasedAt: LocalDateTime?): Boolean =
        !requireRelease || releasedAt != null

    /** SQL-Form für Abfragen, die `COMPETITION_MATCH` im Zugriff haben. */
    fun publiclyReleased(eventId: UUID): Condition =
        COMPETITION_MATCH.RESULT_RELEASED_AT.isNotNull.or(
            DSL.notExists(
                DSL.selectOne().from(EVENT)
                    .where(EVENT.ID.eq(eventId))
                    .and(EVENT.RESULTS_REQUIRE_RELEASE.isTrue)
            )
        )

    /**
     * Trägt der Wettkampf ein Ergebnis, das (noch) nicht öffentlich ist? Ein Lauf trägt ein Ergebnis,
     * sobald er beendet ist oder ein Boot einen Platz bzw. eine Ausscheidung hat. Ohne Schalter nie.
     * Öffentliche Platzierungen und das Ergebnis-PDF zeigen den Wettkampf erst, wenn das nicht mehr
     * gilt – die Platzrechnung über Runden lässt sich nicht laufweise zurückhalten.
     */
    fun competitionHasUnreleasedResults(competitionId: UUID): JIO<Boolean> = Jooq.query {
        fetchExists(
            selectOne()
                .from(COMPETITION_MATCH)
                .join(COMPETITION_SETUP_MATCH)
                .on(COMPETITION_MATCH.COMPETITION_SETUP_MATCH.eq(COMPETITION_SETUP_MATCH.ID))
                .join(COMPETITION_SETUP_ROUND)
                .on(COMPETITION_SETUP_MATCH.COMPETITION_SETUP_ROUND.eq(COMPETITION_SETUP_ROUND.ID))
                .join(COMPETITION_PROPERTIES)
                .on(COMPETITION_SETUP_ROUND.COMPETITION_SETUP.eq(COMPETITION_PROPERTIES.ID))
                .join(COMPETITION).on(COMPETITION_PROPERTIES.COMPETITION.eq(COMPETITION.ID))
                .join(EVENT).on(COMPETITION.EVENT.eq(EVENT.ID))
                .where(COMPETITION.ID.eq(competitionId))
                .and(EVENT.RESULTS_REQUIRE_RELEASE.isTrue)
                .and(COMPETITION_MATCH.RESULT_RELEASED_AT.isNull)
                .and(
                    COMPETITION_MATCH.FINISHED_AT.isNotNull.or(
                        DSL.exists(
                            selectOne().from(COMPETITION_MATCH_TEAM)
                                .where(COMPETITION_MATCH_TEAM.COMPETITION_MATCH.eq(COMPETITION_MATCH.COMPETITION_SETUP_MATCH))
                                .and(COMPETITION_MATCH_TEAM.PLACE.isNotNull.or(COMPETITION_MATCH_TEAM.FAILED.isTrue))
                        )
                    )
                )
        )
    }

    /**
     * Beim nachträglichen Einschalten des Schalters gelten alle schon beendeten Läufe als
     * freigegeben: sie waren bis eben öffentlich, und ein Schalter, der veröffentlichte Ergebnisse
     * verschwinden lässt, überrascht den Betrieb mitten im Renntag. Neu beendete Läufe warten.
     */
    fun releaseFinishedOfEvent(
        eventId: UUID,
        userId: UUID,
        at: LocalDateTime,
        /**
         * `true` für die Sammelfreigabe von Hand: Wie bei der einzelnen Freigabe
         * (ResultReleaseService.release) ist sie die Änderung, mit der das Ergebnis öffentlich
         * wird - daran hängen „das jüngste Ergebnis“ und das Fenster der Stream-Grafik. Beim
         * Einschalten des Schalters bleibt es `false`: Dort wird nichts neu öffentlich, und alte
         * Ergebnisse dürfen nicht als frisch auf Sendung gehen.
         */
        becomesPublic: Boolean = false,
    ): JIO<Int> = Jooq.query {
        update(COMPETITION_MATCH)
            .set(COMPETITION_MATCH.RESULT_RELEASED_AT, at)
            .set(COMPETITION_MATCH.RESULT_RELEASED_BY, userId)
            .set(COMPETITION_MATCH.UPDATED_AT, if (becomesPublic) DSL.value(at) else COMPETITION_MATCH.UPDATED_AT)
            .where(COMPETITION_MATCH.FINISHED_AT.isNotNull)
            .and(COMPETITION_MATCH.RESULT_RELEASED_AT.isNull)
            .and(
                COMPETITION_MATCH.COMPETITION_SETUP_MATCH.`in`(
                    select(COMPETITION_SETUP_MATCH.ID)
                        .from(COMPETITION_SETUP_MATCH)
                        .join(COMPETITION_SETUP_ROUND)
                        .on(COMPETITION_SETUP_MATCH.COMPETITION_SETUP_ROUND.eq(COMPETITION_SETUP_ROUND.ID))
                        .join(COMPETITION_PROPERTIES)
                        .on(COMPETITION_SETUP_ROUND.COMPETITION_SETUP.eq(COMPETITION_PROPERTIES.ID))
                        .join(COMPETITION).on(COMPETITION_PROPERTIES.COMPETITION.eq(COMPETITION.ID))
                        .where(COMPETITION.EVENT.eq(eventId))
                )
            )
            .execute()
    }

    /** Eine Zeile aus [pendingOfEvent]. */
    data class PendingMatch(
        val competitionId: UUID,
        val competitionIdentifier: String,
        val competitionName: String,
        val competitionShortName: String?,
        val matchId: UUID,
        val roundName: String,
        val matchName: String?,
        val finishedAt: LocalDateTime,
    )

    /**
     * Die beendeten Läufe der Veranstaltung ohne Freigabe - genau die, die [releaseFinishedOfEvent]
     * freigäbe und die öffentlich als „Ergebnis folgt“ stehen. Ob die Freigabe überhaupt verlangt
     * ist, fragt der Aufrufer am Schalter der Veranstaltung. Älteste zuerst: Was am längsten
     * wartet, steht oben.
     */
    fun pendingOfEvent(eventId: UUID): JIO<List<PendingMatch>> = Jooq.query {
        select(
            COMPETITION.ID,
            COMPETITION_PROPERTIES.IDENTIFIER,
            COMPETITION_PROPERTIES.NAME,
            COMPETITION_PROPERTIES.SHORT_NAME,
            COMPETITION_SETUP_MATCH.ID,
            COMPETITION_SETUP_ROUND.NAME,
            DSL.coalesce(COMPETITION_MATCH.BYE_NAME, COMPETITION_SETUP_MATCH.NAME),
            COMPETITION_MATCH.FINISHED_AT,
        )
            .from(COMPETITION_MATCH)
            .join(COMPETITION_SETUP_MATCH)
            .on(COMPETITION_MATCH.COMPETITION_SETUP_MATCH.eq(COMPETITION_SETUP_MATCH.ID))
            .join(COMPETITION_SETUP_ROUND)
            .on(COMPETITION_SETUP_MATCH.COMPETITION_SETUP_ROUND.eq(COMPETITION_SETUP_ROUND.ID))
            .join(COMPETITION_PROPERTIES)
            .on(COMPETITION_SETUP_ROUND.COMPETITION_SETUP.eq(COMPETITION_PROPERTIES.ID))
            .join(COMPETITION).on(COMPETITION_PROPERTIES.COMPETITION.eq(COMPETITION.ID))
            .where(COMPETITION.EVENT.eq(eventId))
            .and(COMPETITION_MATCH.FINISHED_AT.isNotNull)
            .and(COMPETITION_MATCH.RESULT_RELEASED_AT.isNull)
            .orderBy(COMPETITION_MATCH.FINISHED_AT.asc())
            .fetch { r ->
                PendingMatch(
                    competitionId = r.value1()!!,
                    competitionIdentifier = r.value2()!!,
                    competitionName = r.value3()!!,
                    competitionShortName = r.value4(),
                    matchId = r.value5()!!,
                    roundName = r.value6()!!,
                    matchName = r.value7(),
                    finishedAt = r.value8()!!,
                )
            }
    }
}

/**
 * Welche Läufe eine Ergebnis-Abfrage liefert (ADR-0122).
 * - [RELEASED_ONLY]: nur öffentlich freigegebene – Boards, Stream-Grafiken.
 * - [WITH_PENDING]: dazu beendete, nicht freigegebene, die als „Ergebnis folgt“ ohne Werte
 *   erscheinen – öffentliche Ergebnisliste, Mein Event.
 * - [ALL]: alles – Arbeitsplätze mit READ RESULT GLOBAL (Sprecher).
 */
enum class ResultReleaseView { RELEASED_ONLY, WITH_PENDING, ALL }

