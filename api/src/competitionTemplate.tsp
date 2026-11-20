import "@typespec/http";
import "@typespec/rest";

using TypeSpec.Http;
using TypeSpec.Rest;

namespace Ready2Race;

// Note: This module may be empty or have no public API routes

// GET/PUT /competitionTemplate/{competitionTemplateId}/competitionSetup: Rundenstruktur der Wettkampf-Vorlage
// (dieselbe Routen-Funktion wie unter dem Wettkampf). Lesen READ TEMPLATE oder UPDATE COMPETITION (mit `event`
// aus einer Veranstaltung), Schreiben UPDATE TEMPLATE nur beim Ausrichter (ADR-0117).
