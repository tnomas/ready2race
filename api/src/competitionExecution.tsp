import "@typespec/http";
import "@typespec/rest";

using TypeSpec.Http;
using TypeSpec.Rest;

namespace Ready2Race;

// ============================================================================
// Models
// ============================================================================

model CompetitionExecutionProgressDto {
  rounds: CompetitionRoundDto[];
  // CompetitionExecutionCanNotCreateRoundReason enum: ALL_ROUNDS_CREATED, NO_ROUNDS_IN_SETUP,
  // NO_SETUP_MATCHES, NO_REGISTRATIONS, REGISTRATIONS_NOT_FINALIZED, NOT_ENOUGH_TEAM_SPACE,
  // NOT_ALL_PLACES_SET, TIED_PLACES.
  canNotCreateRoundReasons: string[];
  isChallengeEvent: boolean;
  // The matches of the current round in which a shared place decides a seat of the next round -
  // the details of the reason TIED_PLACES (ADR-0140). Empty otherwise.
  tiedPlaces: TiedPlacesDto[];
}

// A tie is a valid sequence of places (1, 2, 2 - the next would be 4). It only holds the next round
// back where one of the tied boats would take a seat of that round: who moves on, or who races
// whom, is never decided by start number. The office sets the places by hand in the result dialog.
model TiedPlacesDto {
  matchId: string; // UUID
  places: int32[]; // the places given more than once, ascending
}

model CompetitionRoundDto {
  setupRoundId: string; // UUID
  name: string;
  matches: CompetitionMatchDto[];
  required: boolean;
  substitutions: SubstitutionDto[]; // Reference to substitution module
}

model CompetitionMatchDto {
  id: string; // UUID
  name?: string;
  teams: CompetitionMatchTeamDto[];
  weighting: int32;
  executionOrder: int32;
  startTime?: utcDateTime;
  startTimeOffset?: int64; // seconds
  currentlyRunning: boolean;
  // When the result was released (ADR-0122); null without release.
  resultReleasedAt?: utcDateTime | null;
  // Identifier of the result as it stands at the match (places, times, no-result reasons,
  // penalties), derived from the data - every writer counts, none can forget to bump it. The
  // result dialog sends it back as `basedOnVersion`.
  resultVersion?: string;
}

model CompetitionMatchTeamDto {
  // Team information
  /**
   * Das wirksame Materialstück dieses Teams in diesem Lauf (Sicht effective_material_for_match_team):
   * eine Ausnahme je Lauf schlägt die Grundzuteilung. Null ohne bestätigte Boots-Anfrage. Die
   * Lauf-Karte der Durchführung zeigt es neben dem Team und markiert Boot ≠ Startnummer.
   */
  material?: MaterialForTeamDto | null;
}

model CompetitionTeamPlaceDto {
  competitionRegistrationId: string; // UUID
  teamNumber: int32;
  teamName?: string;
  clubId: string; // UUID
  clubName: string;
  namedParticipants: CompetitionTeamNamedParticipantDto[];
  /**
   * Competition-wide place. Null for a team without a result - deregistered, or out with
   * DNF/DSQ/DNS (finding N-25 of 21.12.2026: two such boats used to share "place 5"): listed,
   * marked, without a place, at the end. A team without a result does not count for the places of
   * the others (ADR-0140): behind a final with four seats of which only three were scored, the best
   * boat of the heats is fourth, not fifth - the same number as `categoryPlace` in a competition
   * without rating categories, and the one certificates and the CSV carry.
   */
  place: int32 | null;
  /** Name of the match the place was scored in. Only set when the round scores places separately per match. */
  matchName?: string;
  deregistered: boolean;
  deregistrationReason?: string;
  // Raced without a result (DNF, DSQ, DNS …) and the reason as it stands at the match.
  failed?: boolean;
  failedReason?: string;
}

model CompetitionTeamNamedParticipantDto {
  // Named participant information
}

model UpdateCompetitionMatchRequest {
  startTime?: utcDateTime;
  teams: UpdateCompetitionMatchTeamRequest[];
}

model UpdateCompetitionMatchTeamRequest {
  startNumber: int32;
  // Additional fields
}

model UpdateCompetitionMatchResultRequest {
  teamResults: UpdateCompetitionMatchTeamResultRequest[];
  // The `resultVersion` the input is based on (finding N-18 of 21.12.2026: two people at the same
  // result overwrote each other silently). If a different result stands at the match by now the
  // server answers 409 EXECUTION_MATCH_RESULT_CHANGED instead of overwriting. Omitted = no check.
  basedOnVersion?: string;
}

// What is waiting for release at an event (ADR-0122): finished matches whose result is public
// only as "result to follow". Empty without the event setting resultsRequireRelease.
model PendingResultReleaseDto {
  requireRelease: boolean;
  pending: PendingResultReleaseMatchDto[];
}

model PendingResultReleaseMatchDto {
  competitionId: string; // UUID
  competitionIdentifier: string;
  competitionName: string;
  competitionShortName?: string;
  matchId: string; // UUID of the setup match
  roundName: string;
  matchName?: string;
  finishedAt: utcDateTime;
}

model ReleasedResultsDto {
  released: int32;
}

// Release across the whole event (finding N-22 of 21.12.2026). GET: READ RESULT, oldest first.
// PUT: UPDATE RESULT, releases exactly what GET lists, stamps updated_at like the single release
// and answers with the number released (0 without the setting).
@route("/event/{eventId}/resultRelease")
interface ResultReleaseRoutes {
  @get
  @operationId("getPendingResultReleases")
  getPendingResultReleases(@path eventId: string): PendingResultReleaseDto;

  @put
  @operationId("releaseAllResults")
  releaseAllResults(@path eventId: string): ReleasedResultsDto;
}

model UpdateCompetitionMatchTeamResultRequest {
  registrationId: string; // UUID
  place?: int32;
  timeString?: string;
  // Pflicht: true = ohne Wertung (dann failedReason, kein Platz und keine Zeit nötig), false = gewertet.
  failed: boolean;
  failedReason?: string;
  // Zeitstrafe in Sekunden; die gemeldete Zeit enthält sie bereits.
  penaltySeconds?: int32;
  penaltyNote?: string;
}

model UpdateCompetitionMatchRunningStateRequest {
  // Running state fields
}

model UploadMatchResultRequest {
  // Upload configuration
}

model CompetitionChallengeResultRequest {
  // Challenge result fields
}

enum StartListFileType {
  PDF,
  CSV,
}

// ============================================================================
// Routes
// ============================================================================

@route("/competitionExecution")
@tag("CompetitionExecution")
interface CompetitionExecutionRoutes {
  // Get execution progress
  @get
  @route("")
  getProgress(
    @query eventId: string, // UUID - from pathParam
    @query competitionId: string, // UUID - from pathParam
  ): CompetitionExecutionProgressDto;

  // Delete current round
  @delete
  @route("")
  deleteCurrentRound(
    @query eventId: string, // UUID - from pathParam
    @query competitionId: string, // UUID - from pathParam
  ): void;

  // Create next round. 400 if places are missing; 409 EXECUTION_TIED_PLACES (details.ties:
  // [{matchId, places}]) if a tie touches a seat of the next round.
  @post
  @route("/createNextRound")
  createNextRound(
    @query eventId: string, // UUID - from pathParam
    @query competitionId: string, // UUID - from pathParam
  ): void;

  // Update match data
  @put
  @route("/{competitionMatchId}/data")
  updateMatchData(
    @path competitionMatchId: string, // UUID
    @query eventId: string, // UUID - from pathParam
    @body request: UpdateCompetitionMatchRequest,
  ): void;

  // Update match running state
  @put
  @route("/{competitionMatchId}/running-state")
  updateMatchRunningState(
    @path competitionMatchId: string, // UUID
    @query eventId: string, // UUID - from pathParam
    @body request: UpdateCompetitionMatchRunningStateRequest,
  ): void;

  // Update match result
  @put
  @route("/{competitionMatchId}/results")
  updateMatchResult(
    @path competitionMatchId: string, // UUID
    @query eventId: string, // UUID - from pathParam
    @query competitionId: string, // UUID - from pathParam
    @body request: UpdateCompetitionMatchResultRequest,
  ): void;

  // Release the result of a finished match (ADR-0122). Only matters with the event setting
  // resultsRequireRelease: public results, boards and stream graphics show the match only after the
  // release; workplaces see the result anyway, marked "not released". Stores who and when. Any
  // result correction afterwards (manual, file, timing) takes the release back. UPDATE RESULT.
  @put
  @route("/{competitionMatchId}/release")
  releaseMatchResult(
    @path competitionMatchId: string, // UUID
    @query eventId: string, // UUID - from pathParam
    @query competitionId: string, // UUID - from pathParam
  ): void;

  // Take back the release (ADR-0122). UPDATE RESULT.
  @delete
  @route("/{competitionMatchId}/release")
  revokeMatchResultRelease(
    @path competitionMatchId: string, // UUID
    @query eventId: string, // UUID - from pathParam
    @query competitionId: string, // UUID - from pathParam
  ): void;

  // Upload match result file
  @put
  @route("/{competitionMatchId}/results-file")
  uploadMatchResultFile(
    @path competitionMatchId: string, // UUID
    @query eventId: string, // UUID - from pathParam
    @query competitionId: string, // UUID - from pathParam
    @header contentType: "multipart/form-data",
    // File upload with UploadMatchResultRequest
  ): void;

  // Download start list
  @get
  @route("/{competitionMatchId}/startList")
  downloadStartList(
    @path competitionMatchId: string, // UUID
    @query eventId: string, // UUID - from pathParam
    @query fileType: StartListFileType,
    @query config?: string, // UUID - for CSV type
    // Wirksames Leihboot je Team mit ausgeben (effective_material_for_match_team), Vorgabe false.
    @query showMaterial?: boolean,
  ): bytes; // File download

  // Get competition places
  @get
  @route("/places")
  getCompetitionPlaces(
    @query eventId: string, // UUID - from pathParam
    @query competitionId: string, // UUID - from pathParam
  ): CompetitionTeamPlaceDto[];

  // Save challenge result (with access token)
  @post
  @route("/challenge/team-results/{competitionRegistrationId}/accessToken/{accessToken}")
  saveChallengeResultWithToken(
    @path competitionRegistrationId: string, // UUID
    @path accessToken: string,
    @query competitionId: string, // UUID - from pathParam
    @header contentType: "multipart/form-data",
    // File upload with CompetitionChallengeResultRequest
  ): void;

  // Save challenge result (authenticated)
  @post
  @route("/challenge/team-results/{competitionRegistrationId}")
  saveChallengeResult(
    @path competitionRegistrationId: string, // UUID
    @query competitionId: string, // UUID - from pathParam
    @header contentType: "multipart/form-data",
    // File upload with CompetitionChallengeResultRequest
  ): void;

  // Delete challenge result
  @delete
  @route("/challenge/team-results/{competitionRegistrationId}")
  deleteChallengeResult(
    @path competitionRegistrationId: string, // UUID
    @query competitionId: string, // UUID - from pathParam
  ): void;

  // Verify challenge result
  @put
  @route("/challenge/team-results/{competitionRegistrationId}/verify")
  verifyChallengeResult(
    @path competitionRegistrationId: string, // UUID
    @query competitionId: string, // UUID - from pathParam
  ): void;

  // Download result document (authenticated)
  @get
  @route("/result-document/{resultDocumentId}")
  downloadResultDocument(
    @path resultDocumentId: string, // UUID
  ): bytes; // File download

  // Download result document (with access token)
  @get
  @route("/result-document/{resultDocumentId}/accessToken/{accessToken}")
  downloadResultDocumentWithToken(
    @path resultDocumentId: string, // UUID
    @path accessToken: string,
  ): bytes; // File download
}
