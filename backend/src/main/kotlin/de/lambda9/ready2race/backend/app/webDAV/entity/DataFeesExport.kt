package de.lambda9.ready2race.backend.app.webDAV.entity

import com.fasterxml.jackson.databind.JsonNode
import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.organizer.boundary.OrganizerContext
import de.lambda9.ready2race.backend.app.fee.control.FeeRepo
import de.lambda9.ready2race.backend.app.webDAV.boundary.WebDAVExportService
import de.lambda9.ready2race.backend.app.webDAV.boundary.WebDAVService.getWebDavDataJsonFileName
import de.lambda9.ready2race.backend.database.generated.tables.records.WebdavExportDataRecord
import de.lambda9.ready2race.backend.file.File
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.KIO.Companion.unit
import de.lambda9.tailwind.core.extensions.kio.orDie

data class DataFeesExport(
    val fees: JsonNode
) : WebDAVExportData {
    companion object {
        fun createExportFile(
            record: WebdavExportDataRecord
        ): App<WebDAVError.WebDAVInternError, File> = KIO.comprehension {

            val fees = !FeeRepo.allAsJson(!WebDAVExportService.organizerOf(record)).orDie()

            val json = !WebDAVExportService.serializeDataExportNew(record, mapOf("fees" to fees))

            KIO.ok(File(name = getWebDavDataJsonFileName(WebDAVExportType.DB_FEES), bytes = json))
        }

        fun importData(data: DataFeesExport): App<WebDAVError.WebDAVImportNextError, Unit> = KIO.comprehension {

            // Zeilen gehören dem Zielausrichter, nicht dem der Quelle (ADR-0113).
            val organizer = !OrganizerContext.ofRequest()

            !FeeRepo.insertJsonData(ImportOrganizer.assign(data.fees, organizer)).orDie()

            unit
        }
    }
}