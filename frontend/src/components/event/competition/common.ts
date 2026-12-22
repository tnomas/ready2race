import {takeIfNotEmpty} from '@utils/ApiUtils.ts'
import {AutocompleteOption} from '@utils/types.ts'
import {
    CompetitionPropertiesDto,
    CompetitionPropertiesRequest,
    CompetitionSetupTemplateOverviewDto,
} from '@api/types.gen.ts'

export type CompetitionTab =
    | 'general'
    | 'registrations'
    | 'teams'
    | 'setup'
    | 'execution'
    | 'timing'
    | 'places'

export type CompetitionForm = {
    identifier: string
    name: string
    shortName: string
    checkInOutRequired: boolean
    description: string
    competitionCategory: AutocompleteOption
    namedParticipants: {
        namedParticipant: AutocompleteOption
        countMales: string
        countFemales: string
        countNonBinary: string
        countMixed: string
    }[]
    fees: {
        fee: AutocompleteOption
        required: boolean
        amount: string
        lateAmount: string
    }[]
    materialTypes: {
        materialType: AutocompleteOption
        count: string
    }[]
    setupTemplate: AutocompleteOption
    lateRegistrationAllowed: boolean
    ratingCategoryRequired: boolean
    challengeConfirmationImage: boolean
    challengeStartAt: string
    challengeEndAt: string
    distanceMeters: string
    paceReference: AutocompleteOption
}

export const competitionFormDefaultValues: CompetitionForm = {
    identifier: '',
    name: '',
    shortName: '',
    checkInOutRequired: true,
    description: '',
    competitionCategory: null,
    namedParticipants: [],
    fees: [],
    materialTypes: [],
    setupTemplate: null,
    lateRegistrationAllowed: false,
    ratingCategoryRequired: false,
    challengeConfirmationImage: false,
    challengeStartAt: '',
    challengeEndAt: '',
    distanceMeters: '',
    paceReference: null,
}

export function mapCompetitionFormToCompetitionPropertiesRequest(
    formData: CompetitionForm,
    isChallengeEvent: boolean,
): CompetitionPropertiesRequest {
    return {
        identifier: formData.identifier,
        name: formData.name,
        shortName: takeIfNotEmpty(formData.shortName),
        checkInOutRequired: formData.checkInOutRequired,
        description: takeIfNotEmpty(formData.description),
        competitionCategory: takeIfNotEmpty(formData.competitionCategory?.id),
        namedParticipants: formData.namedParticipants.map(value => ({
            namedParticipant: value.namedParticipant?.id ?? '',
            countMales: Number(value.countMales),
            countFemales: Number(value.countFemales),
            countNonBinary: Number(value.countNonBinary),
            countMixed: Number(value.countMixed),
        })),
        fees: formData.fees.map(value => ({
            fee: value.fee?.id ?? '',
            required: value.required,
            amount: value.amount.replace(',', '.'),
            lateAmount: takeIfNotEmpty(value.lateAmount.replace(',', '.')),
        })),
        materialTypes: formData.materialTypes.map(value => ({
            materialType: value.materialType?.id ?? '',
            count: Number(value.count),
        })),
        setupTemplate: !isChallengeEvent ? takeIfNotEmpty(formData.setupTemplate?.id) : undefined,
        lateRegistrationAllowed: formData.lateRegistrationAllowed,
        ratingCategoryRequired: formData.ratingCategoryRequired,
        // Das Zahlenfeld ist ein Textfeld; leer heißt „keine Angabe", sonst ginge die Meterzahl
        // als Zeichenkette an den Server.
        distanceMeters: formData.distanceMeters ? Number(formData.distanceMeters) : undefined,
        paceReference: takeIfNotEmpty(formData.paceReference?.id),
        challengeConfig: isChallengeEvent
            ? {
                  resultConfirmationImageRequired: formData.challengeConfirmationImage,
                  startAt: formData.challengeStartAt,
                  endAt: formData.challengeEndAt,
              }
            : undefined,
    }
}

export function mapCompetitionPropertiesToCompetitionForm(
    dto: CompetitionPropertiesDto,
    decimalPoint: string,
    setupTemplate?: CompetitionSetupTemplateOverviewDto,
): CompetitionForm {
    return {
        identifier: dto.identifier,
        name: dto.name,
        shortName: dto.shortName ?? '',
        checkInOutRequired: dto.checkInOutRequired,
        description: dto.description ?? '',
        competitionCategory: dto.competitionCategory
            ? {
                  id: dto.competitionCategory.id,
                  label: dto.competitionCategory.name,
              }
            : null,
        namedParticipants: dto.namedParticipants.map(value => ({
            namedParticipant: {id: value.id, label: value.name},
            countMales: value.countMales.toString(),
            countFemales: value.countFemales.toString(),
            countNonBinary: value.countNonBinary.toString(),
            countMixed: value.countMixed.toString(),
        })),
        fees: dto.fees.map(value => ({
            fee: {id: value.id, label: value.name},
            required: value.required,
            amount: value.amount.replace('.', decimalPoint),
            lateAmount: value.lateAmount?.replace('.', decimalPoint) ?? '',
        })),
        materialTypes: dto.materialTypes.map(value => ({
            materialType: {id: value.materialType, label: value.name},
            count: value.count.toString(),
        })),
        setupTemplate: setupTemplate
            ? {
                  id: setupTemplate.id,
                  label: setupTemplate.name,
              }
            : null,
        lateRegistrationAllowed: dto.lateRegistrationAllowed,
        ratingCategoryRequired: dto.ratingCategoryRequired,
        challengeConfirmationImage: dto.challengeConfig
            ? dto.challengeConfig.resultConfirmationImageRequired
            : false,
        challengeStartAt: dto.challengeConfig ? dto.challengeConfig.startAt : '',
        challengeEndAt: dto.challengeConfig ? dto.challengeConfig.endAt : '',
        distanceMeters: dto.distanceMeters?.toString() ?? '',
        paceReference: dto.paceReference
            ? {
                  id: dto.paceReference.id,
                  label: dto.paceReference.name,
              }
            : null,
    }
}

export function competitionLabelName(identifier: string, name: string) {
    return `${identifier} | ${name}`
}

/**
 * Eine Gebühr auf der Prüfseite des Wettkampf-Assistenten: „Meldegebühr · 15,00 €“, mit abweichendem
 * Nachmeldebetrag „… (bei Nachmeldung: 25,00 €)“. Die Formularwerte tragen je nach Sprache Komma
 * oder Punkt; ein nicht lesbarer Betrag bleibt stehen, wie er eingegeben wurde.
 */
export const feeReviewLine = (
    fee: {label: string | undefined; amount: string; lateAmount?: string},
    formatMoney: (amount: number) => string,
    asLate: (amount: string) => string,
): string => {
    const money = (raw: string): string => {
        const value = Number(raw.replace(',', '.'))
        return raw.trim() === '' || Number.isNaN(value) ? raw : formatMoney(value)
    }
    const late = (fee.lateAmount ?? '').trim()
    const line = [fee.label, money(fee.amount)].filter(Boolean).join(' · ')
    return late === '' || late === fee.amount.trim() ? line : `${line} (${asLate(money(late))})`
}
