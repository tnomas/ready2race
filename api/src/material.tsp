import "@typespec/http";
import "@typespec/openapi";

using Http;
using OpenAPI;
namespace Ready2Race;

enum MaterialCategory {
  BOAT,
  OTHER,
}

enum MaterialItemStatus {
  ACTIVE,
  RETIRED,
}

enum MaterialRequestStatus {
  REQUESTED,
  CONFIRMED,
  WAITLISTED,
  DECLINED,
  WITHDRAWN,
}

enum MaterialCapacityLevel {
  GREEN,
  YELLOW,
}

// Wirksames Materialstück eines Lauf-Teams (Sicht effective_material_for_match_team, Task 6.1) -
// eine Ausnahme je Lauf schlägt die Grundzuteilung. Nur bestätigte BOAT-Anfragen erreichen die
// Team-DTOs der Anzeigen (LiveDashboardTeamDto, UpcomingMatchTeamInfo, RunningMatchTeamInfo,
// MatchResultTeamInfo, AthleteBoardTeam, AthleteBoardResultTeam, MyEventMatchDto,
// CompetitionMatchTeamDto der Durchführung).
model MaterialForTeamDto {
  number?: int32;
  label: string;
  category: MaterialCategory;
  deviatesFromStartNumber: boolean;
}

model MaterialProviderDto {
  id: uuid;
  name: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  note?: string;
  // Von einem Ausrichter angelegt, vom Kontakt noch nicht übernommen: Nur dieser Ausrichter und die
  // Betreiber sehen ihn (ADR-0142).
  unconfirmed: boolean;
}

// Neuer Anbieter durch den Ausrichter (ADR-0142). An callbackUrl hängt der Server den Token.
model MaterialProviderByOrganizerRequest {
  name: string;
  contactName?: string;
  contactEmail: string;
  contactPhone?: string;
  message?: string;
  callbackUrl: string;
  language: EmailLanguage;
}

// contactEmail berichtigt die Kontaktadresse; fehlt sie, gilt die hinterlegte.
model MaterialProviderClaimSendRequest {
  callbackUrl: string;
  language: EmailLanguage;
  contactEmail?: string;
}

model MaterialProviderClaimDto {
  providerName: string;
  organizerName?: string;
  expiresAt: utcDateTime;
}

model MaterialProviderMergeRequest {
  into: uuid;
}

// Was beim Zusammenführen wandert; sharedEvents und clashingItems verhindern es (409).
model MaterialProviderMergePreviewDto {
  sourceName: string;
  targetName: string;
  items: int32;
  accounts: int32;
  events: int32;
  offers: int32;
  requests: int32;
  materialTypes: int32;
  openClaim: boolean;
  confirmsTarget: boolean;
  sharedEvents: string[];
  clashingItems: string[];
}

model MaterialProviderRequest {
  name: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  note?: string;
}

// Eine Materialart des einen Plattform-Katalogs (ADR-0142, Stufe 4). Der Name ist ohne Groß- und
// Kleinschreibung eindeutig.
model MaterialTypeDto {
  id: uuid;
  name: string;
  category: MaterialCategory;
  description?: string;
  // Wer die Art angelegt hat.
  owner: MaterialTypeOwner;
  // Name des Anbieters bzw. Ausrichters; fehlt bei der Plattform.
  ownerName?: string;
  // Ob das anfragende Konto die Art ändern darf: der Betreiber immer; sonst, wer sie angelegt hat,
  // solange niemand sonst sie nutzt.
  editable: boolean;
}

enum MaterialTypeOwner {
  // Vom Betreiber angelegt (UPDATE MATERIAL plattformweit).
  PLATFORM,
  // Von einem Anbieter angelegt (UPDATE MATERIAL am eigenen Anbieter).
  PROVIDER,
  // Von einem Ausrichter angelegt (UPDATE EVENT an einer Veranstaltung oder UPDATE TEMPLATE).
  ORGANIZER,
}

model MaterialTypeRequest {
  name: string;
  category: MaterialCategory;
  description?: string;
}

model MaterialItemDto {
  id: uuid;
  materialProvider: uuid;
  materialProviderName: string;
  materialType: uuid;
  materialTypeName: string;
  category: MaterialCategory;
  number?: int32;
  label: string;
  note?: string;
  status: MaterialItemStatus;
  openDamages: int32;
}

model MaterialItemRequest {
  materialType: uuid;
  number?: int32;
  label: string;
  note?: string;
  status: MaterialItemStatus;
}

// Bedarf einer Materialart am Wettkampf (oder an der Vorlage) - Gegenstück zu FeeForCompetitionDto/RequestDto.
model MaterialDemandDto {
  materialType: uuid;
  name: string;
  category: MaterialCategory;
  count: int32;
}

model MaterialDemandRequestDto {
  materialType: uuid;
  count: int32;
}

// Ein zur Veranstaltung eingeladener Anbieter, aus Sicht des Veranstalters.
model EventMaterialProviderDto {
  materialProvider: uuid;
  name: string;
  requestsClosed: boolean;
  openRequests: int32;
  openDamages: int32;
  // Bedarfe des Ausrichters, die auf die Zusage dieses Anbieters warten (ADR-0142).
  openDemands: int32;
  // Zustand der Einladung (ADR-0142).
  status: MaterialInvitationStatus;
  invitedAt: utcDateTime;
  // Text des Ausrichters zur Einladung.
  message?: string;
  respondedAt?: utcDateTime;
  // Notiz des Anbieters zu seiner Antwort.
  responseNote?: string;
  // Der Ausrichter hat den Anbieter angelegt und vertritt ihn, bis der Kontakt ihn übernommen hat.
  managedByOrganizer: boolean;
  // Nur mit UPDATE EVENT und solange der Ausrichter vertritt.
  claimEmail?: string;
  // Fehlt ohne offenen Übernahme-Link.
  claimExpiresAt?: utcDateTime;
}

// Zustand der Einladung eines Anbieters an eine Veranstaltung (ADR-0142). INVITED: eingeladen, noch keine
// Antwort. Erst ACCEPTED trägt Angebote, Zusagen, Entscheidungen und Zuteilungen
// (sonst 409 MATERIAL_INVITATION_NOT_ACCEPTED), und nur dann sehen Vereine die Angebote. OWN des Anbieters
// wirkt an der Veranstaltung bei INVITED und ACCEPTED, nach DECLINED nicht mehr.
enum MaterialInvitationStatus {
  INVITED,
  ACCEPTED,
  DECLINED,
}

// Rumpf des Einladens; darf fehlen.
model MaterialInvitationRequest {
  message?: string;
}

// Antwort des Anbieters auf die Einladung.
model MaterialInvitationResponseRequest {
  accept: boolean;
  note?: string;
}

// Eine Veranstaltung, zu der der eigene Anbieter eingeladen ist - Veranstaltungswahl des Anbieters,
// mit Datum (erster und letzter Tag, leer ohne Tage) und offener Arbeit. Die Liste kommt sortiert:
// kommende und laufende zuerst (aufsteigend), danach vergangene (jüngste zuerst), ohne Tage zuletzt.
model MaterialProviderEventDto {
  event: uuid;
  eventName: string;
  requestsClosed: boolean;
  dateFrom?: plainDate;
  dateTo?: plainDate;
  // Anfragen von Vereinen ohne Entscheidung (REQUESTED).
  openRequests: int32;
  // Bedarfe des Ausrichters, die auf die Zusage warten (ADR-0142).
  openDemands: int32;
  // Zustand der Einladung; eine abgelehnte Einladung steht nicht in der Liste.
  invitationStatus: MaterialInvitationStatus;
  invitedAt: utcDateTime;
  message?: string;
  // Name des Ausrichters der Veranstaltung: wer einlädt.
  organizerName?: string;
}

model SetRequestsClosedRequest {
  requestsClosed: boolean;
}

// Ein Angebot eines Anbieters an einer Veranstaltung. Ein Bedarf des Ausrichters ist dasselbe im Zustand
// PROPOSED (origin ORGANIZER): Mit der Zusage wird dieselbe Zeile ACTIVE, und alles, was an Angeboten
// hängt (Anfragen, Auslastung, Wechselzeit), gilt ohne Übersetzung. Vereine sehen und fragen nur ACTIVE an.
model MaterialOfferDto {
  id: uuid;
  event: uuid;
  materialProvider: uuid;
  materialType: uuid;
  materialTypeName: string;
  category: MaterialCategory;
  priceText?: string;
  // Betrag je Stück und Tag als Zahl (höchstens zwei Nachkommastellen), nur für den Abrechnungs-Export.
  pricePerDay?: decimal;
  plannedCount: int32;
  changeoverMinutes: int32;
  status: MaterialOfferStatus;
  origin: MaterialOfferOrigin;
  // Was der Ausrichter gewünscht hat; bleibt nach der Zusage stehen ("6 von 8 gewünschten").
  requestedCount?: int32;
  organizerNote?: string;
  providerNote?: string;
  decidedAt?: plainDateTime;
}

enum MaterialOfferStatus {
  // Bedarf des Ausrichters, wartet auf die Zusage des Anbieters.
  PROPOSED,
  // Vereine können anfragen.
  ACTIVE,
  // Vom Anbieter abgelehnt; bleibt mit dessen Notiz sichtbar und lässt sich neu stellen.
  DECLINED,
}

enum MaterialOfferOrigin {
  PROVIDER,
  ORGANIZER,
}

// Wer an der Veranstaltung gehandelt hat (ADR-0142): Anfragen entscheiden, Stücke zuteilen, Ausnahmen je
// Lauf setzen und die Vergabe schließen dürfen der Anbieter (UPDATE MATERIAL am eigenen Anbieter) und der
// Ausrichter der Veranstaltung (UPDATE EVENT im Kontext). Das Konto des Anbieters handelt immer als
// PROVIDER; wer die Veranstaltung einrichtet, als ORGANIZER. Die Oberfläche nennt die Seite, keinen Namen.
enum MaterialParty {
  PROVIDER,
  ORGANIZER,
}

// Bedarf des Ausrichters an einen Anbieter: Materialart, gewünschte Anzahl (mindestens 1), ein Satz dazu.
model MaterialOfferDemandRequest {
  materialType: uuid;
  count: int32;
  note?: string;
}

// Antwort des Anbieters auf einen Bedarf. Fehlende Zahlen heißen "wie gewünscht"; note geht an den Ausrichter.
model MaterialOfferDecisionRequest {
  accept: boolean;
  plannedCount?: int32;
  priceText?: string;
  // Betrag je Stück und Tag als Zahl (höchstens zwei Nachkommastellen), nur für den Abrechnungs-Export.
  pricePerDay?: decimal;
  changeoverMinutes?: int32;
  note?: string;
}

model MaterialOfferRequest {
  materialType: uuid;
  priceText?: string;
  // Betrag je Stück und Tag als Zahl (höchstens zwei Nachkommastellen), nur für den Abrechnungs-Export.
  pricePerDay?: decimal;
  plannedCount: int32;
  changeoverMinutes: int32;
}

// Eine Materialanfrage je Meldung und Angebot, mit aufgelöstem Namen und Anbieter.
model MaterialRequestDto {
  id: uuid;
  competitionRegistration: uuid;
  materialOffer: uuid;
  materialType: uuid;
  materialTypeName: string;
  category: MaterialCategory;
  providerId: uuid;
  providerName: string;
  count: int32;
  status: MaterialRequestStatus;
  decisionNote?: string;
  requestedAt: utcDateTime;
  decidedAt?: utcDateTime;
}

// Vollständige Liste der gewünschten Angebote einer Meldung - kein Delta.
model MaterialRequestsUpsertRequest {
  offerIds: uuid[];
}

// Ein Angebot zu einer Materialart im Anmelde-Template, mit der Ampel für die Auslastung.
model EventRegistrationMaterialOfferDto {
  offerId: uuid;
  providerId: uuid;
  providerName: string;
  priceText?: string;
  capacity: MaterialCapacityLevel;
  requestsClosed: boolean;
}

// Bedarf einer Materialart am Wettkampf im Anmelde-Template, mit den Angeboten dazu.
model EventRegistrationMaterialDemandDto {
  materialType: uuid;
  name: string;
  category: MaterialCategory;
  count: int32;
  offers: EventRegistrationMaterialOfferDto[];
}

// Ausfallfenster eines Schadens (status REPORTED, out_of_service_from gesetzt).
model MaterialOutageDto {
  damageId: uuid;
  from: utcDateTime;
  until?: utcDateTime;
}

// Ein Materialstück in der Anbieter-Übersicht, mit seinen offenen Ausfallfenstern.
model MaterialOverviewItemDto {
  id: uuid;
  materialType: uuid;
  materialTypeName: string;
  category: MaterialCategory;
  number?: int32;
  label: string;
  status: MaterialItemStatus;
  outages: MaterialOutageDto[];
}

model MaterialAssignmentDto {
  id: uuid;
  materialItem: uuid;
  competitionMatch?: uuid;
}

// Eine Anfrage in der Anbieter-Übersicht - Team, Verein, Wettkampf und die Zuteilungen, keine Teilnehmerdaten.
model MaterialOverviewRequestDto {
  id: uuid;
  materialOffer: uuid;
  materialType: uuid;
  materialTypeName: string;
  category: MaterialCategory;
  count: int32;
  status: MaterialRequestStatus;
  decisionNote?: string;
  requestedAt: utcDateTime;
  decidedAt?: utcDateTime;
  // Wer entschieden hat. Entscheidet der Ausrichter, bekommt der Anbieter eine Mail
  // (MATERIAL_REQUEST_DECIDED_BY_ORGANIZER) mit Team, Art, Entscheidung und Notiz.
  decidedBy?: MaterialParty;
  // Wer die Stücke zuletzt zugeteilt hat.
  assignedBy?: MaterialParty;
  competitionRegistration: uuid;
  competition: uuid;
  competitionIdentifier: string;
  competitionName: string;
  teamName?: string;
  // Meldungsnummer aus der Fixierung - je Wettkampf eindeutig und fest. Die Grundzuteilung paart
  // Boot n mit Meldungsnummer n ("Nach Startnummer zuteilen", Abgleich bei der Fixierung).
  teamNumber?: int32;
  // Startnummer im ersten Lauf des Teams (frühester Lauf nach Startzeit; je Lauf ab 1, in
  // Folgerunden der Rang), ohne Lauf die Meldungsnummer. Nur zur Anzeige, nicht eindeutig je
  // Wettkampf - nie zum Paaren. Die Startnummer je Lauf steht in MaterialOverviewMatchDto.teams.
  startNumber?: int32;
  clubId: uuid;
  clubName: string;
  // Kontakt = E-Mail des Nutzers, der die Anmeldung angelegt hat.
  clubContactEmail?: string;
  assignments: MaterialAssignmentDto[];
}

// Ein Lauf, in dem eine Anfrage dieses Anbieters steht. id ist competition_match.competition_setup_match.
model MaterialOverviewMatchDto {
  id: uuid;
  competition: uuid;
  name?: string;
  roundName?: string;
  startTime?: utcDateTime;
  endTime?: utcDateTime;
  // Meldungen dieses Laufs mit einer Anfrage bei diesem Anbieter (gleich welcher Status);
  // Meldungen fremder Teams fehlen.
  registrationIds: uuid[];
  // Je Meldung dieses Laufs mit Anfrage bei diesem Anbieter die Startnummer im Lauf
  // (competition_match_team.start_number) - dieselbe Zahl, gegen die
  // effective_material_for_match_team die Abweichung des Boots rechnet. Fremde Teams fehlen.
  teams: MaterialOverviewMatchTeamDto[];
}

model MaterialOverviewMatchTeamDto {
  competitionRegistration: uuid;
  startNumber: int32;
}

// Alles für ein Dashboard-Laden - Angebote, Flotte, Anfragen mit Zuteilungen und die Läufe dazu.
model MaterialOverviewDto {
  requestsClosed: boolean;
  // Wer die Vergabe zuletzt geschlossen oder geöffnet hat.
  requestsClosedBy?: MaterialParty;
  offers: MaterialOfferDto[];
  items: MaterialOverviewItemDto[];
  requests: MaterialOverviewRequestDto[];
  matches: MaterialOverviewMatchDto[];
}

// Entscheidung des Anbieters über eine Anfrage - status ist CONFIRMED, WAITLISTED oder DECLINED.
model MaterialDecisionRequest {
  status: MaterialRequestStatus;
  decisionNote?: string;
}

model MaterialAssignmentEntry {
  materialItem: uuid;
  competitionMatch?: uuid;
}

// Vollständige Zuteilung einer Anfrage - kein Delta.
model MaterialAssignmentsRequest {
  assignments: MaterialAssignmentEntry[];
}

enum MaterialDamageSeverity {
  MINOR,
  MAJOR,
  TOTAL,
  OUTAGE_ONLY,
}

enum MaterialDamageStatus {
  REPORTED,
  REPAIRED,
}

// Metadaten eines Schadensfotos - die Bytes gibt es nur einzeln über den Download.
model MaterialDamagePhotoDto {
  id: uuid;
  name: string;
  contentType: string;
  createdAt: utcDateTime;
}

// Eine Zeile der Schadensakte - Stück und Materialart aufgelöst, Verursacher als Momentaufnahme der Meldung.
model MaterialDamageDto {
  id: uuid;
  materialItem: uuid;
  itemLabel: string;
  itemNumber?: int32;
  materialTypeName: string;
  reportedAt: utcDateTime;
  reportedByName?: string;
  description: string;
  severity: MaterialDamageSeverity;
  status: MaterialDamageStatus;
  causedByRegistration?: uuid;
  causedByTeam?: string;
  causedByClub?: string;
  causedByCompetition?: string;
  outOfServiceFrom?: utcDateTime;
  outOfServiceUntil?: utcDateTime;
  repairedAt?: utcDateTime;
  photos: MaterialDamagePhotoDto[];
}

model MaterialDamageRequest {
  materialItem: uuid;
  reportedAt: utcDateTime;
  description: string;
  severity: MaterialDamageSeverity;
  status: MaterialDamageStatus;
  causedByRegistration?: uuid;
  outOfServiceFrom?: utcDateTime;
  outOfServiceUntil?: utcDateTime;
  repairedAt?: utcDateTime;
}

@route("/materialProvider")
@tag("Material")
interface MaterialRoutes {
  // Get paginated material providers
  @get
  @operationId("")
  getMaterialProviders(
    // Pagination parameters
  ): MaterialProviderDto[];

  // Add material provider
  @post
  @operationId("")
  addMaterialProvider(
    @body request: MaterialProviderRequest,
  ): uuid;

  // Get material provider by ID
  @get
  @route("/{providerId}")
  @operationId("")
  getMaterialProvider(
    @path providerId: string, // UUID
  ): MaterialProviderDto;

  // Update material provider
  @put
  @route("/{providerId}")
  @operationId("")
  updateMaterialProvider(
    @path providerId: string, // UUID
    @body request: MaterialProviderRequest,
  ): void;

  // Delete material provider. Abgewiesen (409), solange der Anbieter Stücke oder Einladungen hat,
  // und (409, MATERIAL_PROVIDER_HAS_USERS) solange ihm Konten zugeordnet sind - die Zuordnung samt
  // Materialanbieter-Rolle löst nur die Nutzerverwaltung, wo die Vergaberegeln greifen.
  @delete
  @route("/{providerId}")
  @operationId("")
  deleteMaterialProvider(
    @path providerId: string, // UUID
  ): void;

  // Get paginated material items of a provider
  @get
  @route("/{providerId}/item")
  @operationId("")
  getMaterialItems(
    @path providerId: string, // UUID
    // Pagination parameters
  ): MaterialItemDto[];

  // Betreiber: Vorschau und Zusammenführen zweier Anbieter. Der Anbieter im Pfad geht in into auf; 409
  // MATERIAL_MERGE_SHARED_EVENT bzw. MATERIAL_MERGE_ITEM_CLASH, wenn der Stand nicht eindeutig ist.
  @get
  @route("/{providerId}/merge")
  @operationId("")
  getMaterialProviderMergePreview(
    @path providerId: string, // UUID
    @query into: string, // UUID
  ): MaterialProviderMergePreviewDto;

  @post
  @route("/{providerId}/merge")
  @operationId("")
  mergeMaterialProvider(
    @path providerId: string, // UUID
    @body request: MaterialProviderMergeRequest,
  ): void;

  // Stücke schreibt der Anbieter - und der Ausrichter (UPDATE EVENT, über event), solange er ihn vertritt.
  // Add material item to a provider
  @post
  @route("/{providerId}/item")
  @operationId("")
  addMaterialItem(
    @query event?: string, // UUID
    @path providerId: string, // UUID
    @body request: MaterialItemRequest,
  ): uuid;

  // Update material item. Die Materialart bleibt fest, solange das Stück zugeteilt ist (409,
  // MATERIAL_ITEM_TYPE_LOCKED).
  @put
  @route("/{providerId}/item/{itemId}")
  @operationId("")
  updateMaterialItem(
    @query event?: string, // UUID
    @path providerId: string, // UUID
    @path itemId: string, // UUID
    @body request: MaterialItemRequest,
  ): void;

  // Delete material item. Nicht mit Zuteilungen (409, MATERIAL_ITEM_IN_USE) oder mit Schadensakte
  // (409, MATERIAL_ITEM_HAS_DAMAGES) - die Akte ist historisch; ausmustern über RETIRED.
  @delete
  @route("/{providerId}/item/{itemId}")
  @operationId("")
  deleteMaterialItem(
    @query event?: string, // UUID
    @path providerId: string, // UUID
    @path itemId: string, // UUID
  ): void;

  // Get paginated damage records of a provider, across events, optionally filtered by event or item
  @get
  @route("/{providerId}/damage")
  @operationId("")
  getMaterialDamages(
    @path providerId: string, // UUID
    // Schäden zu dieser Veranstaltung: Verursacher-Meldung gehört zu ihr, Schaden noch offen
    // (REPORTED), gemeldet an einem Veranstaltungstag oder Ausfallfenster berührt die Tage.
    @query eventId?: string, // UUID
    @query itemId?: string, // UUID
    // Pagination parameters
  ): MaterialDamageDto[];

  // Add a damage record
  @post
  @route("/{providerId}/damage")
  @operationId("")
  addMaterialDamage(
    @path providerId: string, // UUID
    @body request: MaterialDamageRequest,
  ): uuid;

  // Get a single damage record with its photos
  @get
  @route("/{providerId}/damage/{damageId}")
  @operationId("")
  getMaterialDamage(
    @path providerId: string, // UUID
    @path damageId: string, // UUID
  ): MaterialDamageDto;

  // Update a damage record
  @put
  @route("/{providerId}/damage/{damageId}")
  @operationId("")
  updateMaterialDamage(
    @path providerId: string, // UUID
    @path damageId: string, // UUID
    @body request: MaterialDamageRequest,
  ): void;

  // Upload one or more photos for a damage record (multipart, field "files", höchstens 20 je
  // Anfrage). Gelesen wird erst nach Anmeldung und OWN-Prüfung. Die Grenzen greifen schon beim
  // Lesen: höchstens 10 MB je Datei und 50 MB je Anfrage (400, MATERIAL_PHOTO_TOO_LARGE, nichts
  // gespeichert); jede Datei an den ersten Bytes als JPEG, PNG, WebP, GIF oder HEIC erkannt (415,
  // MATERIAL_PHOTO_INVALID_TYPE); der Dateiname bekommt die passende Endung. Ein Körper über der
  // Grenze von Server oder Proxy endet als 413. Auslieferung nur über getMaterialDamagePhoto, als Anhang.
  @post
  @route("/{providerId}/damage/{damageId}/photo")
  @operationId("")
  addMaterialDamagePhotos(
    @path providerId: string, // UUID
    @path damageId: string, // UUID
  ): void;

  // Download the bytes of a damage photo
  @get
  @route("/{providerId}/photo/{photoId}")
  @operationId("")
  getMaterialDamagePhoto(
    @path providerId: string, // UUID
    @path photoId: string, // UUID
  ): bytes;

  // Delete a damage photo
  @delete
  @route("/{providerId}/photo/{photoId}")
  @operationId("")
  deleteMaterialDamagePhoto(
    @path providerId: string, // UUID
    @path photoId: string, // UUID
  ): void;
}

// Hinter dem Übernahme-Link: ansehen und bestätigen kann nur ein angemeldetes Konto (ADR-0142). Unbekannt,
// abgelaufen, zurückgezogen und benutzt antworten gleich (404).
@route("/materialProviderClaim/{claimToken}")
@tag("Material")
interface MaterialProviderClaimRoutes {
  @get
  @operationId("")
  getMaterialProviderClaim(@path claimToken: string): MaterialProviderClaimDto;

  // 409 MATERIAL_ACCOUNT_HAS_PROVIDER, 409 MATERIAL_PROVIDER_NAME_TAKEN.
  @post
  @route("/confirm")
  @operationId("")
  confirmMaterialProviderClaim(@path claimToken: string): void;
}

@route("/materialType")
@tag("Material")
interface MaterialTypeRoutes {
  // Get paginated material types. READ MATERIAL (OWN or GLOBAL), UPDATE COMPETITION (the demand in
  // the competition dialog), UPDATE EVENT (reporting demand to a provider, ADR-0142) or UPDATE TEMPLATE; from within an event with `?event=<id>` like the other catalogs.
  @get
  @operationId("")
  getMaterialTypes(
    @query event?: string, // UUID
    // Pagination parameters
  ): MaterialTypeDto[];

  // Legt eine Materialart an. Ein Katalog für alle: Betreiber (UPDATE MATERIAL GLOBAL, Besitzer Plattform),
  // Anbieter (UPDATE MATERIAL OWN, Besitzer der Anbieter), Ausrichter (UPDATE EVENT an einer Veranstaltung
  // über `?event=<id>` oder UPDATE TEMPLATE beim Ausrichter, Besitzer der Ausrichter). Wer Anbieter und
  // Ausrichter zugleich ist, legt als Anbieter an. Gleicher Name ohne Groß/Klein: 409 MATERIAL_TYPE_NAME_TAKEN.
  @post
  @operationId("")
  addMaterialType(
    @query event?: string, // UUID
    @body request: MaterialTypeRequest,
  ): uuid;

  // Ändern: der Betreiber immer; sonst nur, wer die Art angelegt hat (403 MATERIAL_TYPE_FOREIGN), solange
  // niemand sonst sie nutzt (409 MATERIAL_TYPE_USED_BY_OTHERS): kein Stück oder Angebot eines anderen
  // Anbieters, kein Bedarf an einem Wettkampf bzw. kein Bedarf eines anderen Ausrichters.
  @put
  @route("/{typeId}")
  @operationId("")
  updateMaterialType(
    @path typeId: string, // UUID
    @body request: MaterialTypeRequest,
  ): void;

  // Löschen: der Betreiber oder wer die Art angelegt hat; nie, solange Stücke, Bedarf oder Angebote daran
  // hängen (409 MATERIAL_TYPE_IN_USE).
  @delete
  @route("/{typeId}")
  @operationId("")
  deleteMaterialType(
    @path typeId: string, // UUID
  ): void;
}

@route("/materialProvider/{providerId}/event")
@tag("Material")
interface MaterialProviderEventRoutes {
  // Veranstaltungen, zu denen der eigene Anbieter eingeladen ist
  @get
  @operationId("")
  getMaterialProviderEvents(
    @path providerId: string, // UUID
  ): MaterialProviderEventDto[];
}

// Einladung, Freigabe und Angebote je Veranstaltung - eingehängt unter /event/{eventId}.
model MaterialProviderCandidateDto {
  id: uuid;
  name: string;
  invited: boolean;
}

@route("/event/{eventId}/materialProvider")
@tag("Material")
interface EventMaterialRoutes {
  // Zur Veranstaltung eingeladene Anbieter mit ihrem Stand. READ EVENT voll im Kontext sieht alle, ein
  // Anbieter-Konto (READ MATERIAL OWN) nur die Zeile des eigenen Anbieters (ADR-0142).
  @get
  @operationId("")
  getEventMaterialProviders(
    @path eventId: string, // UUID
  ): EventMaterialProviderDto[];

  // Der Ausrichter legt einen Anbieter an, den es noch nicht gibt (UPDATE EVENT). Die Einladung gilt sofort;
  // bis zur Übernahme vertritt er ihn und nur er und die Betreiber sehen ihn. Der Kontakt bekommt einen Link
  // (14 Tage, einmalig); aus einer Testveranstaltung geht keine Mail hinaus. 409 MATERIAL_PROVIDER_NAME_TAKEN
  // für einen Namen, den der Ausrichter schon sieht.
  @post
  @operationId("")
  addMaterialProviderByOrganizer(
    @path eventId: string, // UUID
    @body request: MaterialProviderByOrganizerRequest,
  ): uuid;

  // Übernahme-Link erneut senden; der vorige gilt dann nicht mehr. Je Anbieter drei in zehn Minuten.
  // 409 MATERIAL_PROVIDER_CLAIMED (übernommen oder nicht vom eigenen Ausrichter), 409 EVENT_IS_TEST.
  @post
  @route("/{providerId}/claim")
  @operationId("")
  sendMaterialProviderClaim(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    @body request: MaterialProviderClaimSendRequest,
  ): void;

  // Übernahme-Link zurückziehen; der Ausrichter vertritt den Anbieter weiter.
  @delete
  @route("/{providerId}/claim")
  @operationId("")
  withdrawMaterialProviderClaim(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
  ): void;

  // Auswahl für „Anbieter einladen“ (ADR-0119): alle Anbieter mit Kennung, Name und ob schon eingeladen.
  // Braucht UPDATE EVENT, nicht das Plattform-Recht READ MATERIAL.
  @get
  @route("/candidates")
  @operationId("")
  getEventMaterialProviderCandidates(
    @path eventId: string, // UUID
  ): MaterialProviderCandidateDto[];

  // Anbieter zur Veranstaltung einladen (idempotent). Braucht UPDATE EVENT GLOBAL (seit B3a ohne READ
  // MATERIAL, das an einer Veranstaltung nie wirkt; ADR-0117).
  @put
  @route("/{providerId}")
  @operationId("")
  inviteMaterialProvider(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    // Darf fehlen. Die Einladung wartet danach auf die Antwort des Anbieters (INVITED), er bekommt eine
    // Mail. Erneutes Einladen ändert nichts, außer nach einer Ablehnung: Dann fragt es neu.
    @body request?: MaterialInvitationRequest,
  ): void;

  // Der Anbieter nimmt die Einladung an oder lehnt sie ab (UPDATE MATERIAL, mit OWN nur beim eigenen
  // Anbieter). Nur eine wartende Einladung (409 MATERIAL_INVITATION_ANSWERED). Mit der Ablehnung sind auch
  // die wartenden Bedarfe an diesen Anbieter abgelehnt. Mail an die Konten, die die Veranstaltung
  // einrichten, und an das Konto, das eingeladen hat.
  @put
  @route("/{providerId}/invitation")
  @operationId("")
  answerMaterialInvitation(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    @body request: MaterialInvitationResponseRequest,
  ): void;

  // Einladung zurückziehen. Braucht nur UPDATE EVENT GLOBAL (Veranstalter-Sache).
  @delete
  @route("/{providerId}")
  @operationId("")
  uninviteMaterialProvider(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
  ): void;

  // Materialanfragen des Anbieters öffnen/schließen. UPDATE MATERIAL (OWN am eigenen Anbieter) oder UPDATE
  // EVENT an der Veranstaltung: Auch der Ausrichter schließt die Vergabe (ADR-0142). Setzt ACCEPTED voraus.
  @put
  @route("/{providerId}/requestsClosed")
  @operationId("")
  setMaterialRequestsClosed(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    @body request: SetRequestsClosedRequest,
  ): void;

  // Angebote des Anbieters an dieser Veranstaltung
  @get
  @route("/{providerId}/offer")
  @operationId("")
  getMaterialOffers(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
  ): MaterialOfferDto[];

  // Angebot anlegen. Angebote (anlegen, ändern, löschen, Bedarf beantworten) schreibt der Anbieter - und der
  // Ausrichter (UPDATE EVENT), solange er einen von ihm angelegten Anbieter vertritt.
  @post
  @route("/{providerId}/offer")
  @operationId("")
  addMaterialOffer(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    @body request: MaterialOfferRequest,
  ): uuid;

  // Angebot aktualisieren (nur ACTIVE; ein wartender oder abgelehnter Bedarf: 409
  // MATERIAL_OFFER_NOT_ACTIVE, dafür gibt es die Entscheidung). Die Materialart bleibt fest, sobald das Angebot Anfragen hat (409,
  // MATERIAL_OFFER_TYPE_LOCKED); Preis, geplante Anzahl und Wechselzeit bleiben änderbar.
  @put
  @route("/{providerId}/offer/{offerId}")
  @operationId("")
  updateMaterialOffer(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    @path offerId: string, // UUID
    @body request: MaterialOfferRequest,
  ): void;

  // Angebot löschen
  @delete
  @route("/{providerId}/offer/{offerId}")
  @operationId("")
  deleteMaterialOffer(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    @path offerId: string, // UUID
  ): void;

  // Der Anbieter beantwortet einen Bedarf des Ausrichters (ADR-0142): Zusage macht das Angebot ACTIVE
  // und bumpt den Änderungsmarker (erst jetzt sehen Vereine es), Ablehnung lässt es als DECLINED stehen.
  // Nur ein wartender Bedarf wird entschieden (409 MATERIAL_OFFER_NOT_PROPOSED). UPDATE MATERIAL, mit OWN
  // nur beim eigenen Anbieter. Mail an die Konten, die die Veranstaltung einrichten, und an das Konto, das
  // den Bedarf gemeldet hat; in einer Testveranstaltung bleibt sie liegen.
  @put
  @route("/{providerId}/offer/{offerId}/decision")
  @operationId("")
  decideMaterialOffer(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    @path offerId: string, // UUID
    @body request: MaterialOfferDecisionRequest,
  ): void;

  // Der Ausrichter meldet einem eingeladenen Anbieter Bedarf (UPDATE EVENT im Kontext): ein Angebot im
  // Zustand PROPOSED. Ändert keine Anzeige, also kein Änderungsmarker. Mail an Kontaktadresse und Konten
  // des Anbieters.
  @post
  @route("/{providerId}/demand")
  @operationId("")
  addMaterialDemand(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    @body request: MaterialOfferDemandRequest,
  ): uuid;

  // Bedarf ändern, solange er wartet, oder einen abgelehnten neu stellen (danach wieder PROPOSED, erneute
  // Mail). Ein zugesagtes oder eigenes Angebot des Anbieters: 409 MATERIAL_DEMAND_NOT_CHANGEABLE.
  @put
  @route("/{providerId}/demand/{offerId}")
  @operationId("")
  updateMaterialDemand(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    @path offerId: string, // UUID
    @body request: MaterialOfferDemandRequest,
  ): void;

  // Bedarf zurückziehen. Wartend oder abgelehnt: ohne Weiteres. Zugesagt (ACTIVE aus einem Bedarf des
  // Ausrichters): nur, solange kein Verein darauf angefragt hat (409 MATERIAL_DEMAND_HAS_REQUESTS;
  // zurückgezogene Anfragen zählen nicht); dann Mail an den Anbieter und Änderungsmarker.
  @delete
  @route("/{providerId}/demand/{offerId}")
  @operationId("")
  deleteMaterialDemand(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    @path offerId: string, // UUID
  ): void;

  // Angebote, Flotte, Anfragen mit Zuteilungen und die Läufe dazu in einem Aufruf - das Anbieter-Dashboard
  // und die lesende Sicht des Ausrichters (ADR-0142): READ EVENT voll im Kontext der Veranstaltung oder
  // READ MATERIAL (mit OWN nur der eigene Anbieter). Der Ausrichter bekommt die Flotte erst, wenn der Anbieter die
  // Einladung angenommen hat.
  @get
  @route("/{providerId}/overview")
  @operationId("")
  getMaterialOverview(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
  ): MaterialOverviewDto;

  // Entscheidet über eine Anfrage (bestätigen, Warteliste, ablehnen). Bumpt den Änderungsmarker der
  // Veranstaltung: Mein Event zeigt den Status, eine zurückgenommene Bestätigung nimmt das Boot
  // von allen Anzeigen. Warteliste und Ablehnung entfernen die Zuteilungen der Anfrage - eine
  // spätere Bestätigung beginnt ohne Stück. UPDATE MATERIAL (OWN am eigenen Anbieter) oder UPDATE EVENT an
  // der Veranstaltung (ADR-0142): Entscheidet der Ausrichter, steht decidedBy = ORGANIZER an der Anfrage,
  // und der Anbieter bekommt eine Mail. Flotte und Schadensakte pflegt weiter nur der Anbieter.
  @put
  @route("/{providerId}/request/{requestId}/decision")
  @operationId("")
  decideMaterialRequest(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    @path requestId: string, // UUID
    @body request: MaterialDecisionRequest,
  ): void;

  // Ersetzt die Zuteilung einer bestätigten Anfrage vollständig (Grundzuteilung ohne Lauf,
  // Ausnahme je Lauf, Ersatzwahl nach Schaden). Bumpt den Änderungsmarker der Veranstaltung.
  // Dasselbe Paar aus Stück und Lauf zweimal: 422 MATERIAL_DUPLICATE_ASSIGNMENT. Ein ausgemustertes
  // Stück (RETIRED) wird nicht neu zugeteilt (409 MATERIAL_ITEM_RETIRED), darf aber stehen bleiben.
  // Rechte wie die Entscheidung; assignedBy nennt, wer zuletzt zugeteilt hat.
  @put
  @route("/{providerId}/request/{requestId}/assignments")
  @operationId("")
  setMaterialAssignments(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    @path requestId: string, // UUID
    @body request: MaterialAssignmentsRequest,
  ): void;

  // Schäden des Anbieters an dieser Veranstaltung samt Fotos (Kriterium wie getMaterialDamages mit
  // eventId). Lesend auch für den Ausrichter (ADR-0142): READ EVENT voll im Kontext oder READ MATERIAL.
  // Ohne Einladung des Anbieters 409 MATERIAL_PROVIDER_NOT_INVITED - das Kriterium zählt offene Schäden
  // immer mit, sonst läse man die Akte eines fremden Anbieters.
  // Der Ausrichter sieht nur Schäden einer Meldung dieser Veranstaltung und offene an hier zugeteilten Stücken,
  // ohne Verursacher anderer Veranstaltungen.
  @get
  @route("/{providerId}/damage")
  @operationId("")
  getEventMaterialDamages(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    // Pagination parameters
  ): MaterialDamageDto[];

  // Bytes eines Schadensfotos, sofern sein Schaden zu den Schäden dieser Veranstaltung gehört; Rechte
  // wie getEventMaterialDamages.
  @get
  @route("/{providerId}/damagePhoto/{photoId}")
  @operationId("")
  getEventMaterialDamagePhoto(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
    @path photoId: string, // UUID
  ): bytes;

  // Abrechnung als Export, kein Rechnungslauf (ADR-0142): je bestätigter Anfrage eine Zeile (Verein, Team,
  // Meldungsnummer, Wettkampf, Materialart, Anzahl, Stück der Grundzuteilung, Preisangabe, Betrag je Tag, Tage,
  // Summe = Betrag × Anzahl × Tage), je Verein eine Summenzeile, am Ende die Gesamtsumme. Semikolon, UTF-8 mit
  // Kennung, Dezimalkomma. READ MATERIAL am eigenen Anbieter oder READ EVENT an der Veranstaltung.
  @get
  @route("/{providerId}/billing/csv")
  @operationId("")
  getMaterialBillingCsv(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
  ): bytes;

  // Schadensakte des Anbieters an dieser Veranstaltung als CSV-Export
  @get
  @route("/{providerId}/damage/csv")
  @operationId("")
  getMaterialDamagesCsv(
    @path eventId: string, // UUID
    @path providerId: string, // UUID
  ): bytes;
}

// Anfragen einer Meldung - OWN meint hier den Verein des Nutzers (wie bei competitionRegistration).
@route("/event/{eventId}/competitionRegistration/{competitionRegistrationId}/materialRequests")
@tag("Material")
interface MaterialRequestRoutes {
  // Ersetzt die gewünschten Angebote einer Meldung. Nicht mehr genannte werden WITHDRAWN (Mail an
  // den Anbieter, wenn sie bestätigt waren; die Sprache folgt dem Konto mit der Kontaktadresse,
  // sonst Deutsch), neue REQUESTED. Bumpt den Änderungsmarker nur, wenn sich etwas geändert hat.
  @put
  @operationId("")
  setMaterialRequests(
    @path eventId: string, // UUID
    @path competitionRegistrationId: string, // UUID
    @body request: MaterialRequestsUpsertRequest,
  ): void;
}
