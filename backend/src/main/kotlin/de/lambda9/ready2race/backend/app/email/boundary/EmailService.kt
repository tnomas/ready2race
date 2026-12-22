package de.lambda9.ready2race.backend.app.email.boundary

import java.util.UUID
import de.lambda9.ready2race.backend.app.organizer.boundary.OrganizerContext
import de.lambda9.ready2race.backend.app.organizer.control.OrganizerRepo
import de.lambda9.ready2race.backend.app.email.entity.MailSender
import de.lambda9.ready2race.backend.app.email.entity.MailSenderValues
import com.fasterxml.jackson.module.kotlin.readValue
import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.appuser.boundary.AppUserService.fullName
import de.lambda9.ready2race.backend.app.email.control.EmailAttachmentRepo
import de.lambda9.ready2race.backend.app.email.control.EmailIndividualTemplateRepo
import de.lambda9.ready2race.backend.app.email.control.EmailRepo
import de.lambda9.ready2race.backend.app.email.control.toDto
import de.lambda9.ready2race.backend.app.email.control.toSmtpConfig
import de.lambda9.ready2race.backend.app.email.entity.*
import de.lambda9.ready2race.backend.app.email.entity.SmtpConfigOverrideDto
import de.lambda9.ready2race.backend.applyEither
import de.lambda9.ready2race.backend.applyNotNull
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.serialization.jsonMapper
import de.lambda9.ready2race.backend.config.Config
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.records.EmailAttachmentRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.EmailIndividualTemplateRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.EmailRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.SmtpConfigOverrideRecord
import de.lambda9.ready2race.backend.kio.accessConfig
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.andThen
import de.lambda9.tailwind.core.extensions.kio.andThenNotNull
import de.lambda9.tailwind.core.extensions.kio.mapNotNull
import de.lambda9.tailwind.core.extensions.kio.onNull
import de.lambda9.tailwind.core.extensions.kio.onNullFail
import de.lambda9.tailwind.core.extensions.kio.orDie
import de.lambda9.tailwind.core.extensions.kio.recoverDefault
import de.lambda9.tailwind.jooq.transact
import de.lambda9.ready2race.backend.app.event.control.EventRepo
import io.github.oshai.kotlinlogging.KotlinLogging
import jakarta.activation.MimetypesFileTypeMap
import jakarta.mail.util.ByteArrayDataSource
import org.simplejavamail.api.email.AttachmentResource
import org.simplejavamail.api.mailer.config.TransportStrategy
import org.simplejavamail.email.EmailBuilder
import java.time.LocalDateTime
import java.util.*
import kotlin.time.Duration
import kotlin.time.Duration.Companion.minutes
import kotlin.time.DurationUnit

object EmailService {

    private data class DefaultEmailTemplatesFromFile(
        val footer: List<String>,
        val templates: List<DefaultEmailTemplate>,
    ) {

        data class DefaultEmailTemplate(
            val key: EmailTemplateKey,
            val subject: String,
            val body: List<String>,
        )
    }

    private val logger = KotlinLogging.logger {}
    private val retryAfterError = 5.minutes
    private val defaultTemplates =
        EmailLanguage.entries.flatMap { lng ->
            val lngFile = "${lng}.json"
            logger.info { "Reading email language file $lngFile" }
            val resource = javaClass.classLoader
                .getResourceAsStream("internationalization/email/templates/$lngFile")
                ?.bufferedReader()
                ?: throw Exception("Cannot find email internationalization resource: $lngFile")

            val fromFile = jsonMapper.readValue<DefaultEmailTemplatesFromFile>(resource)

            fromFile.templates.groupingBy { it.key }.eachCount().filter { it.value > 1 }.takeIf { it.isNotEmpty() }
                ?.let {
                    throw Exception("Following keys in $lngFile are declared multiple times: ${it.keys.joinToString(", ")}")
                }

            EmailTemplateKey.entries.map { key ->
                fromFile.templates.find { it.key == key }?.let {
                    val body = it.body.joinToString("\n") + "\n\n" + fromFile.footer.joinToString("\n")
                    (it.key to lng) to EmailContentTemplate.Default(it.subject, body, it.key, lng)
                } ?: throw Exception("Missing key in $lngFile: $key")
            }
        }.toMap()

    fun enqueue(
        recipient: String,
        content: EmailContent,
        attachments: List<EmailAttachment> = emptyList(),
        cc: List<String> = emptyList(),
        bcc: List<String> = emptyList(),
        priority: EmailPriority = EmailPriority.NORMAL,
        dontSendBefore: LocalDateTime = LocalDateTime.now(),
        keepAfterSending: Duration = Duration.ZERO,
        appUserId: UUID = SYSTEM_USER,
        sender: MailSender = MailSender.OfRequest,
    ): App<Nothing, UUID> = App.comprehension {
        val from = !senderOf(sender)

        val now = LocalDateTime.now()
        val (body, bodyIsHtml) = when (val body = content.body) {
            is EmailBody.Html -> body.html to true
            is EmailBody.Text -> body.text to false
        }

        val id = !EmailRepo.create(
            EmailRecord(
                id = UUID.randomUUID(),
                recipient = recipient,
                subject = content.subject,
                body = body,
                bodyIsHtml = bodyIsHtml,
                cc = cc.takeIf { it.isNotEmpty() }?.joinToString(";"),
                bcc = bcc.takeIf { it.isNotEmpty() }?.joinToString(";"),
                priority = priority.value,
                dontSendBefore = dontSendBefore,
                keepAfterSending = keepAfterSending.toLong(DurationUnit.SECONDS),
                createdAt = now,
                createdBy = appUserId,
                updatedAt = now,
                updatedBy = appUserId,
                senderName = from.name,
                replyTo = from.replyTo,
            )
        ).orDie()

        !EmailAttachmentRepo.create(
            attachments.map {
                EmailAttachmentRecord(
                    email = id,
                    name = it.name,
                    data = it.data
                )
            }
        ).orDie()

        KIO.ok(id)
    }

    /**
     * Jede Mail, die wegen einer Veranstaltung entsteht (Bestätigung, Rundmail, Rechnung, Urkunde,
     * Zugangslink, Materialrückzug), geht durch diese Stelle – und genau hier bleibt sie liegen, wenn die
     * Veranstaltung eine Testveranstaltung ist (ADR-0135). `null` heißt: nicht eingereiht.
     *
     * Wer [enqueue] unmittelbar ruft, steht in der Liste des `EventMailGateTest`; dort stehen nur
     * Konto-Mails, die keiner Veranstaltung gehören.
     */
    fun enqueueForEvent(
        eventId: UUID,
        recipient: String,
        content: EmailContent,
        attachments: List<EmailAttachment> = emptyList(),
        keepAfterSending: Duration = Duration.ZERO,
        appUserId: UUID = SYSTEM_USER,
        sender: MailSender = MailSender.OfRequest,
    ): App<Nothing, UUID?> = App.comprehension {
        val test = !EventRepo.isTest(eventId).orDie()
        if (test) {
            logger.info { "Mail not enqueued: event $eventId is a test event (subject: ${content.subject})" }
            KIO.ok(null)
        } else {
            enqueue(
                recipient = recipient,
                content = content,
                attachments = attachments,
                keepAfterSending = keepAfterSending,
                appUserId = appUserId,
                sender = sender,
            )
        }
    }

    /**
     * Die eine Stelle, die den Absender einer Mail bestimmt (ADR-0126): Absendername und Antwortadresse
     * des Ausrichters, sonst die der Installation. Beim Einreihen festgehalten, damit Versand und
     * Dev-Ansicht dasselbe zeigen, auch wenn der Ausrichter später etwas ändert.
     */
    fun senderOf(sender: MailSender): App<Nothing, MailSenderValues> = KIO.comprehension {
        val organizer = when (sender) {
            MailSender.Platform -> null
            is MailSender.Organizer -> sender.id
            MailSender.OfRequest -> !OrganizerContext.ofRequestOrNull()
        }
        val record = if (organizer == null) null else !OrganizerRepo.get(organizer).orDie()
        KIO.ok(
            if (record == null) MailSenderValues.installation
            else MailSenderValues(name = record.mailSenderName, replyTo = record.mailReplyTo)
        )
    }

    /** Ausgang eines Versandversuchs; beide Fälle werden committet. */
    sealed interface SendOutcome {
        data class Sent(val emailId: UUID) : SendOutcome
        data class Failed(val emailId: UUID, val cause: Throwable) : SendOutcome
    }

    fun sendNext(): App<EmailError, Unit> = KIO.comprehension {

        val smtpOverride = !EmailRepo.getSMTPConfigOverride().andThenNotNull {
            it.toSmtpConfig()
        }.orDie()
        val config = !accessConfig()
        !KIO.failOn(config.smtp == null && smtpOverride == null) {
            EmailError.SmtpConfigMissing
        }
        val smtp = smtpOverride ?: config.smtp!!

        // Sperren, Versenden und Vermerken in EINER Transaktion: Ohne sie endete die Sperre aus
        // FOR UPDATE SKIP LOCKED mit dem Autocommit des SELECT, und eine zweite Instanz (Rolling
        // Deploy, zwei Container) zog dieselbe Mail und verschickte sie doppelt. Der SMTP-Aufruf
        // hält dabei eine Verbindung und eine Zeilensperre - eine Zeile, andere Instanzen
        // überspringen sie.
        when (val outcome = !processNext(smtp, config).transact()) {
            is SendOutcome.Sent -> KIO.unit
            is SendOutcome.Failed -> KIO.fail(EmailError.SendingFailed(outcome.emailId, outcome.cause))
        }
    }

    /**
     * Die nächste fällige Mail sperren, versenden und als versandt bzw. gescheitert vermerken. Ein
     * SMTP-Fehler ist ein Ergebnis, kein Fehlschlag - sonst rollte die Transaktion den Vermerk
     * `last_error` zurück, und die Mail würde ohne Wartezeit sofort wieder gezogen.
     */
    internal fun processNext(smtp: Config.Smtp, config: Config): App<EmailError, SendOutcome> = KIO.comprehension {

        val email = !EmailRepo.getAndLockNext(retryAfterError).orDie().onNullFail { EmailError.NoEmailsToSend }
        val attachments = !EmailAttachmentRepo.getByEmail(email.id).orDie().map { records ->
            records.map {
                AttachmentResource(
                    it.name,
                    ByteArrayDataSource(
                        it.data,
                        MimetypesFileTypeMap().getContentType(it.name)
                    )
                )
            }
        }

        val failure: Throwable? = if (config.mailReceiverWhitelist == null || config.mailReceiverWhitelist.any { email.recipient.matches(it) }) {
            !KIO.effect<Throwable?> {
                smtp.createMailer().sendMail(
                    EmailBuilder.startingBlank()
                        // Technische Adresse immer die der Installation (SMTP-Konto, Zustellbarkeit);
                        // Name und Antwortadresse des Ausrichters, sonst der Installation (ADR-0126).
                        .from(email.senderName ?: smtp.from.name, smtp.from.address)
                        .to(email.recipient)
                        .applyNotNull(email.cc) { cc(it) }
                        .applyNotNull(email.bcc) { bcc(it) }
                        .withSubject(email.subject)
                        .applyEither(
                            email.bodyIsHtml,
                            { withHTMLText(email.body) },
                            { withPlainText(email.body) }
                        )
                        .applyNotNull(email.replyTo ?: smtp.replyTo) { withReplyTo(it) }
                        .withAttachments(attachments)
                        .buildEmail()
                )
                null
            }.recoverDefault { it }
        } else {
            logger.info { "EMAIL: Receiver not in whitelist; skipping email sending..." }
            null
        }

        val now = LocalDateTime.now()
        if (failure != null) {
            !EmailRepo.update(email) {
                lastError = failure.stackTraceToString()
                lastErrorAt = now
                updatedAt = now
                updatedBy = SYSTEM_USER
            }.orDie()
            KIO.ok(SendOutcome.Failed(email.id, failure))
        } else {
            !EmailRepo.update(email) {
                sentAt = now
                updatedAt = now
                updatedBy = SYSTEM_USER
            }.orDie()
            KIO.ok(SendOutcome.Sent(email.id))
        }
    }

    fun deleteSent(): App<Nothing, Int> =
        EmailRepo.deleteSent().orDie()


    /**
     * Die Mailvorlage des Ausrichters [organizer] (ohne Angabe: der Ausrichter der Anfrage bzw. der
     * einzige der Installation), sonst die der Plattform (B4a).
     */
    fun getTemplate(
        key: EmailTemplateKey,
        language: EmailLanguage,
        organizer: UUID? = null,
    ): App<Nothing, EmailContentTemplate> = KIO.comprehension {
        templateOf(key, language, organizer ?: !OrganizerContext.ofRequestOrNull())
    }

    /**
     * Vorlage und Absender einer Konto-Mail (Registrierung, Passwort zurücksetzen, Vereinsfreigabe; ADR-0128)
     * aus EINER Auflösung: Bestimmt die Anfrage einen Ausrichter (Kontext der Anfrage, sonst der einzige der
     * Installation), gehen Vorlage und Absender auf ihn; sonst beide auf die Installation. So fallen Vorlage
     * und Absender nie auseinander. [organizer] ist ein Ausrichter, den der Server selbst aus der Anfrage
     * abgeleitet hat (Registrierung mit Wettkämpfen: der Ausrichter ihrer Veranstaltung) - nie einer, den der
     * Anfragende frei wählt.
     */
    fun accountMail(
        key: EmailTemplateKey,
        language: EmailLanguage,
        organizer: UUID? = null,
    ): App<Nothing, Pair<EmailContentTemplate, MailSender>> = KIO.comprehension {
        val owner = organizer ?: !OrganizerContext.ofRequestOrNull()
        val template = !templateOf(key, language, owner)
        KIO.ok(template to (owner?.let { MailSender.Organizer(it) } ?: MailSender.Platform))
    }

    private fun templateOf(
        key: EmailTemplateKey,
        language: EmailLanguage,
        owner: UUID?,
    ): App<Nothing, EmailContentTemplate> = KIO.comprehension {
        val individual = if (owner == null) null else !EmailIndividualTemplateRepo.get(key, language, owner).orDie()
        KIO.ok(individual?.let { EmailContentTemplate.Individual(it) } ?: defaultTemplates[key to language]!!)
    }

    fun getTemplates(
        language: EmailLanguage,
    ): App<Nothing, ApiResponse.ListDto<EmailTemplateDto>> = KIO.comprehension {
        val individuals = !EmailIndividualTemplateRepo.getAll(language, !OrganizerContext.ofRequest()).orDie()
            .map {
                it.map { EmailContentTemplate.Individual(it).toDto() }
            }
        val defaults = EmailTemplateKey.entries.mapNotNull { key ->
            if (individuals.any {it.key == key}){
                null
            } else {
                defaultTemplates[key to language]!!.toDto()
            }
        }
        val list = (individuals + defaults).sortedBy { it.key.name }
        KIO.ok(ApiResponse.ListDto(list))
    }

    fun deleteTemplate(
        key: EmailTemplateKey,
        language: EmailLanguage,
    ): App<Nothing, ApiResponse.NoData> = KIO.comprehension {
        !EmailIndividualTemplateRepo.delete(key, language, !OrganizerContext.ofRequest()).orDie()
        KIO.ok(ApiResponse.NoData)
    }

    fun setTemplate(
        key: EmailTemplateKey,
        language: EmailLanguage,
        userId: UUID,
        template: EmailTemplateRequest
    ): App<Nothing, ApiResponse.NoData> = KIO.comprehension {
        val organizer = !OrganizerContext.ofRequest()
        EmailIndividualTemplateRepo.replaceIndividualTemplate(
            key,
            language,
            EmailIndividualTemplateRecord(
                organizer = organizer,
                key = key.name,
                language = language.name,
                subject = template.subject,
                body = template.body,
                bodyIsHtml = template.bodyIsHtml,
                createdAt = LocalDateTime.now(),
                createdBy = userId,
                updatedAt = LocalDateTime.now(),
                updatedBy = userId,
            )
        ).orDie().map { ApiResponse.NoData }
    }

    fun getSMTPConfigOverride(): App<Nothing, ApiResponse.Dto<SmtpConfigOverrideDto>> =
        EmailRepo.getSMTPConfigOverride().orDie()
            .andThenNotNull { it.toDto() }
            .onNull { accessConfig().map { it.smtp!! }.andThen { it.toDto() } }
            .map { ApiResponse.Dto(it) }

    fun setSMTPConfigOverride(override: SmtpConfigOverrideDto, userId: UUID): App<Nothing, ApiResponse.NoData> =
        EmailRepo.replaceSMTPConfigOverride(
            SmtpConfigOverrideRecord(
                id = UUID.randomUUID(),
                host = override.host,
                port = override.port,
                username = override.username,
                password = override.password,
                smtpStrategy = override.smtpStrategy.name.uppercase(),
                fromAddress = override.fromAddress,
                fromName = override.fromName,
                smtpLocalhost = override.localhost,
                replyTo = override.replyTo,
                createdAt = LocalDateTime.now(),
                createdBy = userId,
            )
        ).orDie().map { ApiResponse.NoData }

    fun deleteSMTPConfigOverride(): App<Nothing, ApiResponse.NoData> =
        EmailRepo.deleteSMTPConfigOverride().orDie().map { ApiResponse.NoData }

    val emailPlaceholderMapping: Map<EmailTemplateKey, EmailPlaceholders> = mapOf(
        EmailTemplateKey.USER_REGISTRATION to EmailPlaceholders(
            required = listOf(EmailTemplatePlaceholder.LINK.name.lowercase()),
            optional = listOf(EmailTemplatePlaceholder.RECIPIENT.name.lowercase())
        ),
        EmailTemplateKey.USER_INVITATION to EmailPlaceholders(
            required = listOf(EmailTemplatePlaceholder.LINK.name.lowercase()),
            optional = listOf(EmailTemplatePlaceholder.SENDER.name.lowercase(),
                EmailTemplatePlaceholder.RECIPIENT.name.lowercase() )
        ),
        EmailTemplateKey.USER_RESET_PASSWORD to EmailPlaceholders(
            required = listOf(EmailTemplatePlaceholder.LINK.name.lowercase()),
            optional = listOf(EmailTemplatePlaceholder.RECIPIENT.name.lowercase())
        ),
        EmailTemplateKey.EVENT_REGISTRATION_CONFIRMATION to EmailPlaceholders(
            optional = listOf(EmailTemplatePlaceholder.RECIPIENT.name.lowercase(),
                EmailTemplatePlaceholder.EVENT.name.lowercase(),
                EmailTemplatePlaceholder.CLUB.name.lowercase(),
                EmailTemplatePlaceholder.PARTICIPANTS.name.lowercase(),
                EmailTemplatePlaceholder.COMPETITIONS.name.lowercase())
        ),
        EmailTemplateKey.EVENT_REGISTRATION_INVOICE to EmailPlaceholders(
            optional = listOf(EmailTemplatePlaceholder.EVENT.name.lowercase(),
                EmailTemplatePlaceholder.RECIPIENT.name.lowercase(),
                EmailTemplatePlaceholder.DATE.name.lowercase())
        ),
        EmailTemplateKey.PARTICIPANT_CHALLENGE_REGISTERED to EmailPlaceholders(
            required = listOf(EmailTemplatePlaceholder.LINK.name.lowercase()),
            optional = listOf(EmailTemplatePlaceholder.RECIPIENT.name.lowercase(),
                EmailTemplatePlaceholder.EVENT.name.lowercase())
        ),
        EmailTemplateKey.CERTIFICATE_OF_PARTICIPATION_PARTICIPANT to EmailPlaceholders(
            optional = listOf(EmailTemplatePlaceholder.RECIPIENT.name.lowercase(),
                EmailTemplatePlaceholder.EVENT.name.lowercase())
        ),
        EmailTemplateKey.CLUB_REPRESENTATIVE_APPROVAL_REQUESTED to EmailPlaceholders(
            optional = listOf(EmailTemplatePlaceholder.RECIPIENT.name.lowercase(),
                EmailTemplatePlaceholder.SENDER.name.lowercase(),
                EmailTemplatePlaceholder.CLUB.name.lowercase())
        ),
        EmailTemplateKey.COMPETITION_REGISTRATION_EDITED to EmailPlaceholders(
            optional = listOf(EmailTemplatePlaceholder.RECIPIENT.name.lowercase(),
                EmailTemplatePlaceholder.SENDER.name.lowercase(),
                EmailTemplatePlaceholder.CLUB.name.lowercase(),
                EmailTemplatePlaceholder.EVENT.name.lowercase(),
                EmailTemplatePlaceholder.COMPETITIONS.name.lowercase())
        ),
        EmailTemplateKey.MATERIAL_REQUEST_WITHDRAWN to EmailPlaceholders(
            optional = listOf(EmailTemplatePlaceholder.CLUB.name.lowercase(),
                EmailTemplatePlaceholder.EVENT.name.lowercase(),
                EmailTemplatePlaceholder.COMPETITIONS.name.lowercase())
        ),
        EmailTemplateKey.MATERIAL_INVITATION to EmailPlaceholders(
            optional = listOf(EmailTemplatePlaceholder.SENDER.name.lowercase(),
                EmailTemplatePlaceholder.PROVIDER.name.lowercase(),
                EmailTemplatePlaceholder.EVENT.name.lowercase(),
                EmailTemplatePlaceholder.DETAILS.name.lowercase())
        ),
        EmailTemplateKey.MATERIAL_INVITATION_ACCEPTED to EmailPlaceholders(
            optional = listOf(EmailTemplatePlaceholder.PROVIDER.name.lowercase(),
                EmailTemplatePlaceholder.EVENT.name.lowercase(),
                EmailTemplatePlaceholder.DETAILS.name.lowercase())
        ),
        EmailTemplateKey.MATERIAL_INVITATION_DECLINED to EmailPlaceholders(
            optional = listOf(EmailTemplatePlaceholder.PROVIDER.name.lowercase(),
                EmailTemplatePlaceholder.EVENT.name.lowercase(),
                EmailTemplatePlaceholder.DETAILS.name.lowercase())
        ),
        EmailTemplateKey.MATERIAL_DEMAND to EmailPlaceholders(
            optional = listOf(EmailTemplatePlaceholder.SENDER.name.lowercase(),
                EmailTemplatePlaceholder.PROVIDER.name.lowercase(),
                EmailTemplatePlaceholder.EVENT.name.lowercase(),
                EmailTemplatePlaceholder.DETAILS.name.lowercase())
        ),
        EmailTemplateKey.MATERIAL_DEMAND_ACCEPTED to EmailPlaceholders(
            optional = listOf(EmailTemplatePlaceholder.PROVIDER.name.lowercase(),
                EmailTemplatePlaceholder.EVENT.name.lowercase(),
                EmailTemplatePlaceholder.DETAILS.name.lowercase())
        ),
        EmailTemplateKey.MATERIAL_DEMAND_DECLINED to EmailPlaceholders(
            optional = listOf(EmailTemplatePlaceholder.PROVIDER.name.lowercase(),
                EmailTemplatePlaceholder.EVENT.name.lowercase(),
                EmailTemplatePlaceholder.DETAILS.name.lowercase())
        ),
        EmailTemplateKey.MATERIAL_DEMAND_WITHDRAWN to EmailPlaceholders(
            optional = listOf(EmailTemplatePlaceholder.SENDER.name.lowercase(),
                EmailTemplatePlaceholder.PROVIDER.name.lowercase(),
                EmailTemplatePlaceholder.EVENT.name.lowercase(),
                EmailTemplatePlaceholder.DETAILS.name.lowercase())
        ),
        EmailTemplateKey.MATERIAL_REQUEST_DECIDED_BY_ORGANIZER to EmailPlaceholders(
            optional = listOf(EmailTemplatePlaceholder.SENDER.name.lowercase(),
                EmailTemplatePlaceholder.PROVIDER.name.lowercase(),
                EmailTemplatePlaceholder.EVENT.name.lowercase(),
                EmailTemplatePlaceholder.DETAILS.name.lowercase())
        ),
        EmailTemplateKey.MATERIAL_PROVIDER_CLAIM to EmailPlaceholders(
            required = listOf(EmailTemplatePlaceholder.LINK.name.lowercase()),
            optional = listOf(EmailTemplatePlaceholder.RECIPIENT.name.lowercase(),
                EmailTemplatePlaceholder.SENDER.name.lowercase(),
                EmailTemplatePlaceholder.PROVIDER.name.lowercase(),
                EmailTemplatePlaceholder.EVENT.name.lowercase())
        ),
        EmailTemplateKey.PARTICIPANT_ACCOUNT_LINK to EmailPlaceholders(
            required = listOf(EmailTemplatePlaceholder.LINK.name.lowercase()),
            optional = listOf(EmailTemplatePlaceholder.RECIPIENT.name.lowercase(),
                EmailTemplatePlaceholder.CLUB.name.lowercase())
        )
    )

}