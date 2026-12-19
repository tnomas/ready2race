import {useState} from 'react'
import {Box, Button} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {TimingStationDto, TimingSystem} from '@api/types.gen.ts'
import {EmptyState} from '@components/ui'
import TimingProfileTree from '@components/event/timing/TimingProfileTree.tsx'
import BasicsSetup from './BasicsSetup.tsx'
import CourseSetup from './CourseSetup.tsx'
import SequencesSetup from './SequencesSetup.tsx'
import {LeitstandSetupPart, setupPartsFor} from './leitstandSetup.ts'

type Props = {
    eventId: string
    part: LeitstandSetupPart
    stations: TimingStationDto[]
    refetchStations: () => void
    stationsUnavailable: boolean
    /** Das gewählte Zeitnahme-System; `undefined`, solange es lädt. */
    system: TimingSystem | null | undefined
    onSystemChanged: () => void
    onOpenPart: (part: LeitstandSetupPart) => void
}

const LeitstandSetup = ({
    eventId,
    part,
    stations,
    refetchStations,
    stationsUnavailable,
    system,
    onSystemChanged,
    onOpenPart,
}: Props) => {
    const {t} = useTranslation()
    // Was Abläufe oder Grundlagen ändern, bestimmt die Auswahl im Profilbaum.
    const [profilesKey, setProfilesKey] = useState(0)
    const bump = () => setProfilesKey(Date.now())
    // Ein tiefer Link in einen Teil, den es für dieses System nicht gibt: sagen, wohin er gehört.
    if (!setupPartsFor(system).includes(part)) {
        return (
            <Box sx={{maxWidth: 720, mx: 'auto'}}>
                <EmptyState
                    title={t('timing.setup.notForSystem.title')}
                    description={t('timing.setup.notForSystem.body')}
                    action={
                        <Button
                            variant={'contained'}
                            onClick={() => onOpenPart('basics')}
                            sx={{cursor: 'pointer'}}>
                            {t('timing.setup.notForSystem.action')}
                        </Button>
                    }
                />
            </Box>
        )
    }
    return (
        <Box
            sx={{
                maxWidth: 1280,
                mx: 'auto',
                ...(part === 'basics' || part === 'profiles'
                    ? {
                          bgcolor: 'background.paper',
                          border: 1,
                          borderColor: 'divider',
                          borderRadius: 2,
                          p: {xs: 1.5, sm: 3},
                      }
                    : {}),
            }}>
            {part === 'course' && (
                <CourseSetup
                    eventId={eventId}
                    stations={stations}
                    refetch={refetchStations}
                    unavailable={stationsUnavailable}
                />
            )}
            {part === 'flows' && <SequencesSetup eventId={eventId} onChanged={bump} />}
            {part === 'profiles' && <TimingProfileTree key={profilesKey} eventId={eventId} />}
            {part === 'basics' && (
                <BasicsSetup
                    eventId={eventId}
                    stationCount={stations.length}
                    onOpenPart={onOpenPart}
                    onChanged={() => {
                        bump()
                        onSystemChanged()
                    }}
                />
            )}
        </Box>
    )
}

export default LeitstandSetup
