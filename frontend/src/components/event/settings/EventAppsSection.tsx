import {useRef} from 'react'
import {Switch} from '@mui/material'
import {useTranslation} from 'react-i18next'
import type {EventAppKey} from '@api/types.gen.ts'
import {SettingRow, SettingSection} from '@components/ui'
import {useReloadEventApps} from '@contexts/user/eventAppsReload.ts'
import {getEventAppUsage} from '@api/sdk.gen.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {ACTIVATABLE_APPS, ALWAYS_ACTIVE_APPS} from '../../../pages/event/eventApps.ts'
import {useEventSettings, useSettingsEditable} from './eventSettingsContext.ts'
import {nextApps, switchOffWarning} from './eventAppsSectionLogic.ts'
import {useSettingText, useTranslate} from './useSettingText.ts'

/**
 * Einstellungen › Veranstaltung › Apps (ADR-0125): je wählbare App ein Schalter mit einem Satz, wofür
 * sie da ist und was mit ihr verschwindet bzw. ruht. Schreibt die vollständige Liste über den
 * Abschnitt Einrichten (`writeEventSettings`) und lädt danach die Apps des Rahmens neu, damit
 * Umschalter, Startseite und Seitenleiste sofort folgen.
 *
 * Schalter sperren während des Speicherns nicht; zwei schnelle Klicks bauen auf dem zuletzt
 * gewünschten Stand auf (`wanted`), nicht auf dem noch alten der Veranstaltung.
 *
 * Abschalten im Betrieb: Zeitnahme, Anzeigen und Livestream legen ihre Geräte-Links still. Hängt
 * gerade etwas daran (`GET /event/{id}/appUsage`), nennt eine Rückfrage die Zahl der Links und
 * der offenen Verbindungen; erst die Bestätigung schaltet ab.
 */
const EventAppsSection = ({readOnly, readOnlyNote}: {readOnly: boolean; readOnlyNote: string}) => {
    const {t, i18n} = useTranslation()
    const text = useSettingText()
    const tr = useTranslate()
    const {event, save, statusOf} = useEventSettings()
    const editable = useSettingsEditable()
    const reloadApps = useReloadEventApps()
    // Ohne Feld (Backend vor C1) ist jede App aktiv.
    const active: readonly EventAppKey[] = event.apps ?? ACTIVATABLE_APPS
    const wanted = useRef<readonly EventAppKey[] | null>(null)

    const {confirmAction} = useConfirmation()

    const write = async (id: EventAppKey, on: boolean) => {
        const next = nextApps(wanted.current ?? active, id, on)
        wanted.current = next
        const ok = await save(`apps.${id}`, {apps: next})
        if (wanted.current === next) wanted.current = null
        if (ok) reloadApps()
    }

    const toggle = async (id: EventAppKey, on: boolean) => {
        if (on) return write(id, on)
        const {data} = await getEventAppUsage({path: {eventId: event.id}})
        const warning = switchOffWarning(id, on, data)
        if (warning === null) return write(id, on)
        const app = t(`apps.ids.${id}.name`)
        confirmAction(() => void write(id, on), {
            title: t('settings.setup.apps.confirmOff.title', {app}),
            content:
                warning.deviceLinks < 0
                    ? t('settings.setup.apps.confirmOff.unknown', {app})
                    : t('settings.setup.apps.confirmOff.content', {
                          app,
                          count: warning.deviceLinks,
                          connected: warning.connectedDevices,
                      }),
            okText: t('settings.setup.apps.confirmOff.ok'),
            destructive: true,
        })
    }

    return (
        <SettingSection
            title={t('settings.sections.apps')}
            description={t('settings.setup.apps.effect')}
            readOnly={readOnly}
            readOnlyNote={readOnlyNote}>
            {ACTIVATABLE_APPS.map(id => {
                const on = ALWAYS_ACTIVE_APPS.includes(id) || active.includes(id)
                const fixed = ALWAYS_ACTIVE_APPS.includes(id)
                const {label, effect, settingId} = text(`apps.${id}`)
                const moreKey = `settings.setup.apps.more.${id}`
                return (
                    <SettingRow
                        key={id}
                        label={label}
                        effect={effect}
                        settingId={settingId}
                        more={i18n.exists(moreKey) ? tr(moreKey) : undefined}
                        status={statusOf(`apps.${id}`)}
                        value={on ? t('settings.value.on') : t('settings.value.off')}
                        control={
                            editable && !fixed ? (
                                <Switch
                                    checked={on}
                                    onChange={(_, checked) => void toggle(id, checked)}
                                    inputProps={{'aria-label': label}}
                                />
                            ) : undefined
                        }
                    />
                )
            })}
        </SettingSection>
    )
}

export default EventAppsSection
