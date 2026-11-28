import "@typespec/http";
import "@typespec/rest";

using TypeSpec.Http;
using TypeSpec.Rest;

namespace Ready2Race;

// Auftritt eines Ausrichters (B4b, ADR-0126). `null` heißt jeweils „wie die Installation“: Absender aus der
// SMTP-Konfiguration, Erscheinungsbild aus static/theme.json. Das Theme hat dieselbe Form wie das der
// Installation (ThemeConfigDto der Oberfläche); Logo und Schrift liegen in der Datenbank des Ausrichters.
model OrganizerDto {
  id: string; // UUID
  name: string;
  shortName: string; // Kurzadresse der Einstiegsseite /o/{shortName}
  mailSenderName?: string; // Absendername seiner Mails; die technische Absenderadresse bleibt die der Installation
  mailReplyTo?: string; // Antwortadresse seiner Mails
  theme?: unknown; // ThemeConfigDto; fehlt = erbt das der Installation
}

// Kurzadresse: klein, Ziffern, Bindestriche innen; eindeutig (sonst 409 ORGANIZER_SHORT_NAME_TAKEN).
model OrganizerRequest {
  name: string;
  shortName: string;
  mailSenderName?: string;
  mailReplyTo?: string;
}

// Einstiegsseite: nur, was eine öffentliche Seite braucht – kein Absender.
model OrganizerPublicDto {
  id: string;
  name: string;
  shortName: string;
  hasLogo: boolean;
  contact?: OrganizerPublicContactDto; // die Kontakt-Vorgabe des Ausrichters
  theme?: unknown;
  events: OrganizerPublicEventDto[]; // veröffentlichte, auch vergangene; die Seite ordnet sie
}

model OrganizerPublicContactDto {
  name: string;
  addressStreet: string;
  addressZip: string;
  addressCity: string;
  email: string;
}

model OrganizerPublicEventDto {
  id: string;
  name: string;
  location?: string;
  eventFrom?: plainDate;
  eventTo?: plainDate;
}

// Ein Ausrichter zur Auswahl (Umschalter der Verwaltung, Gruppierung der Wurzel; ADR-0127).
model OrganizerOptionDto {
  id: string;
  name: string;
  shortName: string;
}

// Bereich „Plattform“ (ADR-0127): ein Ausrichter mit seinem Zustand.
model OrganizerOverviewDto {
  id: string;
  name: string;
  shortName: string;
  eventCount: int32; // alle Veranstaltungen, veröffentlicht oder nicht
  publishedEventCount: int32;
  leads: OrganizerLeadDto[]; // Konten mit „Leitung des Ausrichters“ (oder einer Kopie) bei ihm
  pendingLeadInvitations: int32; // offene Einladungen in diese Rolle
}

model OrganizerLeadDto {
  userId: string;
  firstname: string;
  lastname: string;
  email: string;
}

// Erste Leitung per Einladung; hat die Adresse schon ein Konto, bestätigt es die Einladung angemeldet.
model OrganizerLeadInvitationRequest {
  email: string;
  firstname: string;
  lastname: string;
  language: string; // EmailLanguage
  callbackUrl: string; // geprüft wie jede Rückruf-Adresse (ADR-0106)
}

// Anlegen (Betreiber, Festlegung 3): erste Leitung entweder als bestehendes Konto oder als Einladung, nicht
// beides (422). Die Leitung bekommt den Job ORGANIZER_MANAGEMENT beim neuen Ausrichter nach den Regeln des Teams;
// scheitert das, gibt es auch den Ausrichter nicht (eine Transaktion).
model CreateOrganizerRequest {
  name: string;
  shortName: string;
  leadUserId?: string;
  leadInvitation?: OrganizerLeadInvitationRequest;
  // Start als Kopie der Vorlagen dieses Ausrichters (Festlegung 5): flache Kataloge, Dokument- und
  // Urkundenvorlagen samt Dateien und Platzhaltern, Mailvorlagen, Vorgaben (Bankverbindung, Kontakt,
  // Vorlagen-Zuordnung); Fremdschlüssel zeigen auf die Kopien. Nicht: Wettkampf- und Ablauf-Vorlagen, eigene
  // Rollen, Auftritt, Veranstaltungen, Rechnungen. Unbekannt: 404.
  copyFrom?: string;
}

model UpdatePlatformOrganizerRequest {
  name: string;
  shortName: string;
}

model OrganizerThemeDto {
  organizerId: string;
  theme?: unknown;
}

// Lesen: READ TEMPLATE im Kontext des Ausrichters; Schreiben: UPDATE TEMPLATE dort, nie aus einer Zuweisung an
// einer Veranstaltung (ADR-0117). Ohne Kennung: der Ausrichter des Kontexts der Anfrage.
@route("/organizer")
interface OrganizerRoutes {
  @get current(): OrganizerDto;
  // Öffentlich: Ausrichter mit mindestens einer veröffentlichten Veranstaltung (Wurzel `/`, ADR-0127).
  @get @route("/public") publicList(): OrganizerOptionDto[];
  @get @route("/public/{shortName}") publicPage(@path shortName: string): OrganizerPublicDto;
  @get @route("/{organizerId}") get(@path organizerId: string): OrganizerDto;
  @put @route("/{organizerId}") update(@path organizerId: string, @body request: OrganizerRequest): void;
  // Multipart wie das Theme der Installation (request, fontFile, logoFile); ohne neue Datei bleibt die vorhandene.
  @put @route("/{organizerId}/theme") updateTheme(@path organizerId: string): void;
  @delete @route("/{organizerId}/theme") resetTheme(@path organizerId: string): void;
  @get @route("/{organizerId}/logo") logo(@path organizerId: string): bytes;
  @get @route("/{organizerId}/font") font(@path organizerId: string): bytes;
}

// Öffentlich: Ausrichter der Veranstaltung und sein Theme; die Oberfläche wendet es auf öffentliche Seiten,
// Helfer-App und Arbeitsplätze der Veranstaltung an (ADR-0126).
@route("/event/{eventId}/theme")
interface EventThemeRoutes {
  @get get(@path eventId: string): OrganizerThemeDto;
}

// Bereich „Plattform“ (ADR-0127): READ/UPDATE ADMINISTRATION, wirkt nur aus Zuweisungen ohne Kontext (Betreiber).
// Gelöscht wird kein Ausrichter. Kurzadresse belegt (auch zwei gleichzeitige Speichervorgänge): 409
// ORGANIZER_SHORT_NAME_TAKEN.
@route("/platform/organizer")
interface PlatformOrganizerRoutes {
  @get list(): OrganizerOverviewDto[];
  @post create(@body request: CreateOrganizerRequest): {@statusCode statusCode: 201; @body id: string};
  @put @route("/{organizerId}") update(@path organizerId: string, @body request: UpdatePlatformOrganizerRequest): void;
}

// Plattformweite Zuweisungen (ohne Systemkonto und systemverwaltete Rollen; Superadmin-Konten nur mit UPDATE
// SYSTEM) und ihr Herabstufen auf einen Ausrichter (ADR-0127). Eine Betreiber-Rolle (volles Plattform-Recht) wird
// dort zur Leitung des Ausrichters, wenn sie jedes Recht der Leitung schon trägt (sonst 409 DEMOTE_WOULD_WIDEN:
// Herabstufen weitet nie aus); jede andere Rolle bleibt dieselbe; geprüft wie jede Vergabe. Bliebe danach
// kein Betreiber (Konto außer dem Systemkonto mit plattformweiter Betreiber-Rolle), 409 LAST_OPERATOR.
model PlatformAssignmentDto {
  id: string;
  userId: string;
  firstname: string;
  lastname: string;
  email: string;
  roleId: string;
  roleName: string;
  roleJob?: string;
  operatorRole: boolean;
}

model DemoteAssignmentRequest {
  organizerId: string;
}

@route("/platform/assignment")
interface PlatformAssignmentRoutes {
  @get list(): PlatformAssignmentDto[]; // READ ADMINISTRATION
  @post @route("/{assignmentId}/demote") demote(@path assignmentId: string, @body request: DemoteAssignmentRequest): void; // UPDATE ADMINISTRATION
}
