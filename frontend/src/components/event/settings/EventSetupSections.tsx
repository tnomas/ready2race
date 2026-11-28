import {useTranslation} from 'react-i18next'
import {SettingRow, SettingSection, TextLink} from '@components/ui'
import InlineLink from '@components/InlineLink.tsx'
import {EventInputSetting, EventSwitchSetting} from './EventSettingFields.tsx'
import {useEventSettings, useSettingsEditable} from './eventSettingsContext.ts'
import {SettingsListRow} from './SettingsListRow.tsx'

type ReadOnly = {readOnly: boolean; readOnlyNote: string}

type SetupKey = 'name' | 'description' | 'location' | 'published' | 'documents' | 'challenge'

const useSetupText = () => {
    const {t} = useTranslation()
    return (key: SetupKey) => ({
        label: t(`settings.setup.${key}.label`),
        effect: t(`settings.setup.${key}.effect`),
    })
}

/** Stammdaten (bis E2 auf „Veranstaltung einrichten“). */
export const BasicsSection = (ro: ReadOnly) => {
    const {t} = useTranslation()
    const text = useSetupText()
    const {event} = useEventSettings()
    return (
        <SettingSection title={t('settings.sections.basics')} {...ro}>
            <EventInputSetting
                field={'name'}
                required
                {...text('name')}
                affects={[
                    t('settings.affects.startPage'),
                    t('settings.affects.publicPage'),
                    t('settings.affects.eventList'),
                ]}
            />
            <EventInputSetting
                field={'description'}
                multiline
                {...text('description')}
                affects={[t('settings.affects.startPage'), t('settings.affects.publicPage')]}
                emptyLabel={t('settings.value.empty')}
            />
            <EventInputSetting
                field={'location'}
                {...text('location')}
                affects={[t('settings.affects.startPage'), t('settings.affects.publicPage')]}
                emptyLabel={t('settings.value.empty')}
            />
            <SettingRow
                {...text('challenge')}
                value={event.challengeEvent ? t('settings.value.on') : t('settings.value.off')}
                more={t('settings.setup.challenge.more')}
            />
        </SettingSection>
    )
}

/** Veröffentlichung mit den Dokumenten der Veranstaltung als Liste (Spec 4.2, 4.4). */
export const PublicationSection = (ro: ReadOnly) => {
    const {t} = useTranslation()
    const text = useSetupText()
    const {event} = useEventSettings()
    const editable = useSettingsEditable()
    return (
        <SettingSection title={t('settings.sections.publication')} {...ro}>
            <EventSwitchSetting
                field={'published'}
                {...text('published')}
                affects={[t('settings.affects.publicPage'), t('settings.affects.eventList')]}
                more={
                    <>
                        {t('settings.setup.published.more')}{' '}
                        <TextLink to={'/results/event/$eventId'} params={{eventId: event.id}}>
                            {t('settings.setup.published.link')}
                        </TextLink>
                    </>
                }
            />
            <SettingsListRow
                list={'documents'}
                editable={editable}
                {...text('documents')}
                affects={[t('settings.affects.registrationForm'), t('settings.affects.exportPdf')]}
                more={<DocumentsHint />}
            />
        </SettingSection>
    )
}

/** Wo die Dokumenttypen gepflegt werden (Vorlagen des Ausrichters). */
export const DocumentsHint = () => {
    const {t} = useTranslation()
    return (
        <>
            {t('event.document.tableHint.part1')}
            <InlineLink to={'/organizer/templates'} search={{tab: 'event-elements'}}>
                {t('event.document.tableHint.part2Link')}
            </InlineLink>
            {t('event.document.tableHint.part3')}
        </>
    )
}

/**
 * Anbieter der Veranstaltung (nur mit aktiver Materialvermietung). Einladen und Ausladen prüft die
 * Liste selbst (UPDATE EVENT GLOBAL).
 */
export const ProvidersSection = ({editable}: {editable: boolean}) => {
    const {t} = useTranslation()
    return (
        <SettingSection title={t('settings.sections.providers')}>
            <SettingsListRow
                list={'providers'}
                editable={editable}
                label={t('settings.sections.providers')}
                effect={t('settings.material.providers.effect')}
            />
        </SettingSection>
    )
}

/** Team der Veranstaltung (ADR-0124): wer hier welche Rolle hat; READ STAFF. */
export const TeamSection = ({editable}: {editable: boolean}) => {
    const {t} = useTranslation()
    return (
        <SettingSection title={t('settings.sections.team')}>
            <SettingsListRow
                list={'team'}
                editable={editable}
                label={t('settings.sections.team')}
                effect={t('team.effect')}
            />
        </SettingSection>
    )
}
