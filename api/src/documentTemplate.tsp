import "@typespec/http";
import "@typespec/rest";

using TypeSpec.Http;
using TypeSpec.Rest;

namespace Ready2Race;

// Note: This module may be empty or have no public API routes

// GET /documentTemplateType: ohne `event` die Vorgaben des Ausrichters, mit `event` die Zuordnung dieser
// Veranstaltung (ADR-0119); Recht READ TEMPLATE oder READ EVENT.
