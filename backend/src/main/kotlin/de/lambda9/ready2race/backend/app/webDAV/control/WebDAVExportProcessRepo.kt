package de.lambda9.ready2race.backend.app.webDAV.control

import java.util.UUID
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.ready2race.backend.database.generated.tables.records.WebdavExportProcessRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.WEBDAV_EXPORT_PROCESS
import de.lambda9.ready2race.backend.database.generated.tables.references.WEBDAV_EXPORT_PROCESS_STATUS
import de.lambda9.ready2race.backend.database.insertReturning
import de.lambda9.ready2race.backend.database.select
import org.jooq.impl.DSL

object WebDAVExportProcessRepo {

    fun create(record: WebdavExportProcessRecord) = WEBDAV_EXPORT_PROCESS.insertReturning(record) { ID }

    /** Aufträge des Ausrichters [organizer] (B4b); Aufträge von vor B4b ohne Ausrichter sehen alle. */
    fun all(organizer: UUID) = WEBDAV_EXPORT_PROCESS_STATUS.select {
        ID.`in`(
            DSL.select(WEBDAV_EXPORT_PROCESS.ID).from(WEBDAV_EXPORT_PROCESS)
                .where(WEBDAV_EXPORT_PROCESS.ORGANIZER.eq(organizer).or(WEBDAV_EXPORT_PROCESS.ORGANIZER.isNull))
        )
    }

    fun organizerOf(id: UUID): JIO<UUID?> = WEBDAV_EXPORT_PROCESS.selectOne({ ORGANIZER }) { ID.eq(id) }
}
