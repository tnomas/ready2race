package de.lambda9.ready2race.backend.app.event.entity

import java.time.LocalDate
import java.time.LocalDateTime
import java.util.*

data class EventDto(
    val id: UUID,
    val name: String,
    val description: String?,
    val location: String?,
    val registrationAvailableFrom: LocalDateTime?,
    val registrationAvailableTo: LocalDateTime?,
    val lateRegistrationAvailableTo: LocalDateTime?,
    val hasLateRegistrations: Boolean,
    val invoicePrefix: String?,
    val published: Boolean,
    val invoicesProduced: LocalDateTime?,
    val lateInvoicesProduced: LocalDateTime?,
    val paymentDueBy: LocalDate?,
    val latePaymentDueBy: LocalDate?,
    val registrationCount: Int?,
    val registrationsFinalized: Boolean,
    /**
     * Mit der letzten Fixierung "Meldungsnummern nach Bootsnummern vergeben" gesetzt: Die
     * Rundenanlage übernimmt dann die Meldungsnummer als Startnummer in jedem Lauf, und der
     * RaceClocker-Abgleich schreibt keine Listenpositionen in die Startnummern (ADR-0111).
     * Bestehende Läufe ändert der Schalter nicht.
     */
    val teamNumbersAsStartNumbers: Boolean,
    val mixedTeamTerm: String?,
    val challengeEvent: Boolean,
    val challengeResultType: MatchResultType?,
    val allowSelfSubmission: Boolean,
    val submissionNeedsVerification: Boolean,
    val allowParticipantSelfRegistration: Boolean,
    /** Steuert, wer Läufe beenden/aktivieren darf und ob die Kette dabei automatisch weiterzieht. */
    val chainProgressionMode: ChainProgressionMode,
    /** Voreinstellung für die Folgerunden-Automatik; Wettkämpfe können sie einzeln übersteuern. */
    val autoCreateFollowingRounds: Boolean,
    /** Zeigt Pausen/Programmpunkte aus dem Zeitplan auch auf Kiosk und Athleten-Anzeige. */
    val showBreaksOnPublicBoards: Boolean,
    /** Ab welchem Zustand ein Lauf als Ergebnis auf den öffentlichen Ansichten erscheint. */
    val publicResultsVisibility: PublicResultsVisibility,
    /** Ergebnisse erst nach „Ergebnis freigeben“ öffentlich (ADR-0122). */
    val resultsRequireRelease: Boolean = false,
    /**
     * Duerfen Meldende Personen anderer Vereine suchen und melden?
     *
     * Vorbelegung aus. Steht der Schalter an, findet die Meldemaske ueber eine Suche (ab zwei
     * Zeichen, gedeckelte Trefferzahl) auch Personen fremder Vereine, und die Vereinspruefung
     * beim Melden entfaellt. Die Stammdaten bleiben in jedem Fall beim Stammverein; siehe
     * Migration V202608142000.
     */
    val allowCrossClubRegistration: Boolean,
    /** Ob die Durchführungsseite ihren Stand im Hintergrund nachzieht. */
    val executionAutoRefresh: Boolean,
    /** Takt dieses Abgleichs in Sekunden; nur wirksam, wenn [executionAutoRefresh] gesetzt ist. */
    val executionAutoRefreshSeconds: Int,
    val challengesFinished: Boolean?,
    /** Der veranstaltungsweite Hinweisbanner (z.B. Wetterwarnung); null = kein Banner. */
    val notice: EventNoticeDto?,
    /**
     * Ab wann an dieser Veranstaltung vor Ort gearbeitet wird — das Minimum über alle
     * Veranstaltungstage, mit Rückfall auf den Tagesbeginn, wo nichts gepflegt ist.
     *
     * Zusammen mit [lastEventDay] das Fenster, in dem die Helfer-App die Veranstaltung zur Wahl
     * stellt. Bewusst als Datum und nicht als fertiges „läuft gerade": Die App speichert ihre
     * Veranstaltungsliste für den Offline-Betrieb zwischen, und ein berechnetes Kennzeichen wäre
     * am nächsten Morgen falsch. Ein Datum altert nicht.
     *
     * Null nur bei einer Veranstaltung ganz ohne Tage.
     */
    val operationsStartsAt: LocalDateTime?,
    /**
     * Der erste Veranstaltungstag — allein für die Anzeige.
     *
     * Nicht [operationsStartsAt] dafür verwenden: Der Betrieb beginnt oft am Vorabend, und
     * „ab 13.08." als Datum einer Regatta, die am 14.08. anfängt, wäre schlicht falsch.
     */
    val firstEventDay: LocalDate?,
    /** Der letzte Veranstaltungstag; das Fenster schließt mit dessen Ablauf. */
    val lastEventDay: LocalDate?,
    /** Ausrichter der Veranstaltung (ADR-0113/0115): Kontext für Rechte je Veranstaltung. */
    val organizerId: UUID,
    /**
     * Die aktivierten Apps (ADR-0125), Regattabüro immer dabei. Was nicht darin steht, zeigt die Oberfläche
     * in dieser Veranstaltung nirgends.
     */
    val apps: List<EventAppKey>,
    /**
     * Testveranstaltung (ADR-0135): nie öffentlich, keine Rechnungen, keine Mails, samt allen Daten
     * löschbar. Steht beim Anlegen fest und ändert sich danach nicht.
     */
    val test: Boolean = false,
)