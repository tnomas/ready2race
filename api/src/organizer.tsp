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

model OrganizerThemeDto {
  organizerId: string;
  theme?: unknown;
}

// Lesen: READ TEMPLATE im Kontext des Ausrichters; Schreiben: UPDATE TEMPLATE dort, nie aus einer Zuweisung an
// einer Veranstaltung (ADR-0117). Ohne Kennung: der Ausrichter des Kontexts der Anfrage.
@route("/organizer")
interface OrganizerRoutes {
  @get current(): OrganizerDto;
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
