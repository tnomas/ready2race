package de.lambda9.ready2race.backend.app.webDAV.control

import de.lambda9.ready2race.backend.database.generated.tables.records.WebdavImportProcessRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.WEBDAV_IMPORT_PROCESS
import de.lambda9.ready2race.backend.database.generated.tables.references.WEBDAV_IMPORT_PROCESS_STATUS
import de.lambda9.ready2race.backend.database.insertReturning
import de.lambda9.ready2race.backend.database.select
import org.jooq.impl.DSL

object WebDAVImportProcessRepo {

    fun create(record: WebdavImportProcessRecord) = WEBDAV_IMPORT_PROCESS.insertReturning(record) { ID }

    /** Der beim Anstoßen festgehaltene Zielausrichter des Imports (ADR-0115). */
    fun organizerOf(id: java.util.UUID) = de.lambda9.tailwind.jooq.Jooq.query {
        select(WEBDAV_IMPORT_PROCESS.ORGANIZER).from(WEBDAV_IMPORT_PROCESS)
            .where(WEBDAV_IMPORT_PROCESS.ID.eq(id)).fetchOne { it.value1() }
    }

    fun all() = WEBDAV_IMPORT_PROCESS_STATUS.select { DSL.trueCondition() }
}