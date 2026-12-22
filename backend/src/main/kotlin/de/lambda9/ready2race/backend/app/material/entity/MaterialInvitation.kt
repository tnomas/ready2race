package de.lambda9.ready2race.backend.app.material.entity

import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult

/**
 * Zustand der Einladung eines Anbieters an eine Veranstaltung (ADR-0142). `INVITED`: Der Ausrichter hat
 * eingeladen, der Anbieter noch nicht geantwortet. Erst `ACCEPTED` trägt Angebote, Entscheidungen und
 * Zuteilungen, und nur dann sehen Vereine die Angebote. `DECLINED` bleibt mit der Notiz des Anbieters
 * stehen; der Ausrichter kann erneut einladen oder ausladen.
 */
enum class MaterialInvitationStatus {
    INVITED,
    ACCEPTED,
    DECLINED;

    /** Zählt die Einladung für den Zugriff des Anbieters (OWN) an der Veranstaltung? */
    val open get() = this != DECLINED

    companion object {
        /** Die Zustände, in denen der Anbieter an der Veranstaltung mit OWN wirkt (`Access.applies`). */
        val OPEN = entries.filter { it.open }.map { it.name }
    }
}

/** Rumpf des Einladens: ein optionaler Text an den Anbieter. Der Rumpf darf fehlen. */
class MaterialInvitationRequest(
    val message: String?,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.Valid

    companion object {
        val example get() = MaterialInvitationRequest(message = "Wir brauchen Vierer für den Samstag.")
    }
}

/** Antwort des Anbieters auf die Einladung: annehmen oder ablehnen, mit einem Satz dazu. */
class MaterialInvitationResponseRequest(
    val accept: Boolean,
    val note: String?,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.Valid

    companion object {
        val example get() = MaterialInvitationResponseRequest(accept = false, note = "An dem Wochenende sind wir ausgebucht.")
    }
}
