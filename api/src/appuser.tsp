import "@typespec/http";
import "@typespec/rest";
import "./common.tsp";
import "./participant.tsp";
import "./task.tsp";
import "./workShift.tsp";

using Http;

namespace Ready2Race;

model AppUserDto {
  id: string; // UUID
  email: string;
  firstname: string;
  lastname: string;
  roles: RoleDto[]; // Reference to role module
  qrCodeId?: string;
  materialProviderId?: string; // UUID
  materialProviderName?: string;
  // Rollenzuweisungen mit Kontext (ADR-0115); roles nennt jede Rolle einmal.
  assignments: RoleAssignmentDto[];
}

// Eine Rollenzuweisung: ohne organizerId und eventId plattformweit, sonst beim Ausrichter (für alle
// seine Veranstaltungen) bzw. an der Veranstaltung.
model RoleAssignmentDto {
  id: string; // UUID
  userId: string; // UUID
  roleId: string; // UUID
  organizerId?: string; // UUID
  eventId?: string; // UUID
  /** Seit wann die Zuweisung gilt (ADR-0124); fehlt bei älteren Zuweisungen und in Kontolisten. */
  createdAt?: utcDateTime;
}

model AssignRoleRequest {
  userId: string; // UUID
  roleId: string; // UUID
}

model ConfirmInvitationRequest {
  token: string;
}

model SetMaterialProviderRequest {
  materialProviderId?: string; // UUID, null loest die Zuordnung
}

model AppUserNameDto {
  id: string; // UUID
  firstname: string;
  lastname: string;
}

model AppUserForEventDto {
  id: string; // UUID
  firstname: string;
  lastname: string;
  email: string;
  club?: string; // UUID
  qrCodeId?: string;
}

model AppUserRegistrationDto {
  id: string; // UUID
  email: string;
  firstname: string;
  lastname: string;
  language: EmailLanguage;
  expiresAt: utcDateTime;
  createdAt: utcDateTime;
  assignedEmail?: AssignedEmailDto;
}

// Erneut senden: Rückruf-Adresse wie beim Einladen (Allowlist FRONTEND_ORIGINS, ADR-0106).
model ResendInvitationRequest {
  callbackUrl: string;
}

model AppUserInvitationDto {
  id: string; // UUID
  email: string;
  firstname: string;
  lastname: string;
  language: EmailLanguage;
  expiresAt: utcDateTime;
  createdAt: utcDateTime;
  assignedEmail?: AssignedEmailDto;
  roles: RoleDto[];
  createdBy?: AppUserNameDto;
}

model PendingClubRepresentativeApprovalDto {
  userId: string; // UUID
  firstName: string;
  lastName: string;
  email: string;
  createdAt: utcDateTime;
}

model AppUserRegisterRequest {
  email: string;
  password: string;
  firstname: string;
  lastname: string;
  clubId?: string; // UUID
  clubname?: string;
  language: EmailLanguage;
  callbackUrl: string;
  registerToSingleCompetitions: ParticipantRegisterCompetitionRequest[];
  birthYear?: int32;
  gender?: Gender;
}

model UpdateAppUserRequest {
  firstname: string;
  lastname: string;
  roles: string[]; // UUID[]
}

model InviteRequest {
  email: string;
  firstname: string;
  lastname: string;
  language: EmailLanguage;
  roles: string[]; // UUID[]
  admin?: boolean;
  callbackUrl: string;
}

model AcceptInvitationRequest {
  token: string;
  password: string;
}

model VerifyRegistrationRequest {
  token: string;
  callbackUrl: string;
}

model PasswordResetInitRequest {
  email: string;
  language: EmailLanguage;
  callbackUrl: string;
}

model PasswordResetRequest {
  password: string;
}

@route("/user")
@tag("AppUser")
interface UserRoutes {
  // Get paginated list of users
  @get
  @route("")
  listUsers(
    @query noClub?: boolean,
    /** Kontext der Prüfung (Team einer Veranstaltung, ADR-0124): READ USER aus einer Rolle nur dort. Filtert nicht. */
    @query event?: string, // UUID
    // Pagination parameters
  ): AppUserDto[];

  // Get user by ID
  @get
  @route("/{userId}")
  getUser(
    @path userId: string, // UUID
  ): AppUserDto;

  // Update user. Rollen (mit UPDATE STAFF): Zuweisungen ohne Kontext und beim Ausrichter der Anfrage; eine Rolle
  // ohne Plattform-Recht landet bei diesem Ausrichter, ohne bestimmbaren 400 ORGANIZER_REQUIRED statt plattformweit
  // (ADR-0127). Bliebe kein Betreiber, 409 LAST_OPERATOR.
  @put
  @route("/{userId}")
  updateUser(
    @path userId: string, // UUID
    @body request: UpdateAppUserRequest,
  ): AppUserDto;

  // Get tasks for user
  @get
  @route("/{userId}/task")
  getUserTasks(
    @path userId: string, // UUID
    // Pagination parameters
  ): TaskDto[]; // Reference to task module

  // Get work shifts for user
  @get
  @route("/{userId}/workshift")
  getUserWorkShifts(
    @path userId: string, // UUID
    @query timeFrom?: utcDateTime,
    @query timeTo?: utcDateTime,
    // Pagination parameters
  ): WorkShiftWithAssignedUsersDto[]; // Reference to workShift module

  // Approve/reject club representative
  @put
  @route("/{userId}/clubRepresentative/approval")
  updateClubRepresentativeApproval(
    @path userId: string, // UUID
    @query approve: boolean,
  ): void;

  // Ordnet das Konto einem Materialanbieter zu oder löst die Zuordnung. Vergibt bzw. entzieht
  // die systemverwaltete Rolle Materialanbieter (00000000-0000-0000-0000-000000000040) unter
  // denselben Vergaberegeln wie jede Rollenvergabe: UPDATE USER GLOBAL und UPDATE STAFF GLOBAL,
  // die Rechte der Rolle selbst decken, nicht am eigenen Konto, Superadmin nur mit UPDATE SYSTEM.
  // Die normale Rollenpflege (PUT /user/{id}, Einladung) vergibt und entzieht diese Rolle nie.
  // 409 CannotAssignRoles, wenn der Anfragende die Rechte der Rolle (READ/UPDATE MATERIAL OWN)
  // nicht selbst deckt.
  @put
  @route("/{userId}/materialProvider")
  setUserMaterialProvider(
    @path userId: string, // UUID
    @body request: SetMaterialProviderRequest,
  ): void;
}

@route("/user/registration")
interface RegistrationRoutes {
  // Register new user
  @post
  @route("")
  register(
    @body request: AppUserRegisterRequest,
  ): void;

  // Get paginated registrations
  @get
  @route("")
  listRegistrations(
    // Pagination parameters
  ): AppUserRegistrationDto[];

  // Verify registration
  @post
  @route("/verify")
  verifyRegistration(
    @body request: VerifyRegistrationRequest,
  ): void;
}

@route("/user/invitation")
interface InvitationRoutes {
  // Invite user. Rollen im Standardkontext; ohne bestimmbaren Ausrichter 400 ORGANIZER_REQUIRED (ADR-0127).
  @post
  @route("")
  invite(
    @body request: InviteRequest,
  ): void;

  // Get paginated invitations
  @get
  @route("")
  listInvitations(
    // Pagination parameters
  ): AppUserInvitationDto[];

  // Accept invitation (neues Konto). Gilt die Einladung einem bestehenden Konto, antwortet sie 409.
  @post
  @route("/accept")
  acceptInvitation(
    @body request: AcceptInvitationRequest,
  ): void;

  // Einladung an ein bestehendes Konto bestätigen (ADR-0115): Das angemeldete Konto muss das
  // eingeladene sein; es bekommt die Rollen in ihrem Kontext dazu.
  @post
  @route("/confirm")
  confirmInvitation(
    @body request: ConfirmInvitationRequest,
  ): void;
}

// Team einer Veranstaltung (ADR-0115). Die zentrale Prüfung löst die Veranstaltung auf; STAFF und
// die Teilmengenregel gelten an ihr. Rollen mit Plattform-Rechten, Superadmin und systemverwaltete
// Rollen sind nicht an einen Kontext bindbar; eigene Rollen nur an ihren Ausrichter.
@route("/event/{eventId}/staff")
interface EventStaffRoutes {
  @get list(@path eventId: string): RoleAssignmentDto[];
  @post assign(@path eventId: string, @body request: AssignRoleRequest): string; // Kennung der Zuweisung
  @delete @route("/{assignmentId}") remove(@path eventId: string, @path assignmentId: string): void;
  // Einladen in Rollen dieser Veranstaltung: braucht UPDATE STAFF hier, nicht CREATE USER.
  @post @route("/invitation") invite(@path eventId: string, @body request: InviteRequest): void;
  // Offene (auch abgelaufene) Einladungen in Rollen dieser Veranstaltung, jüngste zuerst; READ STAFF hier.
  // Einladungen ohne Kontext (Verwaltung) erscheinen nicht.
  @get @route("/invitation") listInvitations(@path eventId: string): AppUserInvitationDto[];
  // Zurückziehen bzw. erneut senden (neuer Token, volle Laufzeit): UPDATE STAFF hier; eine Einladung
  // eines anderen oder keines Kontexts antwortet 404.
  @delete @route("/invitation/{invitationId}") deleteInvitation(@path eventId: string, @path invitationId: string): void;
  @put @route("/invitation/{invitationId}/resend") resendInvitation(
    @path eventId: string,
    @path invitationId: string,
    @body request: ResendInvitationRequest,
  ): void;
}

// Team eines Ausrichters: wie EventStaffRoutes, Zuweisungen gelten für alle seine Veranstaltungen.
@route("/organizer/{organizerId}/staff")
interface OrganizerStaffRoutes {
  @get list(@path organizerId: string): RoleAssignmentDto[];
  @post assign(@path organizerId: string, @body request: AssignRoleRequest): string;
  @delete @route("/{assignmentId}") remove(@path organizerId: string, @path assignmentId: string): void;
  @post @route("/invitation") invite(@path organizerId: string, @body request: InviteRequest): void;
  @get @route("/invitation") listInvitations(@path organizerId: string): AppUserInvitationDto[];
  @delete @route("/invitation/{invitationId}") deleteInvitation(@path organizerId: string, @path invitationId: string): void;
  @put @route("/invitation/{invitationId}/resend") resendInvitation(
    @path organizerId: string,
    @path invitationId: string,
    @body request: ResendInvitationRequest,
  ): void;
}

@route("/user/resetPassword")
interface PasswordResetRoutes {

  @post
  initPasswordReset(
    @body request: PasswordResetInitRequest,
  ): void;

  @put
  @route("/{passwordResetToken}")
  resetPassword(
    @path passwordResetToken: string,
    @body request: PasswordResetRequest,
  ): void;
}

@route("/user/event/{eventId}")
interface EventUserRoutes {

  @get
  getUsersForEvent(
    @path eventId: string,
    ...UrlPaginationParameters,
  ): AppUserForEventDto[];
}