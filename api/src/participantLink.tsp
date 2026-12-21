import "@typespec/http";
import "@typespec/rest";

using TypeSpec.Http;
using TypeSpec.Rest;

namespace Ready2Race;

// Verbindung Person–Konto (C4, ADR-0129). Eine Person bleibt ein Eintrag ihres Vereins; die Verbindung ist
// freiwillig und entsteht nur durch Bestätigung des angemeldeten Kontos (oder bei der Selbstregistrierung, wo
// Konto und Person im selben Schritt durch die Person selbst entstehen). Eine Person höchstens ein Konto, ein
// Konto höchstens eine Person je Verein (Teil-Unique-Indizes; Wettlauf 409). Wirkung: „Mein Event“ der Person
// ohne Code; keine Rechte an Meldungen oder am Verein.

// Was der Stammverein sieht – nie Daten des Kontos.
enum ParticipantLinkState {
  NONE;
  INVITED;
  LINKED;
  RELEASED;
}

model ParticipantLinkStatusDto {
  state: ParticipantLinkState;
  since?: utcDateTime; // seit wann der Zustand gilt
  invitedEmail?: string; // nur INVITED: die Adresse, die der Verein an der Person eingetragen hatte
  expiresAt?: utcDateTime; // nur INVITED
}

model ParticipantLinkInviteRequest {
  callbackUrl: string; // geprüft wie jede Rückruf-Adresse (ADR-0106); der Token wird angehängt
  language: EmailLanguage;
}

// Vorschau hinter dem Link: wen das Konto mit sich verbände.
model ParticipantLinkInvitationDto {
  firstname: string;
  lastname: string;
  clubName: string;
  expiresAt: utcDateTime;
}

model OwnParticipantLinkEventDto {
  eventId: string;
  name: string;
  // First and last day of the event, so "Mein Event" can put the running one first; absent while
  // the event has no days.
  firstEventDay?: plainDate;
  lastEventDay?: plainDate;
}

model OwnParticipantLinkDto {
  participantId: string;
  firstname: string;
  lastname: string;
  clubId: string;
  clubName: string;
  linkedAt: utcDateTime;
  events: OwnParticipantLinkEventDto[]; // veröffentlichte Veranstaltungen, in denen die Person startet (Meldung oder Ummeldung, wie Mein Event)
}

// Seite des Kontos: nur angemeldet, ohne Recht, ausschließlich eigene Verbindungen bzw. ein Einladungstoken.
// Unbekannte, abgelaufene und eingelöste Tokens sowie fremde Verbindungen antworten gleich (404).
@route("/participantLink")
interface ParticipantLinkRoutes {
  @get own(): OwnParticipantLinkDto[];
  @delete @route("/{participantId}") release(@path participantId: string): void;
  @get @route("/invitation/{linkToken}") invitation(@path linkToken: string): ParticipantLinkInvitationDto;
  // 409 PARTICIPANT_ALREADY_LINKED / ACCOUNT_ALREADY_LINKED_IN_CLUB.
  @post @route("/invitation/{linkToken}/confirm") confirm(@path linkToken: string): void;
}

// Seite des Stammvereins: Lesen READ CLUB, Schreiben UPDATE CLUB, OWN nur der eigene Verein; Betreiber.
// Ein Ausrichter-Konto mit READ CLUB sieht den Zustand nicht (403).
@route("/club/{clubId}/participant/{participantId}/accountLink")
interface ParticipantAccountLinkRoutes {
  @get status(@path clubId: string, @path participantId: string): ParticipantLinkStatusDto;
  // Löst die Verbindung und zieht eine offene Einladung zurück.
  @delete release(@path clubId: string, @path participantId: string): void;
  // Mail an die Adresse der Person; zweiter Aufruf ersetzt Link und Ablauf (7 Tage). Die Antwort hängt nie
  // davon ab, ob es zur Adresse ein Konto gibt. 422 PARTICIPANT_EMAIL_MISSING, 409 PARTICIPANT_ALREADY_LINKED.
  // Je Person höchstens drei Einladungen in zehn Minuten, sonst 429.
  @post @route("/invitation") invite(
    @path clubId: string,
    @path participantId: string,
    @body request: ParticipantLinkInviteRequest,
  ): void | TooManyRequests;
}

// „Mein Event“ über die Verbindung: angemeldet, nur die eigene verbundene Person; sonst 404 wie ein unbekannter
// Code. Die Verbindung wird je Abruf gelesen, Lösen beendet den Zugang sofort.
// Antwort wie getMyEvent (MyEventDto, in eventInfo.tsp als unknown geführt).
@route("/event/{eventId}/info/my-event/linked/{participantId}")
interface MyEventLinkedRoutes {
  @get get(@path eventId: uuid, @path participantId: uuid): unknown;
}
