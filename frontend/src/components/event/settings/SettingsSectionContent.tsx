import {ReactNode} from 'react'
import {Stack} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {
    ButtonLink,
    EmptyState,
    ErrorState,
    LoadingState,
    SettingAnchor,
    SettingSection,
} from '@components/ui'
import CheckSeverityPanel from '@components/event/liveDashboard/CheckSeverityPanel.tsx'
import MaterialSettingsPanel from '@components/material/MaterialSettingsPanel.tsx'
import {
    useEventMaterialProviders,
    useMaterialParty,
} from '@components/material/useEventMaterialProviders.ts'
import {actsForProvider} from '@components/material/materialPartiesLogic.ts'
import {settingsListLink} from '../../../pages/event/eventSettingsPageLogic.ts'
import {deviceSettingsApps, SettingsSectionId} from '../../../pages/event/eventApps.ts'
import EventAppsSection from './EventAppsSection.tsx'
import {EventSettingsProvider, EventSwitchSetting, SettingsEditable} from './EventSettingFields.tsx'
import {RaceOfficeSection} from './RaceOfficeSettings.tsx'
import {
    BasicsSection,
    ProvidersSection,
    PublicationSection,
    TeamSection,
} from './EventSetupSections.tsx'
import DeviceSettingsSection from './DeviceSettingsSection.tsx'
import {useSettingText} from './useSettingText.ts'

export type SectionView = {id: SettingsSectionId; editable: boolean; readOnlyNote: string}

/**
 * Der Inhalt eines Abschnitts der Einstellungsseite (Spec 4.2). Welche Abschnitte jemand sieht und
 * ob er sie ändern darf, entscheidet das App-Verzeichnis; hier steht nur, was in einem Abschnitt
 * liegt. Abschnitte, die Felder der Veranstaltung schreiben, laden sie frisch
 * (`EventSettingsProvider`) und schreiben über `writeEventSettings`.
 */
const SettingsSectionContent = ({eventId, section}: {eventId: string; section: SectionView}) => {
    const user = useUser()
    const ro = {readOnly: !section.editable, readOnlyNote: section.readOnlyNote}
    const withEvent = (body: ReactNode) => (
        <EventSettingsProvider eventId={eventId}>
            <SettingsEditable editable={section.editable}>{body}</SettingsEditable>
        </EventSettingsProvider>
    )
    switch (section.id) {
        case 'basics':
            return withEvent(<BasicsSection {...ro} />)
        case 'publication':
            return withEvent(<PublicationSection {...ro} />)
        case 'apps':
            return withEvent(<EventAppsSection {...ro} />)
        case 'providers':
            return <ProvidersSection editable={section.editable} />
        case 'team':
            return <TeamSection editable={section.editable} />
        case 'planning':
        case 'registrations':
        case 'raceDay':
        case 'results':
        case 'cash':
            return withEvent(
                <RaceOfficeSection
                    section={section.id}
                    editable={section.editable}
                    readOnlyNote={section.readOnlyNote}
                />,
            )
        case 'checks':
            return <ChecksSection eventId={eventId} {...ro} />
        case 'displays':
            return withEvent(<DisplaysSection {...ro} />)
        case 'offers':
            return <OffersSection eventId={eventId} readOnlyNote={section.readOnlyNote} />
        case 'device':
            return <DeviceSettingsSection eventId={eventId} apps={deviceSettingsApps(user)} />
    }
}

type ReadOnly = {readOnly: boolean; readOnlyNote: string}

const ChecksSection = ({eventId, readOnly, readOnlyNote}: {eventId: string} & ReadOnly) => {
    const {t} = useTranslation()
    return (
        <SettingSection
            title={t('settings.sections.checks')}
            description={t('settings.referee.checks.effect')}
            readOnly={readOnly}
            readOnlyNote={readOnlyNote}>
            <SettingAnchor settingId={'checks.severity'}>
                <CheckSeverityPanel eventId={eventId} editable={!readOnly} />
            </SettingAnchor>
        </SettingSection>
    )
}

const DisplaysSection = ({readOnly, readOnlyNote}: ReadOnly) => {
    const {t} = useTranslation()
    const text = useSettingText()
    return (
        <SettingSection
            title={t('settings.sections.displays')}
            readOnly={readOnly}
            readOnlyNote={readOnlyNote}>
            <EventSwitchSetting
                field={'showBreaksOnPublicBoards'}
                {...text('displays.showBreaks')}
                affects={[t('settings.affects.athleteBoard'), t('settings.affects.boards')]}
            />
        </SettingSection>
    )
}

/**
 * „Bedarf und Angebote“ (ADR-0142): der Ausrichter sieht je Anbieter seiner Veranstaltung eine Liste,
 * ein Anbieter-Konto die eigene. Wer was tut, steht als Satz oben.
 */
const OffersSection = ({eventId, readOnlyNote}: {eventId: string; readOnlyNote: string}) => {
    const {t} = useTranslation()
    const party = useMaterialParty()
    const {providers, error, reload} = useEventMaterialProviders(eventId)
    const shown =
        party.ownProviderId !== undefined
            ? providers?.filter(p => p.materialProvider === party.ownProviderId)
            : providers
    const actsForAny = (shown ?? []).some(p =>
        actsForProvider(party, p.materialProvider, p.managedByOrganizer),
    )
    return (
        <SettingSection
            title={t('settings.sections.offers')}
            description={t('settings.material.roles')}
            readOnly={shown !== undefined && shown.length > 0 && !actsForAny && !party.managesEvent}
            readOnlyNote={readOnlyNote}>
            <SettingAnchor settingId={'offers.offers'}>
                {error && !providers ? (
                    <ErrorState
                        dense
                        message={t('common.load.error.multiple.short', {
                            entity: t('material.provider.providers'),
                        })}
                        onRetry={reload}
                    />
                ) : shown === undefined ? (
                    <LoadingState variant={'inline'} />
                ) : shown.length === 0 ? (
                    <EmptyState
                        dense
                        title={t('material.parties.noProvider.title')}
                        description={t('material.parties.noProvider.description')}
                        action={
                            party.managesEvent && (
                                <ButtonLink
                                    {...settingsListLink(eventId, 'providers')}
                                    variant={'contained'}>
                                    {t('event.material.invite')}
                                </ButtonLink>
                            )
                        }
                    />
                ) : (
                    <Stack spacing={4} sx={{py: 2}}>
                        {shown.map(provider => (
                            <MaterialSettingsPanel
                                key={provider.materialProvider}
                                eventId={eventId}
                                provider={provider}
                                actsForProvider={actsForProvider(
                                    party,
                                    provider.materialProvider,
                                    provider.managedByOrganizer,
                                )}
                                managesEvent={party.managesEvent}
                                onlyOne={shown.length === 1}
                                showName={party.ownProviderId === undefined}
                                reload={reload}
                            />
                        ))}
                    </Stack>
                )}
            </SettingAnchor>
        </SettingSection>
    )
}

export default SettingsSectionContent
