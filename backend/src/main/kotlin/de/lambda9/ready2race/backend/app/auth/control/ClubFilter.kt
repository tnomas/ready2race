package de.lambda9.ready2race.backend.app.auth.control

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import org.jooq.Condition
import org.jooq.Field
import org.jooq.impl.DSL
import java.util.UUID

/**
 * Der Vereinsfilter des eigenen Geltungsbereichs (OWN) an einer Stelle (ADR-0115, ADR-0119): Ein voller
 * Scope sieht alles, OWN nur den eigenen Verein, OWN **ohne** Verein nichts. Die Repos bauen ihre
 * Bedingung hieraus statt eigener `if (scope == OWN) X.eq(clubId)`-Vergleiche - die ließen bei einem Konto
 * ohne Verein `CLUB = null` stehen und verglichen je Stelle anders.
 */
sealed interface ClubFilter {

    data object All : ClubFilter
    data class Only(val club: UUID) : ClubFilter
    data object None : ClubFilter

    /** Bedingung auf die Vereinsspalte [field]. */
    fun on(field: Field<UUID?>): Condition = when (this) {
        All -> DSL.trueCondition()
        is Only -> field.eq(club)
        None -> DSL.falseCondition()
    }

    /** Darf ein Objekt des Vereins [club] gesehen bzw. bearbeitet werden? */
    fun admits(club: UUID?): Boolean = when (this) {
        All -> true
        is Only -> club == this.club
        None -> false
    }

    companion object {
        fun of(scope: Privilege.Scope, clubId: UUID?): ClubFilter =
            if (scope != Privilege.Scope.OWN) All else clubId?.let(::Only) ?: None
    }
}
