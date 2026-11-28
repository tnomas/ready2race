import {useEffect, useState} from 'react'
import {Stack, Switch} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {useEntityAdministration, useFeedback} from '@utils/hooks.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {setMaterialRequestsClosed} from '@api/sdk.gen.ts'
import {MaterialOfferDto} from '@api/types.gen.ts'
import {SettingRow, SettingStatus} from '@components/ui'
import {useSettingText} from '@components/event/settings/useSettingText.ts'
import MaterialOfferTable from '@components/material/MaterialOfferTable.tsx'
import MaterialOfferDialog from '@components/material/MaterialOfferDialog.tsx'

type Props = {
    eventId: string
    providerId: string
    /** Stand aus der Übersicht der Seite (eine Quelle für Kopf-Chip und Schalter). */
    requestsClosed: boolean
    /** Ohne Schreibrecht: Schalter gesperrt, Angebote nur lesen. */
    canWrite: boolean
    reload: () => void
}

/**
 * Im ⚙ der Materialvermietung (ADR-0116): Vergabe öffnen/schließen und die Angebote dieser
 * Veranstaltung, als Zeilen der Einstellungen. Der Schalter schaltet sofort (optimistisch), springt
 * bei Fehler zurück, und die Zeile meldet das Speichern wie jede andere Einstellung.
 */
const MaterialSettingsPanel = ({eventId, providerId, requestsClosed, canWrite, reload}: Props) => {
    const {t} = useTranslation()
    const text = useSettingText()
    const feedback = useFeedback()

    const [submitting, setSubmitting] = useState(false)
    const [status, setStatus] = useState<SettingStatus>('idle')
    const [checked, setChecked] = useState(requestsClosed)
    useEffect(() => {
        setChecked(requestsClosed)
    }, [requestsClosed])

    const handleToggle = async (value: boolean) => {
        if (submitting) return
        setChecked(value)
        setStatus('saving')
        const {error} = await runRequest(setSubmitting, () =>
            setMaterialRequestsClosed({
                path: {eventId, providerId},
                body: {requestsClosed: value},
            }),
        )
        if (error) {
            setChecked(!value)
            setStatus('error')
            feedback.error(
                isRequestNetworkError(error)
                    ? t('common.error.network')
                    : t('entity.edit.error', {entity: text('offers.requestsClosed').label}),
            )
        } else {
            setStatus('saved')
            reload()
        }
    }

    const offerAdministrationProps = useEntityAdministration<MaterialOfferDto>(
        t('material.offer.offer'),
    )
    // Angebote speisen die Übersicht (Kapazität, Ampel, Angebotsnamen in Anfragen und Zuteilung):
    // nach jedem Anlegen, Ändern oder Löschen Tabelle UND Übersicht der Seite neu laden.
    const reloadOffers = () => {
        offerAdministrationProps.table.reloadData()
        reload()
    }

    return (
        <Stack spacing={2}>
            <SettingRow
                {...text('offers.requestsClosed')}
                inherited={
                    checked ? t('material.settings.closedNow') : t('material.settings.openNow')
                }
                status={status}
                value={checked ? t('settings.value.on') : t('settings.value.off')}
                control={
                    canWrite ? (
                        <Switch
                            checked={checked}
                            disabled={submitting}
                            onChange={(_, value) => void handleToggle(value)}
                            inputProps={{'aria-label': text('offers.requestsClosed').label}}
                        />
                    ) : undefined
                }
            />
            <MaterialOfferTable
                eventId={eventId}
                providerId={providerId}
                {...offerAdministrationProps.table}
                canWrite={canWrite}
                reloadData={reloadOffers}
                title={t('material.offer.offers')}
            />
            <MaterialOfferDialog
                eventId={eventId}
                providerId={providerId}
                {...offerAdministrationProps.dialog}
                reloadData={reloadOffers}
            />
        </Stack>
    )
}

export default MaterialSettingsPanel
