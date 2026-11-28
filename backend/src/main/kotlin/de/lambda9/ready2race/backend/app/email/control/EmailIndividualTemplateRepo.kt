package de.lambda9.ready2race.backend.app.email.control

import java.util.UUID
import de.lambda9.ready2race.backend.app.email.entity.EmailLanguage
import de.lambda9.ready2race.backend.app.email.entity.EmailTemplateKey
import de.lambda9.ready2race.backend.database.delete
import de.lambda9.ready2race.backend.database.generated.tables.records.EmailIndividualTemplateRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.SmtpConfigOverrideRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.EMAIL_INDIVIDUAL_TEMPLATE
import de.lambda9.ready2race.backend.database.generated.tables.references.SMTP_CONFIG_OVERRIDE
import de.lambda9.ready2race.backend.database.insert
import de.lambda9.ready2race.backend.database.selectAsJson
import de.lambda9.ready2race.backend.database.insertJsonData
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.tailwind.core.extensions.kio.andThen
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.impl.DSL

object EmailIndividualTemplateRepo {

    fun create(record: EmailIndividualTemplateRecord) = EMAIL_INDIVIDUAL_TEMPLATE.insert(record)


    fun getOverlapKeyLanguagePairs(organizer: UUID, keyLanguagePairs: List<Pair<String, String>>): JIO<List<Pair<String, String>>> = Jooq.query {
        with(EMAIL_INDIVIDUAL_TEMPLATE) {
            val conditions = keyLanguagePairs.map { (key, language) ->
                DSL.and(KEY.eq(key), LANGUAGE.eq(language))
            }
            selectFrom(this)
                .where(DSL.or(conditions))
                .and(ORGANIZER.eq(organizer))
                .fetch()
                .map { it.key to it.language }
        }
    }

    fun delete(key: EmailTemplateKey, language: EmailLanguage, organizer: UUID) = EMAIL_INDIVIDUAL_TEMPLATE.delete {
        DSL.and(
            KEY.eq(key.name),
            LANGUAGE.eq(language.name),
            ORGANIZER.eq(organizer),
        )
    }

    fun get(
        key: EmailTemplateKey,
        language: EmailLanguage,
        organizer: UUID,
    ): JIO<EmailIndividualTemplateRecord?> = Jooq.query {
        with(EMAIL_INDIVIDUAL_TEMPLATE) {
            selectFrom(this)
                .where(KEY.eq(key.name))
                .and(LANGUAGE.eq(language.name))
                .and(ORGANIZER.eq(organizer))
                .fetchOne()
        }
    }

    fun getAll(
        language: EmailLanguage,
        organizer: UUID,
    ): JIO<List<EmailIndividualTemplateRecord>> = Jooq.query {
        with(EMAIL_INDIVIDUAL_TEMPLATE) {
            selectFrom(this)
                .where(LANGUAGE.eq(language.name))
                .and(ORGANIZER.eq(organizer))
                .fetch()
        }
    }

    /** WebDAV-Export: die Zeilen des Ausrichters [organizer]; `null` = alle (Aufträge vor B4b). */
    fun allAsJson(organizer: java.util.UUID?) = EMAIL_INDIVIDUAL_TEMPLATE.selectAsJson { organizer?.let { ORGANIZER.eq(it) } ?: org.jooq.impl.DSL.trueCondition() }

    fun insertJsonData(data: String) = EMAIL_INDIVIDUAL_TEMPLATE.insertJsonData(data)

    fun replaceIndividualTemplate(key: EmailTemplateKey, language: EmailLanguage, record: EmailIndividualTemplateRecord) =
        EMAIL_INDIVIDUAL_TEMPLATE.delete {
            DSL.and(KEY.eq(key.name), LANGUAGE.eq(language.name), ORGANIZER.eq(record.organizer))
        }.andThen {
            create(record)
        }

}