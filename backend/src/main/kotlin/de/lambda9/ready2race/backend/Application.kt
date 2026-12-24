package de.lambda9.ready2race.backend

import de.lambda9.ready2race.backend.app.Env
import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.appuser.boundary.AppUserService
import de.lambda9.ready2race.backend.app.material.boundary.MaterialProviderClaimService
import de.lambda9.ready2race.backend.app.participantLink.boundary.ParticipantLinkService
import de.lambda9.ready2race.backend.app.auth.boundary.AuthService
import de.lambda9.ready2race.backend.app.captcha.boundary.CaptchaService
import de.lambda9.ready2race.backend.app.certificate.boundary.CertificateService
import de.lambda9.ready2race.backend.app.certificate.entity.CertificateJobError
import de.lambda9.ready2race.backend.app.email.boundary.EmailJob
import de.lambda9.ready2race.backend.app.email.boundary.EmailService
import de.lambda9.ready2race.backend.app.invoice.boundary.InvoiceService
import de.lambda9.ready2race.backend.app.invoice.entity.ProduceInvoiceError
import de.lambda9.ready2race.backend.app.raceclocker.boundary.RaceClockerPollService
import de.lambda9.ready2race.backend.app.timing.boundary.TimingSequenceService
import de.lambda9.ready2race.backend.app.webDAV.boundary.WebDAVExportService
import de.lambda9.ready2race.backend.app.webDAV.boundary.WebDAVService
import de.lambda9.ready2race.backend.app.webDAV.boundary.WebDAVImportService
import de.lambda9.ready2race.backend.app.webDAV.entity.WebDAVError
import de.lambda9.ready2race.backend.config.Config.Companion.parseConfig
import de.lambda9.ready2race.backend.database.initializeDatabase
import de.lambda9.ready2race.backend.database.migrateDatabase
import de.lambda9.ready2race.backend.plugins.*
import de.lambda9.ready2race.backend.schedule.DynamicIntervalJobState
import de.lambda9.ready2race.backend.schedule.Scheduler
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.orDie
import de.lambda9.tailwind.core.extensions.kio.recoverDefault
import de.lambda9.tailwind.jooq.transact
import io.github.cdimascio.dotenv.dotenv
import io.github.oshai.kotlinlogging.KotlinLogging
import io.ktor.server.application.*
import io.ktor.server.engine.*
import io.ktor.server.netty.*
import kotlinx.coroutines.*
import kotlin.time.Duration.Companion.hours
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Duration.Companion.seconds

private val logger = KotlinLogging.logger {}

fun main(args: Array<String>): Unit = runBlocking {
    // Ohne Datei lesen wir die Konfiguration allein aus der Umgebung - so läuft der Container,
    // der seine Werte über docker compose bekommt und keine .env im Image mitführt.
    val config = dotenv {
        filename = args.getOrNull(0) ?: ".env"
        ignoreIfMissing = true
    }.parseConfig()
    // Vor dem Verbindungspool: der Postgres-Treiber übernimmt die JVM-Zone als Sitzungszeitzone.
    AppZone.install(config.timezone)
    val (env, _) = Env.create(config)

    // Der issue/94-Merge bringt Migrationen mit älteren Versionsnummern als bereits angewendete —
    // ohne outOfOrder schlägt der Start auf bestehenden Datenbanken fehl.
    migrateDatabase(config)

    initializeDatabase(env)
    scheduleJobs(env)

    embeddedServer(Netty, port = config.http.port, host = config.http.host, module = { module(env) })
        .start(wait = true)
}

fun Application.module(env: JEnv) {
    configureKIO(env)
    configureHTTP(env.env.config.mode)
    configureSerialization()
    configureSessions()
    configureRequests(env.env.config.trustedProxyHops)
    configureResponses()
    configureSockets(env)
    configureRouting(env.env.config, env)
    configureStaticFiles(env.env.config.staticFilesPath)
}

/**
 * Aufräumjobs laufen alle paar Minuten; eine INFO-Zeile „0 … deleted" je Lauf begräbt echte
 * Meldungen. Gelöschtes kommt auf INFO, ein leerer Lauf nur auf DEBUG.
 */
private fun logDeleted(what: String, count: Int) {
    if (count > 0) {
        logger.info { "${what.count(count)} deleted" }
    } else {
        logger.debug { "${what.count(count)} deleted" }
    }
}

private fun CoroutineScope.scheduleJobs(env: JEnv) = with(Scheduler(env)) {
    launch(Dispatchers.IO) {
        supervisorScope {
            logger.info { "Scheduling jobs ..." }

            scheduleDynamic("Send next email", 10.seconds) {
                EmailService.sendNext()
                    .map { EmailJob.sent() }
                    .recoverDefault { error -> EmailJob.stateFor(error) }
            }

            scheduleDynamic("Produce next invoice", 5.minutes) {
                InvoiceService.produceNextRegistrationInvoice()
                    .map { DynamicIntervalJobState.Processed }
                    .recoverDefault { error ->
                        when (error) {
                            is ProduceInvoiceError.MissingRecipient, ProduceInvoiceError.NoPositions -> DynamicIntervalJobState.Processed
                            ProduceInvoiceError.NoOpenJobs -> DynamicIntervalJobState.Empty
                        }
                    }
            }

            scheduleDynamic("Send next certificate of participation", 5.minutes, defectDelay = 1.hours) {
                CertificateService.sendNextCertificateOfParticipation()
                    .map { DynamicIntervalJobState.Processed }
                    .recoverDefault { error ->
                        when (error) {
                            is CertificateJobError.MissingParticipantEmail -> {
                                logger.warn { "Skipping sending of certificate of participation: No email address for participant '${error.participant}'" }
                                DynamicIntervalJobState.Processed
                            }
                            is CertificateJobError.MissingTemplate -> {
                                logger.error { "Sending of certificate of participation failed: no template assigned" }
                                DynamicIntervalJobState.Defect
                            }
                            CertificateJobError.NoOpenJobs -> DynamicIntervalJobState.Empty
                            is CertificateJobError.NoResults -> {
                                logger.warn { "Skipping sending of certificate of participation: No results for participant '${error.participantId}'" }
                                DynamicIntervalJobState.Processed
                            }
                        }
                    }
            }

            // Versandte Mails tragen Tokens im Klartext (Reset-, Einladungs-, Zugangslinks) und bei
            // Meldebestätigungen alle Ausschreibungs-PDFs als Anhang - sie bleiben nur ihre
            // Haltefrist (keep_after_sending) lang liegen.
            scheduleFixed("Delete sent emails", 1.hours) {
                EmailService.deleteSent().map {
                    logDeleted("sent email", it)
                }
            }

            scheduleDynamic("Export next file to WebDAV Server", 10.seconds) {
                WebDAVExportService.exportNext(env)
                    .map { DynamicIntervalJobState.Processed }
                    .recoverDefault { error ->
                        when (error) {
                            // Ohne WebDAV in der Konfiguration gibt es nichts zu exportieren: kein Fehler.
                            WebDAVError.ConfigIncomplete -> DynamicIntervalJobState.Disabled("WebDAV is not configured")
                            WebDAVError.ConfigUnparsable -> DynamicIntervalJobState.Fatal("WebDAV config could not be parsed")
                            WebDAVError.NoFilesToExport -> DynamicIntervalJobState.Empty
                            is WebDAVError.CannotMakeFolder -> {
                                logger.warn { error.message }
                                DynamicIntervalJobState.Processed
                            }

                            is WebDAVError.FileNotFound -> {
                                logger.warn { "Error on exporting file. ExportId: ${error.exportId}; ReferencedFileId: ${error.referenceId}" }
                                DynamicIntervalJobState.Processed
                            }

                            is WebDAVError.CannotTransferFile -> {
                                logger.warn { "Third party error on WebDAV Export ${error.exportId}: ${error.errorMsg}" }
                                DynamicIntervalJobState.Processed
                            }

                            is WebDAVError.Unexpected -> {
                                logger.warn { "An unexpected error has occurred on export" }
                                DynamicIntervalJobState.Processed
                            }
                        }
                    }
            }

            scheduleDynamic("Import next file from WebDAV Server", 10.seconds) {
                WebDAVImportService.importNext(env)
            }

            // Start sequences fire on the server's clock, so this has to tick at least as fast as
            // the resolution boards render (one second).
            //
            // `transact` here rather than inside the service for two reasons: it makes one whole run
            // atomic (an entry's mark, assignment and status flip either all land or none do, and a
            // crashed run is simply redone on the next tick), and it gives us a commit boundary to
            // hang the broadcasts off. The scheduler runs outside `respondKIO`, so `AfterCommit` has
            // no buffer installed and would fire effects mid-transaction; broadcasting from `map` -
            // which only runs once `transact` committed - reproduces the after-commit guarantee.
            //
            // defectDelay: Nach einem Defekt (etwa einer abgerissenen Datenbankverbindung) darf
            // dieser Takt nicht die Vorgabe von einer Minute schweigen - in der Zeit stünden alle
            // Countdowns am Start still, während die Boards weiterzählen. Zwei Sekunden geben dem
            // Verbindungspool Luft und halten den nächsten Start trotzdem im Fenster.
            scheduleDynamic("Fire due start sequence entries", 1.seconds, defectDelay = 2.seconds) {
                // Je Sequenz eine eigene Transaktion: ein Defekt in einer Sequenz hält die
                // Startsequenzen der übrigen Veranstaltungen nicht mehr an.
                KIO.effect { TimingSequenceService.fireDueEntriesIsolated(env) }.orDie()
                    .map { result ->
                        TimingSequenceService.broadcastFireResult(result)
                        if (result.fired.isEmpty() && result.changedSequences.isEmpty()) {
                            DynamicIntervalJobState.Empty
                        } else {
                            DynamicIntervalJobState.Processed
                        }
                    }
            }

            // Herzschlag im Sekundentakt, der je Veranstaltung entscheidet, ob ihr eingestellter
            // Takt fällig ist (RaceClockerPollService). Ohne eine Veranstaltung mit eingeschalteter
            // Automatik meldet er Empty und schläft 30 s - der Normalzustand außerhalb einer Regatta.
            scheduleDynamic(
                "Pull RaceClocker results",
                emptyDelay = 30.seconds,
                processedDelay = 1.seconds,
                defectDelay = 30.seconds,
            ) {
                RaceClockerPollService.pollTick(env)
            }

            scheduleFixed("Delete expired session tokens", 5.minutes) {
                AuthService.deleteExpiredTokens().map {
                    logDeleted("expired session", it)
                }
            }

            scheduleFixed("Delete expired user registrations", 1.hours) {
                AppUserService.deleteExpiredRegistrations().map {
                    logDeleted("expired registration", it)
                }
            }

            scheduleFixed("Delete expired user invitations", 1.hours) {
                AppUserService.deleteExpiredInvitations().map {
                    logDeleted("expired invitations", it)
                }
            }

            scheduleFixed("Delete expired participant link invitations", 1.hours) {
                ParticipantLinkService.deleteExpiredInvitations().map {
                    logDeleted("expired participant link invitations", it)
                }
            }

            scheduleFixed("Delete expired material provider claims", 1.hours) {
                MaterialProviderClaimService.deleteExpired().map {
                    logDeleted("expired material provider claims", it)
                }
            }

            scheduleFixed("Delete expired password resets", 1.hours) {
                AppUserService.deleteExpiredPasswordResets().map {
                    logDeleted("expired password resets", it)
                }
            }

            scheduleFixed("Delete expired captchas", 5.minutes) {
                CaptchaService.deleteExpired().map {
                    logDeleted("expired captchas", it)
                }
            }

            logger.info { "Scheduling done." }
        }
    }
}