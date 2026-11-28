package de.lambda9.ready2race.backend.app.organizer

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.RequestScope
import de.lambda9.ready2race.backend.app.appuser.boundary.AppUserService
import de.lambda9.ready2race.backend.app.appuser.entity.AppUserRegisterRequest
import de.lambda9.ready2race.backend.app.appuser.entity.PasswordResetInitRequest
import de.lambda9.ready2race.backend.app.competitionRegistration.seedEvent
import de.lambda9.ready2race.backend.app.competitionRegistration.seedNamedParticipant
import de.lambda9.ready2race.backend.app.competitionRegistration.seedSingleCompetition
import de.lambda9.ready2race.backend.app.email.entity.EmailLanguage
import de.lambda9.ready2race.backend.app.eventRegistration.entity.ParticipantRegisterCompetitionRequest
import de.lambda9.ready2race.backend.database.generated.enums.Gender
import de.lambda9.ready2race.backend.app.withRequestScope
import de.lambda9.ready2race.backend.database.CLUB_REPRESENTATIVE_ROLE
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.KIO.Companion.unsafeRunSync
import de.lambda9.tailwind.jooq.Jooq
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Konto-Mails (ADR-0128): Registrierung, Passwort zurücksetzen und Vereinsfreigabe gehen im Namen des
 * Ausrichters, den die Anfrage bestimmt (Kontext, sonst der einzige der Installation) - Absender UND Vorlage.
 * Bestimmt sie keinen (zwei Ausrichter, kein Kontext), sind Absender und Vorlage die der Installation.
 */
class AccountMailSenderTest {

    private val organizerB = UUID.fromString("00000000-0000-0000-0001-0000000000c4")

    /** Absender und Vorlage von A; mit [withB] ein zweiter Ausrichter B mit eigenem Absender und eigenen Vorlagen. */
    private fun seed(withB: Boolean) = Jooq.query {
        execute(
            "update organizer set mail_sender_name = 'Büro A', mail_reply_to = 'a@a.example' where id = ?",
            FIRST_ORGANIZER,
        )
        if (withB) {
            execute(
                "insert into organizer (id, name, short_name, mail_sender_name, mail_reply_to, created_at, updated_at) values (?, 'B', 'b-konto', 'Büro B', 'b@b.example', now(), now())",
                organizerB,
            )
        }
        for ((organizer, name) in listOfNotNull(FIRST_ORGANIZER to "A", if (withB) organizerB to "B" else null)) {
            for (key in listOf("USER_REGISTRATION", "USER_RESET_PASSWORD", "CLUB_REPRESENTATIVE_APPROVAL_REQUESTED")) {
                execute(
                    "insert into email_individual_template (key, language, subject, body, body_is_html, created_at, updated_at, organizer) values (?, 'DE', ?, 'Text', false, now(), now(), ?)",
                    key, "Vorlage $name", organizer,
                )
            }
        }
    }

    /** Absendername, Antwortadresse und Betreff der zuletzt an [recipient] eingereihten Mail. */
    private fun mailTo(recipient: String) = Jooq.query {
        val r = fetchOne(
            "select sender_name, reply_to, subject from email where recipient = ? order by created_at desc limit 1",
            recipient,
        )!!
        Triple(r.get(0) as String?, r.get(1) as String?, r.get(2) as String)
    }

    private fun <E, A> App<E, A>.inOrganizer(organizer: UUID): App<E, A> = KIO.comprehension {
        val env = !KIO.access<JEnv>()
        unsafeRunSync(env.withRequestScope(RequestScope.forOrganizer(organizer))).fold(
            onError = { cause -> error("im Ausrichter $organizer gescheitert: $cause") },
            onSuccess = { KIO.ok(it) },
        )
    }

    private val ofA = Triple("Büro A", "a@a.example", "Vorlage A")
    private val ofB = Triple("Büro B", "b@b.example", "Vorlage B")

    // --- Registrierung -------------------------------------------------------------------------------

    private fun register(email: String) = AppUserService.register(
        AppUserRegisterRequest(
            email = email,
            password = "5kFlg09?\$!dF",
            firstname = "Neue",
            lastname = "Person",
            clubId = null,
            clubname = "Verein $email",
            language = EmailLanguage.DE,
            callbackUrl = "https://example.org/verify/",
            registerToSingleCompetitions = emptyList(),
            birthYear = null,
            gender = null,
        )
    )

    @Test
    fun `Registrierung - ein Ausrichter mit eigenem Absender schickt sie`() = testComprehension {
        !seed(withB = false)
        !register("reg-a@example.org")
        assertEquals(ofA, !mailTo("reg-a@example.org"))
    }

    @Test
    fun `Registrierung - zwei Ausrichter ohne Kontext gehen auf die Installation`() = testComprehension {
        !seed(withB = true)
        !register("reg-inst@example.org")
        val (name, replyTo, subject) = !mailTo("reg-inst@example.org")
        assertEquals(null to null, name to replyTo)
        assert(subject != "Vorlage A" && subject != "Vorlage B") { "Vorlage der Installation erwartet, war $subject" }
    }

    /**
     * Registrierung mit Wettkämpfen einer Veranstaltung: Den Ausrichter bestimmt der Server aus den Wettkämpfen
     * (alle aus einer veröffentlichten, offenen Veranstaltung mit Selbstmeldung) - nicht der Anfragende per
     * Kopfzeile. Auch mit zwei Ausrichtern ohne Kontext geht die Mail im Namen dieses Ausrichters.
     */
    @Test
    fun `Registrierung mit Wettkämpfen - der Ausrichter der Veranstaltung schickt sie`() = testComprehension {
        !seed(withB = true)
        val event = seedEvent(participantSelfRegistration = true)
        !Jooq.query { execute("update event set organizer = ? where id = ?", organizerB, event) }
        val competition = seedSingleCompetition(event, seedNamedParticipant())
        !AppUserService.register(
            AppUserRegisterRequest(
                email = "reg-b@example.org",
                password = "5kFlg09?\$!dF",
                firstname = "Neue",
                lastname = "Person",
                clubId = null,
                clubname = "Verein reg-b",
                language = EmailLanguage.DE,
                callbackUrl = "https://example.org/verify/",
                registerToSingleCompetitions = listOf(ParticipantRegisterCompetitionRequest(competition, null, null)),
                birthYear = 1990,
                gender = Gender.F,
            )
        )
        assertEquals(ofB, !mailTo("reg-b@example.org"))
    }

    // --- Passwort zurücksetzen -----------------------------------------------------------------------

    private fun seedAccount(email: String) = Jooq.query {
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'P', 'W', 'de', now(), now())",
            UUID.randomUUID(), email,
        )
    }

    private fun resetPassword(email: String) = AppUserService.initPasswordReset(
        PasswordResetInitRequest(email = email, language = EmailLanguage.DE, callbackUrl = "http://localhost/reset/"),
    )

    @Test
    fun `Passwort - ein Ausrichter mit eigenem Absender schickt sie`() = testComprehension {
        !seed(withB = false)
        !seedAccount("pw-a@example.org")
        !resetPassword("pw-a@example.org")
        assertEquals(ofA, !mailTo("pw-a@example.org"))
    }

    @Test
    fun `Passwort - zwei Ausrichter ohne Kontext gehen auf die Installation, mit Kontext auf dessen Ausrichter`() =
        testComprehension {
            !seed(withB = true)
            !seedAccount("pw-inst@example.org")
            !resetPassword("pw-inst@example.org")
            val (name, replyTo, subject) = !mailTo("pw-inst@example.org")
            assertEquals(null to null, name to replyTo)
            assert(subject != "Vorlage A" && subject != "Vorlage B") { "Vorlage der Installation erwartet, war $subject" }

            !resetPassword("pw-inst@example.org").inOrganizer(organizerB)
            assertEquals(ofB, !mailTo("pw-inst@example.org"))
        }

    // --- Vereinsfreigabe -----------------------------------------------------------------------------

    private fun seedClubWithRepresentative(email: String) = Jooq.query {
        val club = UUID.randomUUID()
        val user = UUID.randomUUID()
        execute("insert into club (id, name, created_at, updated_at) values (?, ?, now(), now())", club, "Verein $email")
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, club, created_at, updated_at) values (?, ?, 'x', 'V', 'R', 'de', ?, now(), now())",
            user, email, club,
        )
        execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
        execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, CLUB_REPRESENTATIVE_ROLE)
        club
    }

    @Test
    fun `Vereinsfreigabe - ein Ausrichter mit eigenem Absender schickt sie`() = testComprehension {
        !seed(withB = false)
        val club = !seedClubWithRepresentative("vf-a@example.org")
        !AppUserService.notifyClubRepresentativesAboutPendingApproval(club, "Neue Person")
        assertEquals(ofA, !mailTo("vf-a@example.org"))
    }

    @Test
    fun `Vereinsfreigabe - zwei Ausrichter ohne Kontext gehen auf die Installation`() = testComprehension {
        !seed(withB = true)
        val club = !seedClubWithRepresentative("vf-inst@example.org")
        !AppUserService.notifyClubRepresentativesAboutPendingApproval(club, "Neue Person")
        val (name, replyTo, subject) = !mailTo("vf-inst@example.org")
        assertEquals(null to null, name to replyTo)
        assert(subject != "Vorlage A" && subject != "Vorlage B") { "Vorlage der Installation erwartet, war $subject" }
    }
}
