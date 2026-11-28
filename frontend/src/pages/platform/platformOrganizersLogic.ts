import type {CreateOrganizerRequest, EmailLanguage, OrganizerOverviewDto} from '@api/types.gen.ts'

/**
 * Reine Regeln von „Plattform › Ausrichter“ (ADR-0127): Kurzadresse vorschlagen und prüfen, Zustand der
 * Leitung, Anfrage zum Anlegen, Fehlermeldungen.
 */

/** Dieselbe Regel wie der Server (`organizerShortNamePattern`, Check der Tabelle). */
const SHORT_NAME = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/

export const isValidShortName = (value: string): boolean =>
    value.length <= 60 && SHORT_NAME.test(value)

/** Vorschlag für die Kurzadresse aus dem Namen („Kieler Ruderclub e. V.“ → `kieler-ruderclub-e-v`). */
export const suggestShortName = (name: string): string =>
    name
        .toLowerCase()
        .replace(/ä/g, 'ae')
        .replace(/ö/g, 'oe')
        .replace(/ü/g, 'ue')
        .replace(/ß/g, 'ss')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60)
        .replace(/-+$/g, '')

/** Wer leitet den Ausrichter? Ein Satz je Zustand. */
export type LeadState = 'lead' | 'invited' | 'none'

export const leadState = (
    organizer: Pick<OrganizerOverviewDto, 'leads' | 'pendingLeadInvitations'>,
): LeadState =>
    organizer.leads.length > 0 ? 'lead' : organizer.pendingLeadInvitations > 0 ? 'invited' : 'none'

export type LeadMode = 'later' | 'account' | 'invite'

export type CreateOrganizerForm = {
    name: string
    shortName: string
    leadMode: LeadMode
    leadUserId?: string
    invite: {email: string; firstname: string; lastname: string}
    /** Start als Kopie der Vorlagen dieses Ausrichters; leer = ohne Vorlagen. */
    copyFrom?: string
}

/** Kann der Dialog absenden? */
export const createFormReady = (form: CreateOrganizerForm): boolean => {
    if (form.name.trim() === '' || !isValidShortName(form.shortName.trim())) return false
    switch (form.leadMode) {
        case 'later':
            return true
        case 'account':
            return Boolean(form.leadUserId)
        case 'invite':
            return (
                form.invite.email.trim() !== '' &&
                form.invite.firstname.trim() !== '' &&
                form.invite.lastname.trim() !== ''
            )
    }
}

export const createOrganizerRequest = (
    form: CreateOrganizerForm,
    language: EmailLanguage,
    callbackUrl: string,
): CreateOrganizerRequest => ({
    name: form.name.trim(),
    shortName: form.shortName.trim(),
    copyFrom: form.copyFrom || undefined,
    leadUserId: form.leadMode === 'account' ? form.leadUserId : undefined,
    leadInvitation:
        form.leadMode === 'invite'
            ? {
                  email: form.invite.email.trim(),
                  firstname: form.invite.firstname.trim(),
                  lastname: form.invite.lastname.trim(),
                  language,
                  callbackUrl,
              }
            : undefined,
})

export type OrganizerErrorKey =
    | 'platform.organizers.error.shortNameTaken'
    | 'platform.organizers.error.emailInUse'
    | 'platform.organizers.error.forbidden'
    | 'platform.organizers.error.unexpected'

export const organizerErrorKey = (
    status: number | undefined,
    errorCode?: string,
): OrganizerErrorKey => {
    if (errorCode === 'ORGANIZER_SHORT_NAME_TAKEN')
        return 'platform.organizers.error.shortNameTaken'
    if (errorCode === 'EMAIL_IN_USE') return 'platform.organizers.error.emailInUse'
    if (status === 403) return 'platform.organizers.error.forbidden'
    return 'platform.organizers.error.unexpected'
}
