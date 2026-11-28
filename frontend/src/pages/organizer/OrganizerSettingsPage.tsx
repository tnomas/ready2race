import {ReactNode, useState} from 'react'
import {Stack} from '@mui/material'
import {useTranslation} from 'react-i18next'
import type {OrganizerDto} from '@api/types.gen.ts'
import {PageHeader, SettingGroup, SettingRow, SettingStatus, TextLink} from '@components/ui'
import {useUser} from '@contexts/user/UserContext.ts'
import {updateTemplateGlobal} from '@authorization/privileges.ts'
import {CommitTextField} from '@components/event/settings/CommitTextField.tsx'
import {
    OrganizerField,
    organizerEntryPath,
    organizerFieldProblem,
    organizerFormOf,
} from './organizerSettingsLogic.ts'
import {writeOrganizerField} from './organizerWrite.ts'
import {CurrentOrganizer, ReadOnlyNote} from './CurrentOrganizer.tsx'

/**
 * Stammdaten und Absender des Ausrichters (ADR-0126, ADR-0131): Name, Kurzadresse der
 * Einstiegsseite, Absendername und Antwortadresse der Mails. Lesen mit READ TEMPLATE, Ändern mit
 * UPDATE TEMPLATE beim Ausrichter – wie der Server. Jedes Feld speichert für sich beim Verlassen
 * über `writeOrganizerField`.
 */
const OrganizerSettingsPage = () => {
    const {t} = useTranslation()
    const user = useUser()
    const canWrite = user.loggedIn && user.checkPrivilege(updateTemplateGlobal)

    return (
        <CurrentOrganizer>
            {(organizer, reload) => (
                <Stack spacing={3} sx={{maxWidth: 880}}>
                    <PageHeader title={t('organizer.area.master')} subtitle={organizer.name} />
                    {!canWrite && <ReadOnlyNote />}
                    <SettingGroup title={t('organizer.settings.master.title')}>
                        <FieldRow
                            field={'name'}
                            organizer={organizer}
                            canWrite={canWrite}
                            onSaved={reload}
                            label={t('organizer.settings.name.label')}
                            effect={t('organizer.settings.name.effect')}
                            affects={[t('organizer.settings.affects.entryPage')]}
                        />
                        <FieldRow
                            field={'shortName'}
                            organizer={organizer}
                            canWrite={canWrite}
                            onSaved={reload}
                            label={t('organizer.settings.shortName.label')}
                            effect={t('organizer.settings.shortName.effect')}
                            affects={[t('organizer.settings.affects.entryPage')]}>
                            <TextLink to={'/o/$slug'} params={{slug: organizer.shortName}}>
                                {`${window.location.origin}${organizerEntryPath(organizer.shortName)}`}
                            </TextLink>
                        </FieldRow>
                    </SettingGroup>
                    <SettingGroup title={t('organizer.settings.sender.title')}>
                        <FieldRow
                            field={'mailSenderName'}
                            organizer={organizer}
                            canWrite={canWrite}
                            onSaved={reload}
                            label={t('organizer.settings.senderName.label')}
                            effect={t('organizer.settings.senderName.effect')}
                            affects={[t('organizer.settings.affects.mails')]}
                        />
                        <FieldRow
                            field={'mailReplyTo'}
                            organizer={organizer}
                            canWrite={canWrite}
                            onSaved={reload}
                            label={t('organizer.settings.replyTo.label')}
                            effect={t('organizer.settings.replyTo.effect')}
                            affects={[t('organizer.settings.affects.mails')]}
                        />
                    </SettingGroup>
                </Stack>
            )}
        </CurrentOrganizer>
    )
}

type FieldRowProps = {
    field: OrganizerField
    organizer: OrganizerDto
    canWrite: boolean
    onSaved: () => void
    label: string
    effect: string
    affects: readonly string[]
    children?: ReactNode
}

/**
 * Ein Feld der Stammdaten mit dem einen Speicherverhalten (Verlassen oder Enter schreibt, Esc
 * verwirft). Der Server nimmt die Stammdaten als Ganzes; hinaus geht der frisch gelesene Stand mit
 * genau diesem Feld geändert. Eine abgelehnte Eingabe bleibt stehen, die Zeile nennt den Grund.
 */
const FieldRow = ({
    field,
    organizer,
    canWrite,
    onSaved,
    label,
    effect,
    affects,
    children,
}: FieldRowProps) => {
    const {t} = useTranslation()
    const [status, setStatus] = useState<SettingStatus>('idle')
    const [reason, setReason] = useState<string | null>(null)

    const stored = organizerFormOf(organizer)[field]
    const required = field === 'name' || field === 'shortName'
    const inheritable = field === 'mailSenderName' || field === 'mailReplyTo'
    const empty = t('organizer.settings.installationDefault')
    const shown = stored === '' ? empty : stored

    const fail = (text: string) => {
        setStatus('error')
        setReason(text)
    }

    const commit = async (value: string) => {
        const problem = organizerFieldProblem(field, value)
        if (problem === 'nameRequired') return fail(t('settings.row.required'))
        if (problem === 'shortNameInvalid') return fail(t('organizer.settings.shortName.invalid'))
        setStatus('saving')
        // Frisch gelesen und nacheinander geschrieben: ein zweites Feld kurz nach dem ersten setzt
        // es nicht mit dem Ladestand der Seite zurück (`writeOrganizerField`).
        const result = await writeOrganizerField(organizer.id, field, value)
        if (!result.ok) {
            const error = result.error
            const taken =
                typeof error === 'object' &&
                error !== null &&
                (error as {errorCode?: unknown}).errorCode === 'ORGANIZER_SHORT_NAME_TAKEN'
            return fail(
                t(taken ? 'organizer.settings.shortNameTaken' : 'organizer.settings.saveFailed'),
            )
        }
        setStatus('saved')
        setReason(null)
        onSaved()
    }

    return (
        <SettingRow
            label={label}
            effect={effect}
            affects={affects}
            stacked
            status={status}
            errorText={
                reason ? `${reason} ${t('settings.row.lastSaved', {value: shown})}` : undefined
            }
            value={shown}
            control={
                canWrite ? (
                    <CommitTextField
                        stored={stored}
                        onCommit={value => void commit(value)}
                        status={status}
                        ariaLabel={label}
                        placeholder={inheritable ? empty : undefined}
                        required={required}
                        sx={{width: {xs: '100%', sm: 360}}}
                    />
                ) : undefined
            }>
            {children}
        </SettingRow>
    )
}

export default OrganizerSettingsPage
