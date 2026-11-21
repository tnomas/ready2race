import "@typespec/http";
import "@typespec/rest";

using TypeSpec.Http;
using TypeSpec.Rest;

namespace Ready2Race;

// ============================================================================
// Models
// ============================================================================

model EventDto {
  // Event information
  // (Auszug) Mit der letzten Fixierung "Meldungsnummern nach Bootsnummern vergeben" gesetzt: Die
  // Rundenanlage übernimmt die Meldungsnummer als Startnummer in jedem Lauf (ADR-0111). Gilt für
  // neu anzulegende Runden; jeder Lauf trägt die Regel, mit der er angelegt wurde.
  teamNumbersAsStartNumbers: boolean;
  // Ausrichter der Veranstaltung: Kontext der Zuweisungen beim Ausrichter (ADR-0115).
  organizerId?: string; // UUID, immer gesendet; optional nur für bestehende Clients
  // Ergebnisse erst nach „Ergebnis freigeben“ öffentlich (ADR-0122); Vorgabe aus.
  resultsRequireRelease?: boolean;
}

// Anlegen: Pflicht sind nur name und challengeEvent (bei Challenge challengeResultType); alle Schalter
// haben Vorgaben (aus bzw. FINISHED_ONLY), damit ein knapper Dialog nicht an Feldern scheitert, die erst die
// Abschnitte einstellen (ADR-0119).
model CreateEventRequest {
  name: string;
  challengeEvent: boolean;
  // weitere Felder optional, siehe documentation.yaml
}

// Übergang bis B3c: ganzes Objekt, verlangt alle Abschnittsrechte. Veraltet.
model UpdateEventRequest {
  // Event update data
}

// Abschnitte der Veranstaltung (ADR-0119). Teil-Update: fehlend oder null = unverändert; nullbare Felder leert
// nur `clear` (gesetzt und zugleich in clear: 422). Jeder Abschnitt schreibt nur seine Spalten und bumpt den
// Änderungsmarker.
model EventSetupRequest { // UPDATE EVENT
  name?: string;
  description?: string;
  location?: string;
  published?: boolean;
  challengeResultType?: string; // MatchResultType, nur bei Challenge-Veranstaltungen (sonst 400)
  clear?: ("description" | "location")[];
}
model EventPlanningSettingsRequest { // UPDATE COMPETITION
  mixedTeamTerm?: string;
  clear?: "mixedTeamTerm"[];
}
model EventRegistrationSettingsRequest { // UPDATE REGISTRATION
  registrationAvailableFrom?: utcDateTime;
  registrationAvailableTo?: utcDateTime;
  lateRegistrationAvailableTo?: utcDateTime;
  allowParticipantSelfRegistration?: boolean;
  allowCrossClubRegistration?: boolean;
  allowSelfSubmission?: boolean;
  submissionNeedsVerification?: boolean;
  // Meldungsnummern-Regel: Die nächste Rundenanlage übernimmt die Meldungsnummer als Startnummer. Ändert nur
  // die Veranstaltung; bestehende Läufe behalten ihren Stempel (ADR-0111).
  teamNumbersAsStartNumbers?: boolean;
  clear?: ("registrationAvailableFrom" | "registrationAvailableTo" | "lateRegistrationAvailableTo")[];
}
model EventRaceDaySettingsRequest { // UPDATE EXECUTION
  chainProgressionMode?: string;
  autoCreateFollowingRounds?: boolean;
  executionAutoRefresh?: boolean;
  executionAutoRefreshSeconds?: int32;
}
model EventResultsSettingsRequest { // UPDATE RESULT
  publicResultsVisibility?: string;
  resultsRequireRelease?: boolean; // ADR-0122
}
model EventCashSettingsRequest { // UPDATE INVOICE
  invoicePrefix?: string;
  paymentDueBy?: plainDate;
  latePaymentDueBy?: plainDate;
  clear?: ("invoicePrefix" | "paymentDueBy" | "latePaymentDueBy")[];
}
model EventDisplaysSettingsRequest { // UPDATE BOARD
  showBreaksOnPublicBoards?: boolean;
}

// ============================================================================
// Routes
// ============================================================================

@route("/event")
@tag("Event")
interface EventRoutes {
  // Create event
  @post
  @route("")
  createEvent(
    @body request: CreateEventRequest,
  ): EventDto;

  // Get paginated events
  @get
  @route("")
  listEvents(
    // Pagination parameters
  ): EventDto[];

  // Get public events
  @get
  @route("/public")
  listPublicEvents(
    // Pagination parameters
  ): EventDto[];

  // Get event by ID. invoicePrefix, invoicesProduced und lateInvoicesProduced nur mit READ oder UPDATE INVOICE
  // (ADR-0119).
  @get
  @route("/{eventId}")
  getEvent(
    @path eventId: string, // UUID
  ): EventDto;

  // Update event - veraltet (Übergang bis B3c), verlangt alle Abschnittsrechte.
  @put
  @route("/{eventId}")
  updateEvent(
    @path eventId: string, // UUID
    @body request: UpdateEventRequest,
  ): EventDto;

  @put @route("/{eventId}/setup") updateEventSetup(@path eventId: string, @body request: EventSetupRequest): void;
  @put @route("/{eventId}/settings/planning") updateEventPlanningSettings(@path eventId: string, @body request: EventPlanningSettingsRequest): void;
  @put @route("/{eventId}/settings/registration") updateEventRegistrationSettings(@path eventId: string, @body request: EventRegistrationSettingsRequest): void;
  @put @route("/{eventId}/settings/raceDay") updateEventRaceDaySettings(@path eventId: string, @body request: EventRaceDaySettingsRequest): void;
  @put @route("/{eventId}/settings/results") updateEventResultsSettings(@path eventId: string, @body request: EventResultsSettingsRequest): void;
  @put @route("/{eventId}/settings/cash") updateEventCashSettings(@path eventId: string, @body request: EventCashSettingsRequest): void;
  @put @route("/{eventId}/settings/displays") updateEventDisplaysSettings(@path eventId: string, @body request: EventDisplaysSettingsRequest): void;

  // Delete event
  @delete
  @route("/{eventId}")
  deleteEvent(
    @path eventId: string, // UUID
  ): void;

  // Fixiert die Meldungen: vergibt je Wettkampf die Meldungsnummern (team_number), aus denen die
  // erste Runde ihre Setzliste ordnet. keepNumbers behält vergebene Nummern; Meldungen, die schon
  // in mindestens einem Lauf stehen, behalten ihre Nummer immer (auch ohne keepNumbers), neu
  // vergeben werden nur Meldungen ohne Lauf, ohne eine feste Nummer zu treffen. alignMaterialNumbers
  // (Materialvermietung): Teams mit bestätigter Bootsanfrage bekommen zuerst eine Nummer aus dem
  // Bootsbestand ihres Anbieters, Teams mit eigenem Boot danach die übrigen Nummern ab 1, die keine
  // Bootsnummer sind; überzählige Mietteams Nummern oberhalb des Bestands. Ohne alignMaterialNumbers gilt
  // seit B3b die Regel der Veranstaltung (Abschnitt Meldungen, ADR-0119), und die Fixierung schreibt sie nicht;
  // mit Parameter speichert sie den Wert an der Veranstaltung (EventDto.teamNumbersAsStartNumbers, Übergang bis B3c):
  // Gesetzt übernimmt jede spätere Rundenanlage (erste Runde, Folgerunden, Automatik) die
  // Meldungsnummer als Startnummer im Lauf (competition_match_team.start_number); ohne ihn ist die
  // Startnummer die Setzposition bzw. der Rang. Die Rundenanlage stempelt die Regel an jeden Lauf
  // (competition_match.team_numbers_as_start_numbers); der RaceClocker-Abgleich entscheidet am
  // Stempel und schreibt in so angelegte Läufe keine Listenpositionen. Schon angelegte Läufe ändert
  // die Fixierung deshalb nicht.
  // Bumpt den Änderungsmarker.
  @post
  @route("/{eventId}/finalizeRegistrations")
  finalizeRegistrations(
    @path eventId: string, // UUID
    @query keepNumbers?: boolean,
    @query alignMaterialNumbers?: boolean,
  ): void;
}
