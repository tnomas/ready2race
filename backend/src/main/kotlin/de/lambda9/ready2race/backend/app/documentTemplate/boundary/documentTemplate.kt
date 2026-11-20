package de.lambda9.ready2race.backend.app.documentTemplate.boundary

import com.fasterxml.jackson.module.kotlin.readValue
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.documentTemplate.entity.AssignDocumentTemplateRequest
import de.lambda9.ready2race.backend.app.documentTemplate.entity.AssignGapDocumentTemplateRequest
import de.lambda9.ready2race.backend.app.documentTemplate.entity.DocumentTemplateRequest
import de.lambda9.ready2race.backend.app.documentTemplate.entity.DocumentTemplateSort
import de.lambda9.ready2race.backend.app.documentTemplate.entity.DocumentType
import de.lambda9.ready2race.backend.app.documentTemplate.entity.GapDocumentTemplateRequest
import de.lambda9.ready2race.backend.app.documentTemplate.entity.GapDocumentTemplateViewSort
import de.lambda9.ready2race.backend.app.documentTemplate.entity.GapDocumentType
import de.lambda9.ready2race.backend.calls.comprehension.CallComprehensionScope
import de.lambda9.ready2race.backend.calls.requests.*
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.calls.serialization.jsonMapper
import de.lambda9.ready2race.backend.file.File
import de.lambda9.ready2race.backend.parsing.Parser.Companion.enum
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import de.lambda9.ready2race.backend.pdf.checkValidPdf
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.onNullFail
import io.ktor.http.content.*
import io.ktor.server.request.*
import io.ktor.server.routing.*
import io.ktor.utils.io.*

/** Ergebnis von [readGapDocumentTemplateMultipart]: die rohen, noch ungeprüften Teile des Requests. */
private data class GapDocumentTemplateMultipart(
    val templateFile: File?,
    val fontFile: File?,
    val request: GapDocumentTemplateRequest?,
)

/**
 * Liest die Multipart-Teile für Anlegen und Aktualisieren einer Lückentext-Vorlage: das JSON unter
 * "request", optional eine Schriftdatei unter "font" und - nur wenn [acceptTemplateFile] gesetzt ist
 * (beim Anlegen) - die PDF-Vorlage als unbenannter Datei-Teil. Beim Aktualisieren gibt es keinen
 * PDF-Teil, ein solcher wird dort still ignoriert, genau wie zuvor. Mehrere Teile für denselben Slot
 * (Font oder Vorlage) sind ein Fehler.
 */
private suspend fun CallComprehensionScope.readGapDocumentTemplateMultipart(
    multiPartData: MultiPartData,
    acceptTemplateFile: Boolean,
): GapDocumentTemplateMultipart {
    var templateFile: File? = null
    var fontFile: File? = null
    var request: GapDocumentTemplateRequest? = null

    var done = false
    while (!done) {
        val part = multiPartData.readPart()
        if (part == null) {
            done = true
        } else {
            when (part) {
                is PartData.FileItem -> {
                    if (part.name == "font") {
                        if (fontFile == null) {
                            fontFile = File(
                                part.originalFileName ?: "",
                                part.provider().toByteArray(),
                            )
                        } else {
                            !KIO.fail(RequestError.File.Multiple)
                        }
                    } else if (acceptTemplateFile) {
                        if (templateFile == null) {
                            templateFile = File(
                                part.originalFileName!!,
                                part.provider().toByteArray(),
                            )
                        } else {
                            !KIO.fail(RequestError.File.Multiple)
                        }
                    }
                }

                is PartData.FormItem -> {
                    if (part.name == "request") {
                        request = jsonMapper.readValue<GapDocumentTemplateRequest>(part.value)
                    }
                }

                else -> {}
            }
            part.dispose()
        }
    }

    return GapDocumentTemplateMultipart(templateFile, fontFile, request)
}

/** Liest genau einen Datei-Teil; mehrere Dateien oder gar keine sind ein Fehler. */
private suspend fun CallComprehensionScope.readSingleFilePart(
    multiPartData: MultiPartData,
): File {
    var file: File? = null

    var done = false
    while (!done) {
        val part = multiPartData.readPart()
        if (part == null) {
            done = true
        } else {
            if (part is PartData.FileItem) {
                if (file == null) {
                    file = File(
                        part.originalFileName ?: "",
                        part.provider().toByteArray(),
                    )
                } else {
                    !KIO.fail(RequestError.File.Multiple)
                }
            }
            part.dispose()
        }
    }

    return !KIO.failOnNull(file) { RequestError.File.Missing }
}

fun Route.documentTemplate() {

    route("/gapDocumentTemplate") {
        get {
            call.respondComprehension {
                !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateResultGlobal)
                val params = !pagination<GapDocumentTemplateViewSort>()
                GapDocumentTemplateService.page(params)
            }
        }

        post {
            call.respondComprehension {
                !authenticate(Privilege.UpdateTemplateGlobal)

                val multiPartData = call.receiveMultipart()
                val parsed = readGapDocumentTemplateMultipart(multiPartData, acceptTemplateFile = true)

                val request = !KIO.failOnNull(parsed.request) { RequestError.BodyMissing(GapDocumentTemplateRequest.example) }
                val file = !KIO.failOnNull(parsed.templateFile) { RequestError.File.Missing }

                GapDocumentTemplateService.addTemplate(file, request, parsed.fontFile)
            }
        }

        post("/import") {
            call.respondComprehension {
                !authenticate(Privilege.UpdateTemplateGlobal)

                // Der Typ aus dem Manifest ist nur eine Behauptung der Datei - wer importiert,
                // darf ihn überstimmen (Wunsch vom 10.08.2026: beim Import anwählbar machen).
                val typeOverride = !optionalQueryParam("documentType", enum<GapDocumentType>())

                val multiPartData = call.receiveMultipart()
                val pkg = readSingleFilePart(multiPartData)

                GapDocumentTemplateService.importTemplate(pkg, typeOverride)
            }
        }

        route("/{gapDocumentTemplateId}") {
            put {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateTemplateGlobal)
                    val id = !pathParam("gapDocumentTemplateId", uuid)

                    val multiPartData = call.receiveMultipart()
                    val parsed = readGapDocumentTemplateMultipart(multiPartData, acceptTemplateFile = false)

                    val payload = !KIO.failOnNull(parsed.request) { RequestError.BodyMissing(GapDocumentTemplateRequest.example) }

                    GapDocumentTemplateService.updateTemplate(id, payload, parsed.fontFile)
                }
            }

            delete {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateTemplateGlobal)
                    val id = !pathParam("gapDocumentTemplateId", uuid)
                    GapDocumentTemplateService.deleteTemplate(id)
                }
            }

            get {
                call.respondComprehension {
                    !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateResultGlobal)
                    val id = !pathParam("gapDocumentTemplateId", uuid)
                    GapDocumentTemplateService.download(id)
                }
            }

            get("/preview") {
                call.respondComprehension {
                    !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateResultGlobal)
                    val id = !pathParam("gapDocumentTemplateId", uuid)
                    GapDocumentTemplateService.getPreview(id)
                }
            }

            get("/export") {
                call.respondComprehension {
                    !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateResultGlobal)
                    val id = !pathParam("gapDocumentTemplateId", uuid)
                    GapDocumentTemplateService.exportTemplate(id)
                }
            }

            get("/font") {
                call.respondComprehension {
                    !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateResultGlobal)
                    val id = !pathParam("gapDocumentTemplateId", uuid)
                    GapDocumentTemplateService.downloadFont(id)
                }
            }
        }
    }

    route("/gapDocumentTemplateType") {
        get {
            call.respondComprehension {
                !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.ReadEventGlobal)
                GapDocumentTemplateService.getTypes()
            }
        }
        put("/{documentType}/assignTemplate") {
            call.respondComprehension {
                val docType = !pathParam("documentType", enum<GapDocumentType>())
                val body = !receiveKIO(AssignGapDocumentTemplateRequest.example)
                // Die Vorlage steht im Rumpf: Sie muss dem Ausrichter der Anfrage gehören (ADR-0115).
                !authenticateIn(Privilege.UpdateTemplateGlobal, "gapDocumentTemplateId" to body.template)
                GapDocumentTemplateService.assignTemplate(docType, body)
            }
        }
    }

    route("/documentTemplate") {
        get {
            call.respondComprehension {
                !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateInvoiceGlobal, Privilege.UpdateRegistrationGlobal, Privilege.UpdateExecutionGlobal)
                val params = !pagination<DocumentTemplateSort>()
                DocumentTemplateService.page(params)
            }
        }

        post {
            call.respondComprehension {
                // Anmeldung vor dem Lesen des Körpers, siehe receiveUploads.
                !authenticate(Privilege.UpdateTemplateGlobal)
                val upload = !receiveUploads(maxFiles = 1)
                val file = !KIO.failOnNull(upload.files.firstOrNull()) { RequestError.File.Missing }
                !KIO.failOn(!checkValidPdf(file.bytes)) { RequestError.File.UnsupportedType }
                val req = !upload.jsonField("request", DocumentTemplateRequest.example)
                    .onNullFail { RequestError.BodyMissing(DocumentTemplateRequest.example) }
                DocumentTemplateService.addTemplate(file, req)
            }
        }

        route("/{documentTemplateId}") {

            put {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateTemplateGlobal)
                    val id = !pathParam("documentTemplateId", uuid)
                    val payload = !receiveKIO(DocumentTemplateRequest.example)
                    DocumentTemplateService.updateTemplate(id, payload)
                }
            }

            delete {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateTemplateGlobal)
                    val id = !pathParam("documentTemplateId", uuid)
                    DocumentTemplateService.deleteTemplate(id)
                }
            }

            get("/preview") {
                call.respondComprehension {
                    !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateInvoiceGlobal, Privilege.UpdateRegistrationGlobal, Privilege.UpdateExecutionGlobal)
                    val id = !pathParam("documentTemplateId", uuid)
                    val type = !queryParam("documentType", enum<DocumentType>())
                    DocumentTemplateService.getPreview(id, type)
                }
            }
        }
    }

    route("/documentTemplateType") {
        get {
            call.respondComprehension {
                !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.ReadEventGlobal)
                // Mit `event` die Zuordnung der Veranstaltung (ADR-0119); den Kontext hat die zentrale
                // Prüfung schon aufgelöst. Ohne `event` die Vorgabe des Ausrichters.
                val eventId = !optionalQueryParam("event", uuid)
                DocumentTemplateService.getTypes(eventId)
            }
        }
        put("/{documentType}/assignTemplate") {
            call.respondComprehension {
                val docType = !pathParam("documentType") { DocumentType.valueOf(it) }
                val body = !receiveKIO(AssignDocumentTemplateRequest.example)
                // Veranstaltung und Vorlage stehen im Rumpf: dort prüfen (ADR-0115).
                // Mit Veranstaltung schreibt der Bereich, dem das Dokument gehört (Rechnung = Kasse,
                // Meldebericht = Meldungen, Startliste = Renntag); ohne die Vorgabe des Ausrichters
                // (Katalog, nur beim Ausrichter; ADR-0117).
                val privilege = if (body.event == null) Privilege.UpdateTemplateGlobal else when (docType) {
                    DocumentType.INVOICE -> Privilege.UpdateInvoiceGlobal
                    DocumentType.REGISTRATION_REPORT -> Privilege.UpdateRegistrationGlobal
                    DocumentType.START_LIST -> Privilege.UpdateExecutionGlobal
                }
                !authenticateIn(privilege, "event" to body.event, "documentTemplateId" to body.template)
                DocumentTemplateService.assignTemplate(docType, body)
            }
        }
    }
}