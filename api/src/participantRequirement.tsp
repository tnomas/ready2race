import "@typespec/http";
import "@typespec/rest";

using TypeSpec.Http;
using TypeSpec.Rest;

namespace Ready2Race;

model ParticipantRequirementDto {
  // Participant requirement information
}

@route("/participantRequirement")
@tag("ParticipantRequirement")
interface ParticipantRequirementRoutes {
  // Participant requirement routes
}

model OpenRequirementSummaryDto {
  active: int32;
  people: int32;
  outstanding: int32;
}

// READ EVENT GLOBAL wie beim Export. Jede aktive Bedingung, betroffene Person
// und offene Kombination aus Person und Bedingung zählt jeweils einmal.
// Keine Namen, Kennungen, Rollen oder Kontaktdaten in der Antwort.
@get @route("/event/{eventId}/participantRequirement/open/summary")
op getOpenRequirementSummary(@path eventId: string): OpenRequirementSummaryDto;
