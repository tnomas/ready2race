package de.lambda9.ready2race.backend.app.material.entity

import java.util.UUID

data class MaterialProviderDto(
    val id: UUID,
    val name: String,
    val contactName: String?,
    val contactEmail: String?,
    val contactPhone: String?,
    val note: String?,
    /**
     * Von einem Ausrichter angelegt und vom Kontakt noch nicht übernommen (ADR-0142): Nur dieser Ausrichter
     * und die Betreiber sehen ihn. Betreiber führen ihn mit einem bestehenden Anbieter zusammen, wenn es
     * derselbe ist.
     */
    val unconfirmed: Boolean,
)
