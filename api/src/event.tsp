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
  // Aktivierte Apps (ADR-0125), Regattabüro immer dabei; immer gesendet, optional nur für den Stand vor C1
  // (dann gelten alle als aktiviert).
  apps?: EventAppKey[];
  // Testveranstaltung (ADR-0135): nie öffentlich, keine Rechnungen, keine Mails, samt allen Daten löschbar.
  // Steht beim Anlegen bzw. Duplizieren fest und ändert sich nicht.
  test?: boolean;
}

// Wählbare Apps einer Veranstaltung: die Kennungen des App-Verzeichnisses (ADR-0125). Aktivierung ist
// Darstellung; was ohne Konto nach außen wirkt (Geräte-Links von Posten, Boards, Szenen; Leihmaterial im
// Meldeassistenten), ruht, solange die App aus ist.
enum EventAppKey { raceOffice, referee, timing, boards, speaker, livestream, helpers, material }

// Anlegen: Pflicht sind nur name und challengeEvent (bei Challenge challengeResultType); alle Schalter
// haben Vorgaben (aus bzw. FINISHED_ONLY), damit ein knapper Dialog nicht an Feldern scheitert, die erst die
// Abschnitte einstellen (ADR-0119).
model CreateEventRequest {
  name: string;
  challengeEvent: boolean;
  // Ohne Angabe nur das Regattabüro (Design 8); das Regattabüro ist immer dabei.
  apps?: EventAppKey[];
  // Als Testveranstaltung anlegen (ADR-0135); zusammen mit published 422.
  test?: boolean;
  // weitere Felder optional, siehe documentation.yaml
}

// Duplizieren (ADR-0135, ADR-0141): Die Kopie ist unveröffentlicht. Stammdaten und Einstellungen reisen immer
// mit; alles Weitere wählt parts. Ohne parts: alle Teile außer DOCUMENTS und TEAM (wie vor der Auswahl); eine
// leere Liste kopiert nur Stammdaten und Einstellungen.
// Abhängigkeiten prüft der Server: SCHEDULE braucht DAYS und COMPETITIONS, Meldungen brauchen COMPETITIONS
// (sonst 422 EVENT_COPY_PART_DEPENDENCY). Verweise auf Zeilen, die nicht mitkommen (Wettkampf einer
// Ehrungs-Kachel ohne COMPETITIONS, Streckenbild einer Stream-Grafik ohne DOCUMENTS), sind in der Kopie leer.
// TEAM kopiert die Zuweisungen an der Veranstaltung außer der eigenen des Anfragenden und verlangt zusätzlich
// UPDATE STAFF an der Quelle samt Teilmengenregel der Vergabe (sonst 403). Wer für Aufgaben zuständig oder in
// Schichten eingeteilt ist, reist nie mit.
enum EventCopyPart {
  DAYS,
  COMPETITIONS,
  SCHEDULE,
  TIMING,
  BOARDS,
  STREAM,
  TASKS,
  SHIFTS,
  MATERIAL,
  DOCUMENTS,
  TEAM,
}

// SHIFT (Vorgabe): Alle Termine wandern um den Abstand zwischen bisherigem und neuem ersten Tag (firstDay).
// NONE: Die Kopie trägt keine Termine - Meldezeitraum, Zahlungsziele und Fälligkeiten der Aufgaben bleiben
// leer; firstDay wird nicht beachtet; DAYS, SCHEDULE und SHIFTS dazu ergeben 422 EVENT_COPY_PART_NEEDS_DATES.
// Der Challenge-Zeitraum eines Wettkampfs ist Pflicht und bleibt, wie er war.
enum EventCopyDates {
  SHIFT,
  NONE,
}

// Meldungen reisen nur mit withRegistrations in eine Testveranstaltung (sonst 400); Läufe, Ergebnisse,
// Rechnungen, Geräte-Links und Materialanfragen nie.
model DuplicateEventRequest {
  name: string;
  firstDay?: plainDate;
  test?: boolean;
  withRegistrations?: boolean;
  parts?: EventCopyPart[];
  dates?: EventCopyDates;
}

// GET /instance, ohne Anmeldung: Kennzeichnung der Installation (INSTANCE_LABEL), etwa „Testsystem“.
model InstanceDto {
  label?: string;
}

@route("/instance")
interface InstanceRoutes {
  // Ohne Anmeldung: Das Band steht auch auf der Anmeldeseite und auf öffentlichen Seiten.
  @get
  @operationId("getInstance")
  getInstance(): InstanceDto;
}

// Abschnitte der Veranstaltung (ADR-0119). Teil-Update: fehlend oder null = unverändert; nullbare Felder leert
// nur `clear` (gesetzt und zugleich in clear: 422). Jeder Abschnitt schreibt nur seine Spalten und bumpt den
// Änderungsmarker.
model EventAppUsageDto {
  app: EventAppKey;
  deviceLinks: int32; // gültige Geräte-Links (nicht widerrufen, nicht abgelaufen)
  connectedDevices: int32; // davon jetzt offene Verbindungen
}

model EventSetupRequest { // UPDATE EVENT
  name?: string;
  description?: string;
  location?: string;
  published?: boolean;
  challengeResultType?: string; // MatchResultType, nur bei Challenge-Veranstaltungen (sonst 400)
  // Vollständige Liste; fehlend/null = unverändert. Abschalten trennt die Geräte-Links der App.
  apps?: EventAppKey[];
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

  // Get public events. Jede trägt `organizerId` (ADR-0127): Die Wurzel gruppiert danach, wenn mehrere Ausrichter
  // veröffentlicht haben.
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

  // 409 EVENT_IS_TEST: Eine Testveranstaltung wird nie veröffentlicht (published = true, ADR-0135).
  @put @route("/{eventId}/setup") updateEventSetup(@path eventId: string, @body request: EventSetupRequest): void;
  // Was an den Apps mit Geräte-Links hängt (ADR-0125), UPDATE EVENT: gültige Geräte-Links je App
  // (Zeitnahme, Anzeigen, Livestream) und davon offene Verbindungen; die Rückfrage vor dem Abschalten.
  @get @route("/{eventId}/appUsage") getEventAppUsage(@path eventId: string): EventAppUsageDto[];
  @put @route("/{eventId}/settings/planning") updateEventPlanningSettings(@path eventId: string, @body request: EventPlanningSettingsRequest): void;
  @put @route("/{eventId}/settings/registration") updateEventRegistrationSettings(@path eventId: string, @body request: EventRegistrationSettingsRequest): void;
  @put @route("/{eventId}/settings/raceDay") updateEventRaceDaySettings(@path eventId: string, @body request: EventRaceDaySettingsRequest): void;
  @put @route("/{eventId}/settings/results") updateEventResultsSettings(@path eventId: string, @body request: EventResultsSettingsRequest): void;
  @put @route("/{eventId}/settings/cash") updateEventCashSettings(@path eventId: string, @body request: EventCashSettingsRequest): void;
  @put @route("/{eventId}/settings/displays") updateEventDisplaysSettings(@path eventId: string, @body request: EventDisplaysSettingsRequest): void;

  // Delete event. Eine Testveranstaltung immer und mit allem (Meldungen, Läufe, Ergebnisse); eine echte nur
  // ohne Meldungen, sonst 409 EVENT_HAS_REGISTRATIONS (ADR-0135).
  @delete
  @route("/{eventId}")
  deleteEvent(
    @path eventId: string, // UUID
  ): void;

  // Duplizieren beim selben Ausrichter, Recht CREATE EVENT beim Ausrichter (ADR-0135). Antwort: Kennung der Kopie.
  @post @route("/{eventId}/duplicate") duplicateEvent(@path eventId: string, @body request: DuplicateEventRequest): string;

  // Fixiert die Meldungen: vergibt je Wettkampf die Meldungsnummern (team_number), aus denen die
  // erste Runde ihre Setzliste ordnet. keepNumbers behält vergebene Nummern; Meldungen, die schon
  // in mindestens einem Lauf stehen, behalten ihre Nummer immer (auch ohne keepNumbers), neu
  // vergeben werden nur Meldungen ohne Lauf, ohne eine feste Nummer zu treffen. Die Fixierung folgt der
  // Regel der Veranstaltung (Abschnitt Meldungen, ADR-0119) und schreibt sie nicht. Ist sie gesetzt
  // (Materialvermietung): Teams mit bestätigter Bootsanfrage bekommen zuerst eine Nummer aus dem
  // Bootsbestand ihres Anbieters, Teams mit eigenem Boot danach die übrigen Nummern ab 1, die keine
  // Bootsnummer sind; überzählige Mietteams Nummern oberhalb des Bestands.
  // Gesetzt übernimmt außerdem jede spätere Rundenanlage (erste Runde, Folgerunden, Automatik) die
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
  ): void;
}
