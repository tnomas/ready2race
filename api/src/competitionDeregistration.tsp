import "@typespec/http";
import "@typespec/rest";

using TypeSpec.Http;
using TypeSpec.Rest;

namespace Ready2Race;

// ============================================================================
// Models
// ============================================================================

model CompetitionDeregistrationDto {
  competitionSetupRoundId?: string; // UUID
  reason?: string;
}

model CompetitionDeregistrationRequest {
  reason?: string;
}

// ============================================================================
// Routes
// ============================================================================

@route("/deregistration")
@tag("CompetitionDeregistration")
interface CompetitionDeregistrationRoutes {
  // Create competition deregistration. UPDATE REGISTRATION: GLOBAL for every boat, OWN for the
  // boats of the own club. Allowed once the registration can no longer be changed: after the
  // regular deadline for regular registrations (also during late registration), after the end of
  // late registration for late ones; a changeable registration is deleted instead
  // (DEREGISTRATION_REGISTRATION_STILL_OPEN). Once the competition has rounds, no registration is
  // changeable any more (deleting answers COMPETITION_REGISTRATION_ROUND_EXISTING), so a boat that
  // is in a match of the current round can be deregistered in every phase. Fees are not touched:
  // the boat stays, marked as deregistered.
  @post
  @route("")
  createDeregistration(
    @query competitionId: string, // UUID - from pathParam
    @query competitionRegistrationId: string, // UUID - from pathParam
    @body request: CompetitionDeregistrationRequest,
  ): CompetitionDeregistrationDto;

  // Remove competition deregistration (same rights as creating it)
  @delete
  @route("")
  removeDeregistration(
    @query competitionId: string, // UUID - from pathParam
    @query competitionRegistrationId: string, // UUID - from pathParam
  ): void;
}
