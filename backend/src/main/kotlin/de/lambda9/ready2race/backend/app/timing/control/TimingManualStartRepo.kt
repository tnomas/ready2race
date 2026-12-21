package de.lambda9.ready2race.backend.app.timing.control

import de.lambda9.ready2race.backend.database.generated.tables.records.TimingManualStartRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.TIMING_MANUAL_START
import de.lambda9.ready2race.backend.database.insertReturning
import de.lambda9.ready2race.backend.database.select
import java.util.UUID

/** Das Protokoll der nachgetragenen Starts: wer, wann, welcher Lauf, welche Uhrzeit, warum. */
object TimingManualStartRepo {

    fun create(record: TimingManualStartRecord) = TIMING_MANUAL_START.insertReturning(record) { ID }

    fun getByMatch(setupMatchId: UUID) = TIMING_MANUAL_START.select { COMPETITION_MATCH.eq(setupMatchId) }
}
