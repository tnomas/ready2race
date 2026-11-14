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
  // Vereinigung über alle Zuweisungen, unabhängig vom Kontext.
  privileges: PrivilegeDto[];
  // Je Privileg und Rollenzuweisung der Kontext (ADR-0115): ohne organizerId und eventId
  // plattformweit, mit organizerId beim Ausrichter und all seinen Veranstaltungen, mit eventId nur
  // an dieser Veranstaltung. Die Oberfläche entscheidet damit je Veranstaltung.
  grants?: GrantDto[]; // immer gesendet; optional nur für bestehende Clients
}

model GrantDto {
  privilegeId: uuid;
  action: string; // Action
  resource: string; // Resource
  scope: string; // Scope des Privilegs an der Rolle: OWN oder GLOBAL ("voll")
  organizerId?: uuid;
  eventId?: uuid;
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
