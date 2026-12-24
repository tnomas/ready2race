package de.lambda9.ready2race.backend.app.material.control

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.material.entity.MaterialCategory
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamagePhotoDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageSeverity
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialForTeamDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferDemandRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferOrigin
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialTypeDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialTypeOwner
import de.lambda9.ready2race.backend.app.material.entity.MaterialTypeRequest
import de.lambda9.ready2race.backend.database.generated.tables.records.EffectiveMaterialForMatchTeamRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.MaterialDamageViewRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.MaterialItemRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.MaterialItemViewRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.MaterialOfferRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.MaterialProviderRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.MaterialTypeRecord
import de.lambda9.tailwind.core.KIO
import java.time.LocalDateTime
import java.util.UUID

fun MaterialProviderRequest.toRecord(userId: UUID): App<Nothing, MaterialProviderRecord> = KIO.ok(
    LocalDateTime.now().let { now ->
        MaterialProviderRecord(
            id = UUID.randomUUID(),
            name = name,
            contactName = contactName,
            contactEmail = contactEmail,
            contactPhone = contactPhone,
            note = note,
            createdAt = now,
            createdBy = userId,
            updatedAt = now,
            updatedBy = userId,
        )
    }
)

fun MaterialProviderRecord.toDto(): App<Nothing, MaterialProviderDto> = KIO.ok(
    MaterialProviderDto(
        id = id,
        name = name,
        contactName = contactName,
        contactEmail = contactEmail,
        contactPhone = contactPhone,
        note = note,
        unconfirmed = createdByOrganizer != null && confirmedAt == null,
    )
)

fun MaterialTypeRequest.toRecord(
    userId: UUID,
    ownerProvider: UUID? = null,
    ownerOrganizer: UUID? = null,
): App<Nothing, MaterialTypeRecord> = KIO.ok(
    LocalDateTime.now().let { now ->
        MaterialTypeRecord(
            id = UUID.randomUUID(),
            name = name.trim(),
            category = category.name,
            description = description,
            ownerProvider = ownerProvider,
            ownerOrganizer = ownerOrganizer,
            createdAt = now,
            createdBy = userId,
            updatedAt = now,
            updatedBy = userId,
        )
    }
)

fun MaterialTypeRecord.toDto(ownerName: String?, editable: Boolean): MaterialTypeDto =
    MaterialTypeDto(
        id = id,
        name = name,
        category = MaterialCategory.valueOf(category),
        description = description,
        owner = when {
            ownerProvider != null -> MaterialTypeOwner.PROVIDER
            ownerOrganizer != null -> MaterialTypeOwner.ORGANIZER
            else -> MaterialTypeOwner.PLATFORM
        },
        ownerName = ownerName,
        editable = editable,
    )

fun MaterialItemRequest.toRecord(providerId: UUID, userId: UUID): App<Nothing, MaterialItemRecord> = KIO.ok(
    LocalDateTime.now().let { now ->
        MaterialItemRecord(
            id = UUID.randomUUID(),
            materialProvider = providerId,
            materialType = materialType,
            number = number,
            label = label,
            note = note,
            status = status.name,
            createdAt = now,
            createdBy = userId,
            updatedAt = now,
            updatedBy = userId,
        )
    }
)

fun MaterialItemViewRecord.toDto(): App<Nothing, MaterialItemDto> = KIO.ok(
    MaterialItemDto(
        id = id!!,
        materialProvider = materialProvider!!,
        materialProviderName = materialProviderName!!,
        materialType = materialType!!,
        materialTypeName = materialTypeName!!,
        category = MaterialCategory.valueOf(category!!),
        number = number,
        label = label!!,
        note = note,
        status = MaterialItemStatus.valueOf(status!!),
        openDamages = openDamages!!,
    )
)

/** [photos] kommt separat aus [MaterialDamagePhotoRepo] - die Sicht führt keinen Multiset-Join. */
fun MaterialDamageViewRecord.toDto(photos: List<MaterialDamagePhotoDto>): MaterialDamageDto = MaterialDamageDto(
    id = id!!,
    materialItem = materialItem!!,
    itemLabel = itemLabel!!,
    itemNumber = itemNumber,
    materialTypeName = materialTypeName!!,
    reportedAt = reportedAt!!,
    reportedByName = reportedByName,
    description = description!!,
    severity = MaterialDamageSeverity.valueOf(severity!!),
    status = MaterialDamageStatus.valueOf(status!!),
    causedByRegistration = causedByRegistration,
    causedByTeam = causedByTeam,
    causedByClub = causedByClub,
    causedByCompetition = causedByCompetition,
    outOfServiceFrom = outOfServiceFrom,
    outOfServiceUntil = outOfServiceUntil,
    repairedAt = repairedAt,
    photos = photos,
)

fun MaterialOfferRequest.toRecord(eventId: UUID, providerId: UUID, userId: UUID): App<Nothing, MaterialOfferRecord> = KIO.ok(
    LocalDateTime.now().let { now ->
        MaterialOfferRecord(
            id = UUID.randomUUID(),
            event = eventId,
            materialProvider = providerId,
            materialType = materialType,
            priceText = priceText,
            pricePerDay = pricePerDay,
            plannedCount = plannedCount,
            changeoverMinutes = changeoverMinutes,
            status = MaterialOfferStatus.ACTIVE.name,
            origin = MaterialOfferOrigin.PROVIDER.name,
            createdAt = now,
            createdBy = userId,
            updatedAt = now,
            updatedBy = userId,
        )
    }
)

/**
 * Ein Bedarf des Ausrichters als Angebot im Zustand `PROPOSED` (ADR-0142): Die gewünschte Anzahl ist
 * zugleich die vorgeschlagene geplante Anzahl, die Wechselzeit die Vorgabe der Tabelle; Preis und
 * endgültige Zahlen legt der Anbieter mit der Zusage fest.
 */
fun MaterialOfferDemandRequest.toRecord(eventId: UUID, providerId: UUID, userId: UUID): MaterialOfferRecord =
    LocalDateTime.now().let { now ->
        MaterialOfferRecord(
            id = UUID.randomUUID(),
            event = eventId,
            materialProvider = providerId,
            materialType = materialType,
            priceText = null,
            plannedCount = count,
            changeoverMinutes = MaterialOfferDemandRequest.DEFAULT_CHANGEOVER_MINUTES,
            status = MaterialOfferStatus.PROPOSED.name,
            origin = MaterialOfferOrigin.ORGANIZER.name,
            requestedCount = count,
            organizerNote = note?.trim()?.takeIf { it.isNotEmpty() },
            createdAt = now,
            createdBy = userId,
            updatedAt = now,
            updatedBy = userId,
        )
    }

/** Eine Zeile der Sicht `effective_material_for_match_team` als Anzeige-DTO (Task 6.1). */
fun EffectiveMaterialForMatchTeamRecord.toMaterialForTeamDto(): MaterialForTeamDto =
    MaterialForTeamDto(
        number = number,
        label = label!!,
        category = MaterialCategory.valueOf(category!!),
        deviatesFromStartNumber = deviatesFromStartNumber == true,
    )
