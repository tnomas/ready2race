import TimingStationTable from '@components/event/timing/TimingStationTable.tsx'
import {useEntityAdministration} from '@utils/hooks.ts'
import {TimingStationDto} from '@api/types.gen.ts'
import {useTranslation} from 'react-i18next'

/**
 * Die Posten im Bereich „Posten" der App Zeitnahme: öffnen, teilen, Link kopieren. Angelegt,
 * eingestellt und gelöscht werden sie auf der Strecke im Leitstand (Einrichten, ADR-0118) — hier
 * gibt es dafür keinen zweiten Weg.
 */
const TimingStationPanel = () => {
    const {t} = useTranslation()
    const administrationProps = useEntityAdministration<TimingStationDto>(
        t('timing.station.tabTitle'),
        {entityCreate: false, entityUpdate: false, entityDelete: false},
    )

    return (
        <TimingStationTable {...administrationProps.table} title={t('timing.station.tabTitle')} />
    )
}

export default TimingStationPanel
