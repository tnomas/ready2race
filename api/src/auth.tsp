import "@typespec/http";
import "@typespec/openapi";

using Http;
using OpenAPI;
namespace Ready2Race;

enum Action {
  CREATE;
  READ;
  UPDATE;
  DELETE;
}

/**
 * Ressourcen der Privilegien. Rechte je App (ADR-0117):
 * - Die Rolle einer App (UPDATE auf COMPETITION, EXECUTION, TIMING, TASK, REGISTRATION, INVOICE, RESULT,
 *   LIVE_DASHBOARD, BOARD, STREAM) bedient die App und richtet sie ein; Lesen der Veranstaltung bleibt READ EVENT,
 *   Helfer bedienen über die APP_*-Ressourcen.
 * - "Nur beim Ausrichter": CREATE/DELETE EVENT und jedes Schreiben auf TEMPLATE und ROLE wirken nie aus einer
 *   Zuweisung an einer Veranstaltung - auch nicht, wenn die Anfrage mit `?event=` im Kontext der Veranstaltung läuft.
 * - Die Katalog-Lesungen (`GET /fee`, `/namedParticipant`, `/competitionCategory`, `/pace-reference`,
 *   `/competitionTemplate…`, `/competitionSetupTemplate…`, `/participantRequirement`, `/eventDocumentType`,
 *   `/startListConfig`, `/matchResultImportConfig`, `/worktype`, `/bankAccount`, `/contact`, `/gapDocumentTemplate…`,
 *   `/documentTemplate…`, `…Type`) nehmen die optionale Query `event`: Ein Konto mit Rolle nur an der Veranstaltung
 *   liest dann mit READ TEMPLATE oder dem Recht seines Bereichs.
 */
enum Resource {
  USER;
  EVENT;
  CLUB;
  REGISTRATION;
  INVOICE;
  SUBSTITUTION;
  APP_EVENT_REQUIREMENT;
  APP_QR_MANAGEMENT;
  APP_COMPETITION_CHECK;
  APP_CATERER;
  APP_TIMING;
  WEB_DAV;
  RESULT;
  LIVE_DASHBOARD;
  BOARD;
  STREAM;
  ADMINISTRATION;
  MATERIAL;
  ROLE;
  STAFF;
  SYSTEM;
  // Rechte je App (ADR-0117): Wer die Rolle einer App hat, bedient sie und richtet sie ein.
  /** Regattabüro · Planung: Wettkämpfe, Tage, Rundenstruktur, Wertungskategorien der Veranstaltung. */
  COMPETITION;
  /** Regattabüro · Renntag: Zeitplan, Aufrufen, Läufe durchführen, Lauf-Ergebnisse, Folgerunden. */
  EXECUTION;
  /** Zeitnahme: Leitstand, Posten, Typen, Ton-Sätze, Profil, Konfiguration, Geräte-Token, offizielle Zeiten. */
  TIMING;
  /** Helfer: Aufgaben und Schichten der Veranstaltung. */
  TASK;
  /** Kataloge und Vorlagen des Ausrichters. Schreiben wirkt nur aus Zuweisungen beim Ausrichter. */
  TEMPLATE;
}

enum Scope {
  OWN;
  GLOBAL;
}

model PrivilegeDto {
  id: uuid;
  action: Action;
  resource: Resource;
  scope: Scope;
}

model LoginRequest {
  email: string;
  password: string;
}

model LoginDto {
  id: uuid;
  clubId?: uuid;
  // Anbieter-Zuordnung des Kontos (Materialvermietung, ADR-0110); OWN auf MATERIAL meint diesen Anbieter.
  materialProviderId?: uuid;
  // Vereinigung über alle Zuweisungen, unabhängig vom Kontext.
  privileges: PrivilegeDto[];
  // Je Privileg und Rollenzuweisung der Kontext (ADR-0115): ohne organizerId und eventId
  // plattformweit, mit organizerId beim Ausrichter und all seinen Veranstaltungen, mit eventId nur
  // an dieser Veranstaltung. Die Oberfläche entscheidet damit je Veranstaltung.
  grants?: GrantDto[]; // immer gesendet; optional nur für bestehende Clients
  // Die Ausrichter, für die das Konto in der Verwaltung arbeiten kann (ADR-0127): Betreiber (eine Zuweisung ohne
  // Kontext mit vollem Recht auf einer Ressource des Ausrichters oder der Veranstaltung) alle, sonst die aus den
  // Zuweisungen. Mehr als einer: die Oberfläche bietet die Auswahl an und sendet sie als `X-Organizer`.
  organizers?: OrganizerOptionDto[]; // immer gesendet; optional nur für bestehende Clients
}

model GrantDto {
  privilegeId: uuid;
  action: string; // Action
  resource: string; // Resource
  scope: string; // Scope des Privilegs an der Rolle: OWN oder GLOBAL ("voll")
  organizerId?: uuid;
  eventId?: uuid;
  /** Ausrichter der Veranstaltung bei einer Zuweisung an einer Veranstaltung (ADR-0123): Nennen die Zuweisungen mehr als einen Ausrichter, sendet die Oberfläche `X-Organizer`. */
  eventOrganizerId?: uuid;
}

@tag("Auth")
interface AuthRoutes {

  @post
  @route("/login")
  @operationId("userLogin")
  op login(
    @body request: LoginRequest;
  ): OK<LoginDto> | BadRequest | Unauthorized | UnprocessableContent | TooManyRequests;

  @get
  @route("/login")
  @operationId("checkUserLogin")
  op checkLogin(): OK<LoginDto> | NoContent;

  @delete
  @route("/login")
  @operationId("userLogout")
  op logout(): NoContent;

  @get
  @route("/privileges")
  @operationId("getPrivileges")
  op getAllPrivileges(): OK<PrivilegeDto[]> | Unauthorized | Forbidden;
}
