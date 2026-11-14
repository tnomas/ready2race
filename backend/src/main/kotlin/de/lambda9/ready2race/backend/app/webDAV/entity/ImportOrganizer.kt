package de.lambda9.ready2race.backend.app.webDAV.entity

import com.fasterxml.jackson.databind.JsonNode
import com.fasterxml.jackson.databind.node.ArrayNode
import com.fasterxml.jackson.databind.node.NullNode
import com.fasterxml.jackson.databind.node.ObjectNode
import com.fasterxml.jackson.databind.node.TextNode
import java.util.UUID

/**
 * Ausrichter beim WebDAV-Import (ADR-0113): Importierte Zeilen gehören dem Ausrichter, in den
 * importiert wird, nicht dem der Quelle.
 *
 * Der Export trägt die Spalte `organizer` mit (jOOQ-JSON: `fields` + `records`). Die Kennung der
 * Quelle zu übernehmen hieße: Gibt es sie im Ziel nicht, scheitert der Fremdschlüssel, der Loader
 * verschluckt den Fehler und die Transaktion des Imports ist danach abgebrochen; gibt es sie, landen
 * die Daten bei einem fremden Ausrichter. Exporte von vor B1 haben die Spalte gar nicht; ohne sie
 * bekäme eine eigene Rolle NULL und verletzte `role_organizer_only_for_custom`.
 *
 * Deshalb schreibt der Import die Spalte jeder Zeile neu: den Zielausrichter, wo die Zeile einem
 * Ausrichter gehört ([owns]), sonst NULL (Job-Rollen, Zuordnungen je Veranstaltung). Woher der
 * Zielausrichter kommt, entscheidet der Aufrufer über `OrganizerContext`.
 */
object ImportOrganizer {

    private const val COLUMN = "organizer"

    /** Liest einen Wert der Zeile über den Spaltennamen. */
    fun interface Row {
        operator fun get(column: String): JsonNode?
    }

    fun assign(json: JsonNode, organizer: UUID, owns: (Row) -> Boolean = { true }): String {
        val root = json.deepCopy<JsonNode>() as? ObjectNode ?: return json.toString()
        val fields = root.get("fields") as? ArrayNode ?: return json.toString()
        val records = root.get("records") as? ArrayNode ?: return json.toString()

        val names = fields.map { it.get("name")?.asText() }.toMutableList()
        var index = names.indexOf(COLUMN)
        if (index < 0) {
            // Export von vor B1: Spalte anhängen, mit Schema/Tabelle und UUID-Typ wie die übrigen.
            val template = fields.firstOrNull() as? ObjectNode
            val uuidType = fields.firstOrNull { it.get("name")?.asText() == "id" }?.get("type")
            fields.addObject().apply {
                template?.get("schema")?.let { set<JsonNode>("schema", it) }
                template?.get("table")?.let { set<JsonNode>("table", it) }
                put("name", COLUMN)
                if (uuidType != null) set<JsonNode>("type", uuidType) else put("type", "UUID")
            }
            names.add(COLUMN)
            index = names.lastIndex
            records.forEach { (it as? ArrayNode)?.addNull() }
        }

        records.forEach { record ->
            when (record) {
                is ArrayNode -> {
                    val row = Row { column -> names.indexOf(column).takeIf { it >= 0 }?.let { record.get(it) } }
                    record.set(index, if (owns(row)) TextNode(organizer.toString()) else NullNode.instance)
                }

                is ObjectNode -> {
                    val row = Row { column -> record.get(column) }
                    record.set<JsonNode>(COLUMN, if (owns(row)) TextNode(organizer.toString()) else NullNode.instance)
                }

                else -> Unit
            }
        }
        return root.toString()
    }

    /** Zeile ohne Veranstaltung: der Standard des Ausrichters (Bankkonto, Kontakt). */
    val standardWithoutEvent: (Row) -> Boolean = { row -> row["event"].let { it == null || it.isNull } }

    /** Eigene Rollen gehören dem Ausrichter, Job-Rollen (static) der Plattform. */
    val customRole: (Row) -> Boolean = { row -> row["static"]?.asBoolean() != true }
}
