package de.lambda9.ready2race.backend.app.organizer.control

import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.DSLContext
import java.util.UUID

/**
 * Ein neuer Ausrichter als Kopie der Vorlagen und Kataloge eines bestehenden (Festlegung 5, ADR-0127).
 *
 * Kopiert werden die flachen Kataloge, die Dokument- und Urkundenvorlagen samt Dateien und Platzhaltern, die
 * Mailvorlagen und die Vorgaben des Ausrichters (Bankverbindung, Kontakt, Vorlagen-Zuordnung). Jede Zeile
 * bekommt eine neue Kennung; Fremdschlüssel innerhalb der Kopie zeigen über die Zuordnungstabelle
 * `organizer_copy_map` (alt → neu, nur in dieser Transaktion) auf die Kopien, nie auf das Original.
 *
 * Nicht kopiert: Wettkampf- und Ablauf-Vorlagen (ein Baum aus Eigenschaften, Gebühren-, Teilnehmer- und
 * Materialzuordnungen, Runden und Setzungen – eigener Schritt), eigene Rollen (Vergaberegeln, Grundlinie der
 * Jobs), Erscheinungsbild und Absender (Auftritt des neuen Ausrichters), Veranstaltungen, Rechnungen und
 * Rechnungszähler, Team und Einladungen.
 */
object OrganizerTemplateCopy {

    private sealed interface Rows {
        /** Zeilen des Ausrichters, wahlweise weiter eingeschränkt (SQL über den Alias `s`). */
        data class OfOrganizer(val extra: String? = null) : Rows

        /** Kindzeilen kopierter Zeilen: [column] zeigt auf eine Zeile von [parent]. */
        data class OfCopied(val column: String, val parent: String) : Rows
    }

    private data class Spec(
        val table: String,
        val rows: Rows,
        /** Eigene Kennung, die neu vergeben wird; `null` bei Tabellen ohne eigene Kennung. */
        val key: String? = "id",
        /** Spalte → kopierte Tabelle, auf deren Kopie sie zeigen soll. */
        val remap: Map<String, String> = emptyMap(),
    )

    private val organizerRows = Rows.OfOrganizer()

    /** In Abhängigkeitsreihenfolge: Eltern vor Kindern und Vorgaben. */
    private val specs = listOf(
        Spec("competition_category", organizerRows),
        Spec("named_participant", organizerRows),
        Spec("fee", organizerRows),
        Spec("event_document_type", organizerRows),
        Spec("participant_requirement", organizerRows),
        Spec("rating_category", organizerRows),
        Spec("work_type", organizerRows),
        Spec("pace_reference", organizerRows),
        Spec("bank_account", organizerRows),
        Spec("contact_information", organizerRows),
        Spec("startlist_export_config", organizerRows),
        Spec("match_result_import_config", organizerRows),
        Spec("document_template", organizerRows),
        Spec("document_template_data", Rows.OfCopied("template", "document_template"), key = null, remap = mapOf("template" to "document_template")),
        Spec("document_template_usage", organizerRows, key = null, remap = mapOf("template" to "document_template")),
        Spec("gap_document_template", organizerRows),
        Spec("gap_document_template_data", Rows.OfCopied("template", "gap_document_template"), key = null, remap = mapOf("template" to "gap_document_template")),
        Spec("gap_document_template_font", Rows.OfCopied("template", "gap_document_template"), key = null, remap = mapOf("template" to "gap_document_template")),
        Spec("gap_document_placeholder", Rows.OfCopied("template", "gap_document_template"), remap = mapOf("template" to "gap_document_template")),
        Spec("gap_document_template_usage", organizerRows, key = null, remap = mapOf("template" to "gap_document_template")),
        Spec("payee_bank_account", Rows.OfOrganizer("s.event is null"), key = null, remap = mapOf("bank_account" to "bank_account")),
        Spec("contact_information_usage", Rows.OfOrganizer("s.event is null"), key = null, remap = mapOf("contact_information" to "contact_information")),
        Spec("email_individual_template", organizerRows, key = null),
    )

    /** Kopiert alles aus [from] nach [to]; Ergebnis: Tabelle → Zahl der kopierten Zeilen. */
    fun copy(from: UUID, to: UUID): JIO<Map<String, Int>> = Jooq.query {
        execute("create temp table if not exists organizer_copy_map (tbl text not null, old uuid not null, new uuid not null) on commit drop")
        execute("delete from organizer_copy_map")
        specs.associate { it.table to copyTable(it, from, to) }
    }

    private fun DSLContext.copyTable(spec: Spec, from: UUID, to: UUID): Int {
        val columns = fetch(
            "select column_name from information_schema.columns where table_schema = current_schema() and table_name = ? order by ordinal_position",
            spec.table,
        ).map { it.get(0, String::class.java) }
        check(columns.isNotEmpty()) { "Tabelle ${spec.table} unbekannt" }

        val (where, binds) = when (val rows = spec.rows) {
            is Rows.OfOrganizer -> ("s.organizer = ?" + (rows.extra?.let { " and $it" } ?: "")) to listOf<Any>(from)
            is Rows.OfCopied -> "s.${rows.column} in (select old from organizer_copy_map where tbl = '${rows.parent}')" to emptyList()
        }

        if (spec.key != null) {
            execute(
                "insert into organizer_copy_map (tbl, old, new) select '${spec.table}', s.${spec.key}, gen_random_uuid() from ${spec.table} s where $where",
                *binds.toTypedArray(),
            )
        }

        val expressions = columns.map { column ->
            when {
                column == spec.key -> "k.new"
                column == "organizer" -> "?::uuid"
                column in spec.remap ->
                    "(select m.new from organizer_copy_map m where m.tbl = '${spec.remap.getValue(column)}' and m.old = s.$column)"
                else -> "s.$column"
            }
        }
        val organizerBinds = if ("organizer" in columns) listOf<Any>(to) else emptyList()
        val join = if (spec.key != null) " join organizer_copy_map k on k.tbl = '${spec.table}' and k.old = s.${spec.key}" else ""
        return execute(
            "insert into ${spec.table} (${columns.joinToString()}) select ${expressions.joinToString()} from ${spec.table} s$join where $where",
            *(organizerBinds + binds).toTypedArray(),
        )
    }
}
