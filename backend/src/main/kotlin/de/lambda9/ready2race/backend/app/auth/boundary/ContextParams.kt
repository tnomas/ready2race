package de.lambda9.ready2race.backend.app.auth.boundary

import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import java.util.UUID

/**
 * Auflösung Objekt → Veranstaltung bzw. Ausrichter (ADR-0115): je Pfad- oder Query-Parameter einer
 * Route eine Abfrage, die sagt, wem das adressierte Objekt gehört. Der Abnahmetest
 * (`RouteSeparationTest`) verlangt, dass jeder Pfadparameter jeder Route hier steht; eine neue Route
 * mit neuem Parameter fällt dort auf, nicht erst im Betrieb.
 */
object ContextParams {

    sealed interface Owner {
        data class OfEvent(val event: UUID) : Owner
        data class OfOrganizer(val organizer: UUID) : Owner
    }

    enum class Kind {
        /** Objekt einer Veranstaltung; die Abfrage liefert ihre Kennung. */
        EVENT,
        /** Objekt eines Ausrichters (Katalog, Vorlage, eigene Rolle, Rechnung). */
        ORGANIZER,
        /** Liefert Veranstaltung und Ausrichter (eines von beiden, z. B. Ablauf an Wettkampf oder Vorlage). */
        EVENT_OR_ORGANIZER,
        /** Objekt der Plattform (Konto, Verein, Person, Anbieter): trägt keinen Kontext bei. */
        PLATFORM,
        /** Kein Objekt (Token, Aufzählung, Dateiname). */
        NONE,
    }

    data class Param(
        val name: String,
        val kind: Kind,
        val sql: String? = null,
        /** Nur wenn der Pfad dieses Stück enthält (gleicher Name, verschiedene Objekte). */
        val pathMarker: String? = null,
        /** Wert ist Text statt UUID. */
        val text: Boolean = false,
    )

    private fun event(name: String, sql: String, marker: String? = null, text: Boolean = false) =
        Param(name, Kind.EVENT, sql, marker, text)

    private fun organizer(name: String, table: String) =
        Param(name, Kind.ORGANIZER, "select organizer from $table where id = ?")

    private fun platform(name: String, marker: String? = null) = Param(name, Kind.PLATFORM, pathMarker = marker)
    private fun none(name: String) = Param(name, Kind.NONE)

    private const val MATCH_EVENT = """
        select c.event from competition_setup_match csm
            join competition_setup_round csr on csr.id = csm.competition_setup_round
            join competition_setup cs on cs.competition_properties = csr.competition_setup
            join competition_properties cp on cp.id = cs.competition_properties
            join competition c on c.id = cp.competition
        where csm.id = ?"""

    private const val REGISTRATION_EVENT = """
        select c.event from competition_registration cr join competition c on c.id = cr.competition where cr.id = ?"""

    private const val MATCH_TEAM_EVENT = """
        select c.event from competition_match_team cmt
            join competition_registration cr on cr.id = cmt.competition_registration
            join competition c on c.id = cr.competition
        where cmt.id = ?"""

    val all: List<Param> = listOf(
        // Veranstaltung selbst (Pfad /event/{eventId}, Query ?event= / ?eventId=)
        event("eventId", "select id from event where id = ?"),
        event("event", "select id from event where id = ?"),

        // Objekte einer Veranstaltung
        event("competitionId", "select event from competition where id = ?"),
        event("competition", "select event from competition where id = ?"),
        event("competitionMatchId", MATCH_EVENT),
        event("matchId", MATCH_EVENT),
        event("competitionRegistrationId", REGISTRATION_EVENT),
        event("registrationId", REGISTRATION_EVENT),
        event("substitutionId", "select c.event from substitution s join competition_registration cr on cr.id = s.competition_registration join competition c on c.id = cr.competition where s.id = ?"),
        event("teamId", MATCH_TEAM_EVENT),
        event("competitionMatchTeamId", MATCH_TEAM_EVENT),
        event("noteId", "select c.event from match_team_note n join competition_match_team cmt on cmt.id = n.competition_match_team join competition_registration cr on cr.id = cmt.competition_registration join competition c on c.id = cr.competition where n.id = ?"),
        event("resultDocumentId", "select c.event from competition_match_team_document d join competition_match_team cmt on cmt.id = d.competition_match_team_id join competition_registration cr on cr.id = cmt.competition_registration join competition c on c.id = cr.competition where d.id = ?"),
        Param(
            "setupRoundId", Kind.EVENT_OR_ORGANIZER,
            """select c.event, cst.organizer from competition_setup_round csr
                   left join competition_setup cs on cs.competition_properties = csr.competition_setup
                   left join competition_properties cp on cp.id = cs.competition_properties
                   left join competition c on c.id = cp.competition
                   left join competition_setup_template cst on cst.id = csr.competition_setup_template
               where csr.id = ?""",
        ),
        event("eventRegistrationId", "select event from event_registration where id = ?"),
        event("eventDayId", "select event from event_day where id = ?"),
        event("eventDocumentId", "select event from event_document where id = ?"),
        event("taskId", "select event from task where id = ?"),
        event("workshiftId", "select event from work_shift where id = ?"),
        event("slotId", "select event from event_schedule_slot where id = ?"),
        event("boardId", "select event_id from board where id = ?"),
        event("sceneId", "select event from stream_scene where id = ?"),
        event("stationId", "select event from timing_station where id = ?"),
        event("station", "select event from timing_station where id = ?"),
        event("sequenceId", "select event from timing_start_sequence where id = ?"),
        event("entryId", "select s.event from timing_start_sequence_entry e join timing_start_sequence s on s.id = e.sequence where e.id = ?"),
        event("timeMarkId", "select event from timing_time_mark where id = ?"),
        event("modeId", "select event from timing_mode where id = ?"),
        event("toneSetId", "select event from timing_tone_set where id = ?"),
        event("tokenId", "select event from timing_device_token where id = ?"),
        event("raceId", "select event from raceclocker_race where id = ?"),
        event("trackingId", "select event from participant_tracking where id = ?"),
        event("offerId", "select event from material_offer where id = ?"),
        event("requestId", "select mo.event from material_request mr join material_offer mo on mo.id = mr.material_offer where mr.id = ?"),
        event("itemId", "select event from event_export_bundle_item where id = ?", marker = "/exportBundle/"),
        event("qrCodeId", "select event from qr_codes where qr_code_id = ?", text = true),
        event("qrCode", "select event from qr_codes where qr_code_id = ?", text = true),

        // Objekte eines Ausrichters
        organizer("bankAccountId", "bank_account"),
        organizer("contactId", "contact_information"),
        organizer("competitionCategoryId", "competition_category"),
        organizer("competitionSetupTemplateId", "competition_setup_template"),
        organizer("competitionTemplateId", "competition_template"),
        organizer("documentTemplateId", "document_template"),
        organizer("eventDocumentTypeId", "event_document_type"),
        organizer("feeId", "fee"),
        organizer("gapDocumentTemplateId", "gap_document_template"),
        organizer("matchResultImportConfigId", "match_result_import_config"),
        organizer("namedParticipantId", "named_participant"),
        organizer("paceReferenceId", "pace_reference"),
        organizer("participantRequirementId", "participant_requirement"),
        organizer("requirementId", "participant_requirement"),
        organizer("ratingCategoryId", "rating_category"),
        organizer("ratingCategory", "rating_category"),
        organizer("startListConfigId", "startlist_export_config"),
        organizer("workTypeId", "work_type"),
        // Eine Rechnung zu einer Meldung gehört deren Veranstaltung, sonst ihrem Ausrichter. Nur über den
        // Ausrichter aufgelöst, öffnete `?event=<eigene>` die Rechnungen jeder anderen Veranstaltung
        // desselben Ausrichters für eine Kasse nur an einer Veranstaltung (Review B3a).
        Param(
            "invoiceId", Kind.EVENT_OR_ORGANIZER,
            """select er.event, i.organizer from invoice i
               left join event_registration_invoice eri on eri.invoice = i.id
               left join event_registration er on er.id = eri.event_registration
               where i.id = ?""",
        ),
        // Job-Rollen haben keinen Ausrichter (Plattform), eigene Rollen ihren.
        organizer("roleId", "role"),
        // Eine Einladung hat genau einen Kontext (oder keinen).
        Param(
            "invitationId", Kind.EVENT_OR_ORGANIZER,
            "select event, organizer from app_user_invitation_has_role where app_user_invitation = ? limit 1",
        ),

        // Kontext ausdrücklich im Pfad (Team, Einladung)
        Param("organizerId", Kind.ORGANIZER, "select id from organizer where id = ?"),
        Param("assignmentId", Kind.EVENT_OR_ORGANIZER, "select event, organizer from app_user_has_role where id = ?"),

        // Plattform
        platform("userId"),
        platform("clubId"),
        platform("additionalClubId"),
        platform("participantId"),
        platform("providerId"),
        platform("damageId"),
        platform("photoId"),
        platform("typeId"),
        platform("itemId", marker = "/materialProvider/"),
        platform("ruleId"),
        platform("nameKey"),

        // Kein Objekt
        none("accessToken"),
        none("shortName"),
        none("passwordResetToken"),
        none("linkToken"),
        none("claimToken"),
        none("graphicType"),
        none("documentType"),
        none("folderName"),
    )

    private val byName: Map<String, List<Param>> = all.groupBy { it.name }

    /** Query-Parameter, die einen Kontext tragen; alle übrigen Query-Parameter sind Filter. */
    val contextQueryParams = setOf(
        "event", "eventId", "competition", "competitionId", "station", "stationId",
        "requirementId", "ratingCategory", "ratingCategoryId", "matchId", "eventDayId",
    )

    fun isKnown(name: String): Boolean = byName.containsKey(name)

    fun lookup(name: String, path: String): Param? {
        val candidates = byName[name] ?: return null
        return candidates.firstOrNull { it.pathMarker != null && path.contains(it.pathMarker) }
            ?: candidates.firstOrNull { it.pathMarker == null }
            ?: candidates.first()
    }

    /** Wem gehört das Objekt? `null`, wenn es nicht existiert oder der Parameter keinen Kontext trägt. */
    fun owner(param: Param, value: String): JIO<Owner?> = Jooq.query {
        val sql = param.sql ?: return@query null
        val key: Any = if (param.text) value else (runCatching { UUID.fromString(value) }.getOrNull() ?: return@query null)
        val row = fetchOne(sql, key) ?: return@query null
        when (param.kind) {
            Kind.EVENT -> (row.get(0) as UUID?)?.let { Owner.OfEvent(it) }
            Kind.ORGANIZER -> (row.get(0) as UUID?)?.let { Owner.OfOrganizer(it) }
            Kind.EVENT_OR_ORGANIZER -> (row.get(0) as UUID?)?.let { Owner.OfEvent(it) }
                ?: (row.get(1) as UUID?)?.let { Owner.OfOrganizer(it) }
            Kind.PLATFORM, Kind.NONE -> null
        }
    }
}
