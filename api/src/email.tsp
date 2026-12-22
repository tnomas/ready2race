import "@typespec/http";
import "@typespec/openapi";

using Http;
using OpenAPI;
namespace Ready2Race;

enum EmailLanguage {
  EN;
  DE;
  DA;
}

enum EmailTemplateKey {
  USER_REGISTRATION;
  USER_INVITATION;
  USER_RESET_PASSWORD;
  EVENT_REGISTRATION_CONFIRMATION;
  EVENT_REGISTRATION_INVOICE;
  PARTICIPANT_CHALLENGE_REGISTERED;
  CERTIFICATE_OF_PARTICIPATION_PARTICIPANT;
  CLUB_REPRESENTATIVE_APPROVAL_REQUESTED;
  COMPETITION_REGISTRATION_EDITED;
  MATERIAL_REQUEST_WITHDRAWN;
  // Materialvermietung zwischen Ausrichter und Anbieter (ADR-0142): Einladung und Bedarf gehen an den
  // Anbieter (Kontaktadresse und Konten), Antwort und Entscheidung an die Konten, die die Veranstaltung
  // einrichten. Platzhalter: sender bzw. provider, event, details.
  MATERIAL_INVITATION;
  MATERIAL_INVITATION_ACCEPTED;
  MATERIAL_INVITATION_DECLINED;
  MATERIAL_DEMAND;
  MATERIAL_DEMAND_ACCEPTED;
  MATERIAL_DEMAND_DECLINED;
  // Der Ausrichter zieht einen zugesagten Bedarf zurück; geht an den Anbieter.
  MATERIAL_DEMAND_WITHDRAWN;
  // Der Ausrichter hat an seiner Veranstaltung für den Anbieter über eine Anfrage entschieden.
  MATERIAL_REQUEST_DECIDED_BY_ORGANIZER;
  // Der Kontakt eines vom Ausrichter angelegten Anbieters übernimmt ihn mit seinem Konto (Konto-Mail mit Link).
  MATERIAL_PROVIDER_CLAIM;
  /** Einladung des Vereins, eine Person mit einem Konto zu verbinden (ADR-0129). */
  PARTICIPANT_ACCOUNT_LINK;
}

model AssignedEmailDto {
  recipient: string;
  sentAt?: dateTime;
  lastErrorAt?: dateTime;
  lastError?: string;
}

model EmailTemplateDto {
  key: EmailTemplateKey;
  language: EmailLanguage;
  subject: string;
  body: string;
  bodyIsHtml: boolean;
}

enum TransportStrategy {
  SMTP;
  SMTP_TLS;
  SMTPS;
}

model SmtpConfigOverrideDto {
  host: string;
  port: int32;
  username: string;
  password: string;
  smtpStrategy: TransportStrategy;
  fromAddress: string;
  fromName?: string;
  localhost?: string;
  replyTo?: string;
}

model EmailTemplateRequest {
  subject: string;
  body: string;
  bodyIsHtml: boolean;
}

/**
 * Mailvorlagen des Ausrichters der Anfrage (B4a). Lesen und Schreiben verlangen UPDATE TEMPLATE im Kontext des
 * Ausrichters (ADR-0128): READ TEMPLATE allein (Sprecher, Schiedsrichter, andere Jobs) reicht nicht, und eine
 * Zuweisung an einer Veranstaltung trägt das Recht nie (ADR-0117). Ohne bestimmbaren Ausrichter 400
 * `ORGANIZER_REQUIRED`.
 */
@route("/email/templates")
@tag("Email")
interface EmailTemplateRoutes {
  @get
  @operationId("getEmailTemplates")
  op getEmailTemplates(
    @query language: EmailLanguage;
  ): OK<EmailTemplateDto[]> | BadRequest | Unauthorized | Forbidden;

  /** Ersetzt die Vorlage des Ausrichters; der Text muss alle Pflicht-Platzhalter enthalten. */
  @put
  @operationId("setEmailTemplate")
  op setEmailTemplate(
    @query key: EmailTemplateKey;
    @query language: EmailLanguage;
    @body request: EmailTemplateRequest;
  ): NoContent | BadRequest | Unauthorized | Forbidden | UnprocessableContent;

  /** Löscht die Vorlage des Ausrichters; danach gilt die der Installation. */
  @delete
  @operationId("deleteEmailTemplate")
  op deleteEmailTemplate(
    @query key: EmailTemplateKey;
    @query language: EmailLanguage;
  ): NoContent | BadRequest | Unauthorized | Forbidden;
}

@route("/smtp-override")
@tag("Email")
interface EmailRoutes {

  @get
  @operationId("getSmtpConfig")
  op getSmtpConfig(): OK<SmtpConfigOverrideDto> | Unauthorized | Forbidden;

  @put
  @operationId("setSmtpOverride")
  op setSmtpOverride(
    @body request: SmtpConfigOverrideDto;
  ): NoContent | BadRequest | Unauthorized | Forbidden | UnprocessableContent;

  @delete
  @operationId("deleteSmtpOverride")
  op deleteSmtpOverride(): NoContent | Unauthorized | Forbidden;
}
