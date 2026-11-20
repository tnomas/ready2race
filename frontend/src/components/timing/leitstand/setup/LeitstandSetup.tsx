import {useState} from 'react'
import {Box} from '@mui/material'
import {TimingStationDto} from '@api/types.gen.ts'
import TimingProfileTree from '@components/event/timing/TimingProfileTree.tsx'
import BasicsSetup from './BasicsSetup.tsx'
import CourseSetup from './CourseSetup.tsx'
import SequencesSetup from './SequencesSetup.tsx'
import {LeitstandSetupPart} from './leitstandSetup.ts'

type Props = {
    eventId: string
    part: LeitstandSetupPart
    stations: TimingStationDto[]
    refetchStations: () => void
    /** Der Stand der Posten konnte nicht geladen werden. */
    stationsUnavailable: boolean
}

/**
 * Der Leitstand im Zustand „Einrichten" (ADR-0118). Der Hintergrund trägt ein feines Raster — wie
 * ein Bauplan —, damit man nie verwechselt, ob man gerade einrichtet oder Zeiten führt.
 */
const LeitstandSetup = ({eventId, part, stations, refetchStations, stationsUnavailable}: Props) => {
    // Was Abläufe oder Grundlagen ändern, bestimmt die Auswahl im Profilbaum.
    const [profilesKey, setProfilesKey] = useState(0)
    const bump = () => setProfilesKey(Date.now())
    return (
        <Box sx={{maxWidth: 1280, mx: 'auto'}}>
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
            {part === 'basics' && <BasicsSetup eventId={eventId} onChanged={bump} />}
        </Box>
    )
}

export default LeitstandSetup
