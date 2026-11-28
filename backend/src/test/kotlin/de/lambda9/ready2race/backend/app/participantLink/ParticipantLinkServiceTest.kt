package de.lambda9.ready2race.backend.app.participantLink

import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.appuser.boundary.AppUserService
import de.lambda9.ready2race.backend.app.appuser.entity.AppUserRegisterRequest
import de.lambda9.ready2race.backend.app.appuser.entity.VerifyRegistrationRequest
import de.lambda9.ready2race.backend.app.competitionRegistration.SeededRegistrations
import de.lambda9.ready2race.backend.app.competitionRegistration.seedParticipant
import de.lambda9.ready2race.backend.app.competitionRegistration.seedRegistrations
import de.lambda9.ready2race.backend.app.email.entity.EmailLanguage
import de.lambda9.ready2race.backend.app.eventInfo.boundary.MyEventService
import de.lambda9.ready2race.backend.app.eventInfo.entity.EventInfoProblem
import de.lambda9.ready2race.backend.app.participant.control.ParticipantRepo
import de.lambda9.ready2race.backend.app.participantLink.boundary.ParticipantLinkService
import de.lambda9.ready2race.backend.app.participantLink.control.ParticipantAccountLinkRepo
import de.lambda9.ready2race.backend.app.participantLink.entity.ParticipantLinkError
import de.lambda9.ready2race.backend.app.participantLink.entity.ParticipantLinkInviteRequest
import de.lambda9.ready2race.backend.app.participantLink.entity.ParticipantLinkOrigin
import de.lambda9.ready2race.backend.app.participantLink.entity.ParticipantLinkState
import de.lambda9.ready2race.backend.database.generated.enums.Gender
import de.lambda9.ready2race.backend.database.generated.tables.records.ParticipantAccountLinkRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_REGISTRATION
import de.lambda9.ready2race.backend.database.generated.tables.references.EMAIL
import de.lambda9.ready2race.backend.database.generated.tables.references.PARTICIPANT
import de.lambda9.ready2race.backend.database.generated.tables.references.PARTICIPANT_ACCOUNT_INVITATION
import de.lambda9.ready2race.backend.database.generated.tables.references.PARTICIPANT_ACCOUNT_LINK
import de.lambda9.ready2race.backend.database.generated.tables.references.SUBSTITUTION
import de.lambda9.ready2race.backend.database.generated.tables.records.SubstitutionRecord
import de.lambda9.ready2race.testing.kio.TestComprehensionScope
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/**
 * Die Verbindung Person–Konto (ADR-0129): Der Verein lädt ein, nur das angemeldete Konto verbindet, beide
 * lösen; die Verbindung öffnet „Mein Event“ ohne Code und endet mit dem Lösen sofort.
 */
class ParticipantLinkServiceTest {

    private val callback = "https://example.org/personLink/"

    private fun inviteRequest() = ParticipantLinkInviteRequest(callback, EmailLanguage.DE)

    private fun TestComprehensionScope<JEnv>.account(email: String = "konto-${UUID.randomUUID()}@example.org"): UUID {
        val id = UUID.randomUUID()
        !Jooq.query {
            execute(
                "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Konto', 'Inhaber', 'de', now(), now())",
                id, email,
            )
        }
        return id
    }

    private fun TestComprehensionScope<JEnv>.setEmail(participant: UUID, email: String?) {
        !Jooq.query { update(PARTICIPANT).set(PARTICIPANT.EMAIL, email).where(PARTICIPANT.ID.eq(participant)).execute() }
    }

    private fun TestComprehensionScope<JEnv>.tokenOf(participant: UUID): String = !Jooq.query {
        select(PARTICIPANT_ACCOUNT_INVITATION.TOKEN).from(PARTICIPANT_ACCOUNT_INVITATION)
            .where(PARTICIPANT_ACCOUNT_INVITATION.PARTICIPANT.eq(participant))
            .fetchOne(PARTICIPANT_ACCOUNT_INVITATION.TOKEN)!!
    }

    private fun TestComprehensionScope<JEnv>.mailsTo(email: String): List<String> = !Jooq.query {
        select(EMAIL.BODY).from(EMAIL).where(EMAIL.RECIPIENT.eq(email)).fetch(EMAIL.BODY).map { it!! }
    }

    private fun TestComprehensionScope<JEnv>.state(s: SeededRegistrations, participant: UUID = s.b.participantId) =
        (!ParticipantLinkService.status(s.b.clubId, participant)).dto

    /** Lädt Bs Person ein und bestätigt mit [account]. */
    private fun TestComprehensionScope<JEnv>.linkB(s: SeededRegistrations, account: UUID) {
        setEmail(s.b.participantId, "person-b@example.org")
        !ParticipantLinkService.invite(s.b.clubId, s.b.participantId, inviteRequest(), s.b.user.id!!)
        !ParticipantLinkService.confirm(tokenOf(s.b.participantId), account)
    }

    @Test
    fun `Einladung ohne E-Mail an der Person geht nicht`() = testComprehension {
        val s = seedRegistrations()
        assertKIOFails(ParticipantLinkError.EmailMissing) {
            ParticipantLinkService.invite(s.b.clubId, s.b.participantId, inviteRequest(), s.b.user.id!!)
        }
        assertEquals(ParticipantLinkState.NONE, state(s).state)
    }

    @Test
    fun `Einladung geht an die Adresse der Person und verrät nichts über Konten`() = testComprehension {
        val s = seedRegistrations()
        val withAccount = "hat-konto-${UUID.randomUUID()}@example.org"
        val withoutAccount = "ohne-konto-${UUID.randomUUID()}@example.org"
        account(withAccount)
        val other = seedParticipant(s.b.clubId, "Ohne")
        setEmail(s.b.participantId, withAccount)
        setEmail(other, withoutAccount)

        val a = !ParticipantLinkService.invite(s.b.clubId, s.b.participantId, inviteRequest(), s.b.user.id!!)
        val b = !ParticipantLinkService.invite(s.b.clubId, other, inviteRequest(), s.b.user.id!!)
        assertEquals(a, b)
        listOf(withAccount to s.b.participantId, withoutAccount to other).forEach { (mail, person) ->
            val bodies = mailsTo(mail)
            assertEquals(1, bodies.size, mail)
            assertTrue(bodies.single().contains(callback + tokenOf(person)), "Link fehlt")
        }
        // Der Verein sieht „eingeladen“ mit seiner eigenen Adresse - nie mehr.
        val status = state(s)
        assertEquals(ParticipantLinkState.INVITED, status.state)
        assertEquals(withAccount, status.invitedEmail)
        assertNotNull(status.expiresAt)
    }

    @Test
    fun `Erneut senden ersetzt den Link`() = testComprehension {
        val s = seedRegistrations()
        setEmail(s.b.participantId, "person-b@example.org")
        !ParticipantLinkService.invite(s.b.clubId, s.b.participantId, inviteRequest(), s.b.user.id!!)
        val first = tokenOf(s.b.participantId)
        !ParticipantLinkService.invite(s.b.clubId, s.b.participantId, inviteRequest(), s.b.user.id!!)
        val second = tokenOf(s.b.participantId)
        assertTrue(first != second)
        assertKIOFails(ParticipantLinkError.NotFound) { ParticipantLinkService.preview(first) }
        !ParticipantLinkService.preview(second)
    }

    @Test
    fun `Der Link allein verbindet nichts, erst die Bestätigung des Kontos`() = testComprehension {
        val s = seedRegistrations()
        val konto = account()
        setEmail(s.b.participantId, "person-b@example.org")
        !ParticipantLinkService.invite(s.b.clubId, s.b.participantId, inviteRequest(), s.b.user.id!!)
        val token = tokenOf(s.b.participantId)

        val preview = (!ParticipantLinkService.preview(token)).dto
        assertEquals("Person B", preview.lastname)
        assertEquals(ParticipantLinkState.INVITED, state(s).state)

        !ParticipantLinkService.confirm(token, konto)
        assertEquals(ParticipantLinkState.LINKED, state(s).state)
        // Eingelöst: derselbe Link führt nirgends mehr hin.
        assertKIOFails(ParticipantLinkError.NotFound) { ParticipantLinkService.confirm(token, konto) }

        val own = (!ParticipantLinkService.ownLinks(konto)).data
        assertEquals(listOf(s.b.participantId), own.map { it.participantId })
        // Die Person ist zur veröffentlichten Veranstaltung gemeldet: dort zeigt „Mein Event“ etwas.
        assertEquals(listOf(s.eventId), own.single().events.map { it.eventId })
    }

    @Test
    fun `Meine Personen nennt auch Veranstaltungen, in denen die Person nur über eine Ummeldung startet`() =
        testComprehension {
            // Dieselbe Auswahl wie „Mein Event“ (MyEventRepo: eigene Meldung ODER eingewechselt): Wer
            // nur als Ersatz im Boot sitzt, erreicht „Mein Event“ über die Verbindung – die Liste
            // muss den Weg dorthin anbieten.
            val s = seedRegistrations()
            val ersatz = seedParticipant(s.b.clubId, "Ersatz")
            val now = LocalDateTime.now()
            !Jooq.query {
                insertInto(SUBSTITUTION).set(
                    SubstitutionRecord(
                        id = UUID.randomUUID(),
                        competitionRegistration = s.registrationOfB,
                        participantOut = s.b.participantId,
                        participantIn = ersatz,
                        namedParticipant = s.namedParticipantId,
                        orderForRound = 1,
                        createdAt = now,
                        updatedAt = now,
                    )
                ).execute()
            }
            val konto = account()
            setEmail(ersatz, "ersatz@example.org")
            !ParticipantLinkService.invite(s.b.clubId, ersatz, inviteRequest(), s.b.user.id!!)
            !ParticipantLinkService.confirm(tokenOf(ersatz), konto)

            val own = (!ParticipantLinkService.ownLinks(konto)).data
            assertEquals(listOf(s.eventId), own.single().events.map { it.eventId })
        }

    @Test
    fun `Abgelaufene Einladung ist wie eine unbekannte`() = testComprehension {
        val s = seedRegistrations()
        setEmail(s.b.participantId, "person-b@example.org")
        !ParticipantLinkService.invite(s.b.clubId, s.b.participantId, inviteRequest(), s.b.user.id!!)
        val token = tokenOf(s.b.participantId)
        !Jooq.query {
            update(PARTICIPANT_ACCOUNT_INVITATION).set(PARTICIPANT_ACCOUNT_INVITATION.EXPIRES_AT, LocalDateTime.now().minusMinutes(1)).execute()
        }
        assertKIOFails(ParticipantLinkError.NotFound) { ParticipantLinkService.preview(token) }
        assertKIOFails(ParticipantLinkError.NotFound) { ParticipantLinkService.confirm(token, account()) }
        assertKIOFails(ParticipantLinkError.NotFound) { ParticipantLinkService.preview("unbekannt") }
    }

    @Test
    fun `Ein Konto höchstens eine Person je Verein, eine Person höchstens ein Konto`() = testComprehension {
        val s = seedRegistrations()
        val konto = account()
        linkB(s, konto)

        // Zweite Person desselben Vereins mit demselben Konto: 409.
        val second = seedParticipant(s.b.clubId, "Zweite")
        setEmail(second, "zweite@example.org")
        !ParticipantLinkService.invite(s.b.clubId, second, inviteRequest(), s.b.user.id!!)
        assertKIOFails(ParticipantLinkError.AccountAlreadyLinkedInClub) {
            ParticipantLinkService.confirm(tokenOf(second), konto)
        }

        // Person eines anderen Vereins mit demselben Konto: erlaubt (eine je Verein).
        setEmail(s.a.participantId, "person-a@example.org")
        !ParticipantLinkService.invite(s.a.clubId, s.a.participantId, inviteRequest(), s.a.user.id!!)
        !ParticipantLinkService.confirm(tokenOf(s.a.participantId), konto)
        assertEquals(2, (!ParticipantLinkService.ownLinks(konto)).data.size)

        // Verbundene Person: keine neue Einladung.
        assertKIOFails(ParticipantLinkError.AlreadyLinked) {
            ParticipantLinkService.invite(s.b.clubId, s.b.participantId, inviteRequest(), s.b.user.id!!)
        }
    }

    @Test
    fun `Wettlauf um die Person endet als 409, nicht als 500`() = testComprehension {
        val s = seedRegistrations()
        linkB(s, account())
        val result = !ParticipantAccountLinkRepo.create(record(s.b.participantId, s.b.clubId, account()))
        assertEquals(ParticipantAccountLinkRepo.Insert.PARTICIPANT_TAKEN, result)
    }

    @Test
    fun `Wettlauf um das Konto im Verein endet als 409, nicht als 500`() = testComprehension {
        val s = seedRegistrations()
        val konto = account()
        linkB(s, konto)
        val other = seedParticipant(s.b.clubId, "Andere")
        val result = !ParticipantAccountLinkRepo.create(record(other, s.b.clubId, konto))
        assertEquals(ParticipantAccountLinkRepo.Insert.ACCOUNT_TAKEN_IN_CLUB, result)
    }

    private fun record(participant: UUID, club: UUID, appUser: UUID) = ParticipantAccountLinkRecord(
        id = UUID.randomUUID(),
        participant = participant,
        club = club,
        appUser = appUser,
        origin = ParticipantLinkOrigin.INVITATION.name,
        createdAt = LocalDateTime.now(),
    )

    @Test
    fun `Mein Event über die Verbindung, Lösen beendet den Zugang sofort`() = testComprehension {
        val s = seedRegistrations()
        val konto = account()
        val fremd = account()
        assertKIOFails(EventInfoProblem.QrCodeNotFound("")) {
            MyEventService.getMyEventLinked(s.eventId, s.b.participantId, konto)
        }
        linkB(s, konto)

        val dto = (!MyEventService.getMyEventLinked(s.eventId, s.b.participantId, konto)).dto
        assertTrue(dto.displayName.contains("Person B"), dto.displayName)
        assertKIOFails(EventInfoProblem.QrCodeNotFound("")) {
            MyEventService.getMyEventLinked(s.eventId, s.b.participantId, fremd)
        }
        // Ein fremdes Konto kann die Verbindung nicht lösen.
        assertKIOFails(ParticipantLinkError.NotFound) { ParticipantLinkService.releaseOwn(s.b.participantId, fremd) }

        !ParticipantLinkService.releaseOwn(s.b.participantId, konto)
        assertKIOFails(EventInfoProblem.QrCodeNotFound("")) {
            MyEventService.getMyEventLinked(s.eventId, s.b.participantId, konto)
        }
        assertEquals(ParticipantLinkState.RELEASED, state(s).state)
        assertEquals(emptyList(), (!ParticipantLinkService.ownLinks(konto)).data)
    }

    @Test
    fun `Der Verein löst Verbindung und offene Einladung`() = testComprehension {
        val s = seedRegistrations()
        val konto = account()
        linkB(s, konto)
        !ParticipantLinkService.releaseByClub(s.b.clubId, s.b.participantId, s.b.user.id!!)
        assertEquals(ParticipantLinkState.RELEASED, state(s).state)
        assertKIOFails(EventInfoProblem.QrCodeNotFound("")) {
            MyEventService.getMyEventLinked(s.eventId, s.b.participantId, konto)
        }

        // Offene Einladung zurückziehen: der Link gilt nicht mehr.
        !ParticipantLinkService.invite(s.b.clubId, s.b.participantId, inviteRequest(), s.b.user.id!!)
        val token = tokenOf(s.b.participantId)
        !ParticipantLinkService.releaseByClub(s.b.clubId, s.b.participantId, s.b.user.id!!)
        assertKIOFails(ParticipantLinkError.NotFound) { ParticipantLinkService.preview(token) }

        // Danach neu verbinden geht.
        !ParticipantLinkService.invite(s.b.clubId, s.b.participantId, inviteRequest(), s.b.user.id!!)
        !ParticipantLinkService.confirm(tokenOf(s.b.participantId), konto)
        assertEquals(ParticipantLinkState.LINKED, state(s).state)
    }

    @Test
    fun `Nur der Stammverein sieht und pflegt die Verbindung`() = testComprehension {
        val s = seedRegistrations()
        setEmail(s.b.participantId, "person-b@example.org")
        assertKIOFails(ParticipantLinkError.ParticipantNotFound) { ParticipantLinkService.status(s.a.clubId, s.b.participantId) }
        assertKIOFails(ParticipantLinkError.ParticipantNotFound) {
            ParticipantLinkService.invite(s.a.clubId, s.b.participantId, inviteRequest(), s.a.user.id!!)
        }
        assertKIOFails(ParticipantLinkError.ParticipantNotFound) {
            ParticipantLinkService.releaseByClub(s.a.clubId, s.b.participantId, s.a.user.id!!)
        }
    }

    @Test
    fun `Die Selbstregistrierung verbindet ausdrücklich`() = testComprehension {
        val email = "selbst-${UUID.randomUUID()}@example.org"
        !AppUserService.register(
            AppUserRegisterRequest(
                email = email,
                password = "5kFlg09?\$!dF",
                firstname = "Selbst",
                lastname = "Gemeldet",
                clubId = null,
                clubname = "Neuer Verein ${UUID.randomUUID()}",
                language = EmailLanguage.DE,
                callbackUrl = "https://example.org/verify/",
                registerToSingleCompetitions = emptyList(),
                birthYear = 1995,
                gender = Gender.F,
            )
        )
        val token = !Jooq.query {
            select(APP_USER_REGISTRATION.TOKEN).from(APP_USER_REGISTRATION)
                .where(APP_USER_REGISTRATION.EMAIL.eq(email)).fetchOne(APP_USER_REGISTRATION.TOKEN)
        }
        !AppUserService.verifyRegistration(VerifyRegistrationRequest(token!!, "https://example.org/verify/"))

        val userId = !Jooq.query { select(APP_USER.ID).from(APP_USER).where(APP_USER.EMAIL.eq(email)).fetchOne(APP_USER.ID) }
        val participant = !Jooq.query { selectFrom(PARTICIPANT).where(PARTICIPANT.EMAIL.eq(email)).fetchOne() }
        assertNotNull(participant)
        val origin = !Jooq.query {
            select(PARTICIPANT_ACCOUNT_LINK.ORIGIN).from(PARTICIPANT_ACCOUNT_LINK)
                .where(PARTICIPANT_ACCOUNT_LINK.PARTICIPANT.eq(participant.id))
                .and(PARTICIPANT_ACCOUNT_LINK.APP_USER.eq(userId))
                .and(PARTICIPANT_ACCOUNT_LINK.RELEASED_AT.isNull)
                .fetchOne(PARTICIPANT_ACCOUNT_LINK.ORIGIN)
        }
        assertEquals(ParticipantLinkOrigin.SELF_REGISTRATION.name, origin)
        // Die Person bleibt ein Eintrag ihres Vereins.
        assertNotNull(!ParticipantRepo.get(participant.id))
    }
}
