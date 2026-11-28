package de.lambda9.ready2race.backend.app.webDAV.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.webDAV.entity.WebDAVError
import de.lambda9.ready2race.backend.app.webDAV.entity.WebDAVExportType
import de.lambda9.ready2race.backend.config.Config
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.KIO.Companion.unit
import io.github.oshai.kotlinlogging.KotlinLogging
import io.ktor.http.*
import kotlinx.coroutines.CancellationException
import java.text.Normalizer
import java.util.*

object WebDAVService {

    private val logger = KotlinLogging.logger {}

    /**
     * Ein Abruf beim WebDAV-Server, der ihn nicht erreicht (Verbindung abgelehnt, Zeitüberschreitung,
     * Name unbekannt), ist ein Zustand draußen, kein Defekt: `null` statt einer Ausnahme, die als 500
     * mit Stapel endete. Abbrüche der Koroutine laufen weiter.
     */
    suspend fun <T> reachServer(block: suspend () -> T): T? =
        try {
            block()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            logger.warn { "WebDAV server not reachable: ${e::class.simpleName}: ${e.message}" }
            null
        }

    /**
     * Umlaute lassen sich in Unicode auf zwei Arten schreiben: zusammengesetzt (NFC, „ü" als ein
     * Zeichen) oder zerlegt (NFD, „u" plus Trema). Beide sehen gleich aus, sind aber verschiedene
     * Bytefolgen — und für einen WebDAV-Server damit verschiedene Ordner. macOS erzeugt beim Anlegen
     * im Finder die zerlegte Form, praktisch alles andere die zusammengesetzte; ein aus dem Finder
     * kopierter Pfad in der `.env` lief deshalb in ein 409, obwohl der Ordner sichtbar existierte.
     *
     * Wir schicken darum immer NFC. Das ist die Form, die Server und Weboberflächen verwenden, und
     * sie ist unabhängig davon, auf welchem System die Konfiguration entstanden ist.
     */
    private fun String.toNfc(): String = Normalizer.normalize(this, Normalizer.Form.NFC)

    /**
     * @param asCollection Adressiert einen Ordner statt einer Datei und haengt einen abschliessenden
     *   Schraegstrich an. pCloud beantwortet ein MKCOL ohne diesen Schraegstrich mit 409, obwohl der
     *   uebergeordnete Ordner existiert; Nextcloud ist das gleichgueltig, und die Form mit Slash ist
     *   die, die RFC 4918 fuer Kollektionen vorsieht.
     */
    fun getUrl(
        webDAVConfig: Config.WebDAV,
        pathSegments: String,
        asCollection: Boolean = false,
    ): String {
        val layoutSegments = when (webDAVConfig.layout) {
            Config.WebDAV.Layout.NEXTCLOUD -> listOf("remote.php", "dav", "files", webDAVConfig.authUser)
            Config.WebDAV.Layout.PLAIN -> emptyList()
        }
        // Schutznetz unter der Request-Validierung: ein `..` verließe den Zielordner. Lieber ein
        // Defekt als eine Anfrage an den falschen Ort.
        require(pathSegments.split("/").none { it == ".." }) {
            "WebDAV path must not contain a '..' segment"
        }

        return URLBuilder(
            protocol = URLProtocol.createOrDefault(webDAVConfig.urlScheme),
            host = webDAVConfig.host,
            pathSegments = (listOfNotNull(
                webDAVConfig.path.takeIf { webDAVConfig.path != "" },
            ) + layoutSegments
                + (webDAVConfig.folderPath?.split("/")?.filter { it.isNotEmpty() } ?: emptyList())
                + pathSegments.split("/").filter { it.isNotEmpty() })
                .map { it.toNfc() },
        ).buildString() + if (asCollection) "/" else ""
    }

    /**
     * Entfernt das Nutzer-Segment des Nextcloud-Layouts (`remote.php/dav/files/<user>`) aus einer
     * gebauten Adresse. Für Meldungen, die den Klienten erreichen: Host und Pfad helfen beim
     * Suchen, der Anmeldename gehört nicht dorthin. Ohne dieses Segment (Plain-Layout) bleibt
     * die Adresse unverändert.
     */
    fun redactUserSegment(url: String): String =
        Regex("""/remote\.php/dav/files/[^/]+""").replaceFirst(url, "")

    fun buildBasicAuthHeader(webDAVConfig: Config.WebDAV): String {
        val credentials = "${webDAVConfig.authUser}:${webDAVConfig.authPassword}"
        val encoded = Base64.getEncoder().encodeToString(credentials.toByteArray())
        return "Basic $encoded"
    }


    val webDAVExportTypeDependencies = mapOf(
        WebDAVExportType.DB_PARTICIPANTS to listOf(WebDAVExportType.DB_USERS),
        WebDAVExportType.DB_BANK_ACCOUNTS to listOf(WebDAVExportType.DB_USERS),
        WebDAVExportType.DB_CONTACT_INFORMATION to listOf(WebDAVExportType.DB_USERS),
        WebDAVExportType.DB_EMAIL_INDIVIDUAL_TEMPLATES to listOf(WebDAVExportType.DB_USERS),
        WebDAVExportType.DB_EVENT_DOCUMENT_TYPES to listOf(WebDAVExportType.DB_USERS),
        WebDAVExportType.DB_MATCH_RESULT_IMPORT_CONFIGS to listOf(WebDAVExportType.DB_USERS),
        WebDAVExportType.DB_STARTLIST_EXPORT_CONFIGS to listOf(WebDAVExportType.DB_USERS),
        WebDAVExportType.DB_WORK_TYPES to listOf(WebDAVExportType.DB_USERS),
        WebDAVExportType.DB_PARTICIPANT_REQUIREMENTS to listOf(WebDAVExportType.DB_USERS),
        WebDAVExportType.DB_RATING_CATEGORIES to listOf(WebDAVExportType.DB_USERS),
        WebDAVExportType.DB_COMPETITION_CATEGORIES to listOf(WebDAVExportType.DB_USERS),
        WebDAVExportType.DB_FEES to listOf(WebDAVExportType.DB_USERS),
        WebDAVExportType.DB_NAMED_PARTICIPANTS to listOf(WebDAVExportType.DB_USERS),
        WebDAVExportType.DB_COMPETITION_SETUP_TEMPLATES to listOf(WebDAVExportType.DB_USERS),

        WebDAVExportType.DB_COMPETITION_TEMPLATES to listOf(
            WebDAVExportType.DB_USERS,
            WebDAVExportType.DB_COMPETITION_SETUP_TEMPLATES,
            WebDAVExportType.DB_COMPETITION_CATEGORIES,
            WebDAVExportType.DB_FEES,
            WebDAVExportType.DB_NAMED_PARTICIPANTS
        ),

        WebDAVExportType.DB_EVENT to listOf(
            WebDAVExportType.DB_USERS,
            WebDAVExportType.DB_CONTACT_INFORMATION,
            WebDAVExportType.DB_BANK_ACCOUNTS,
            WebDAVExportType.DB_PARTICIPANT_REQUIREMENTS,
        ),

        WebDAVExportType.DB_COMPETITION to listOf(
            WebDAVExportType.DB_USERS,
            WebDAVExportType.DB_EVENT,
            WebDAVExportType.DB_COMPETITION_CATEGORIES,
            WebDAVExportType.DB_FEES,
            WebDAVExportType.DB_NAMED_PARTICIPANTS
        )
    )

    // todo refactor this KIO to traverse
    fun checkRequestTypeDependencies(types: List<WebDAVExportType>): App<WebDAVError.MissingDependency, Unit> =
        KIO.comprehension {
            types.forEach { exportType ->
                webDAVExportTypeDependencies[exportType]?.forEach { requiredDependency ->
                    !KIO.failOn(!types.contains(requiredDependency)) {
                        WebDAVError.MissingDependency(
                            exportType,
                            requiredDependency
                        )
                    }
                }
            }
            unit
        }


    fun getWebDavDataJsonFileName(type: WebDAVExportType): String {
        return (when (type) {
            WebDAVExportType.DB_USERS -> "users"
            WebDAVExportType.DB_PARTICIPANTS -> "participants"
            WebDAVExportType.DB_BANK_ACCOUNTS -> "bank_accounts"
            WebDAVExportType.DB_CONTACT_INFORMATION -> "contact_information"
            WebDAVExportType.DB_EMAIL_INDIVIDUAL_TEMPLATES -> "email_individual_templates"
            WebDAVExportType.DB_EVENT_DOCUMENT_TYPES -> "event_document_types"
            WebDAVExportType.DB_MATCH_RESULT_IMPORT_CONFIGS -> "match_result_import_configs"
            WebDAVExportType.DB_STARTLIST_EXPORT_CONFIGS -> "startlist_export_configs"
            WebDAVExportType.DB_WORK_TYPES -> "work_types"
            WebDAVExportType.DB_PARTICIPANT_REQUIREMENTS -> "participant_requirements"
            WebDAVExportType.DB_RATING_CATEGORIES -> "rating_categories"
            WebDAVExportType.DB_COMPETITION_CATEGORIES -> "competition_categories"
            WebDAVExportType.DB_FEES -> "fees"
            WebDAVExportType.DB_NAMED_PARTICIPANTS -> "named_participants"
            WebDAVExportType.DB_COMPETITION_SETUP_TEMPLATES -> "competition_setup_templates"
            WebDAVExportType.DB_COMPETITION_TEMPLATES -> "competition_templates"
            WebDAVExportType.DB_EVENT -> "event"
            WebDAVExportType.DB_COMPETITION -> "competition"
            else -> ""
        }) + ".json"
    }


}