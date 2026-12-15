import {Box, Button} from '@mui/material'
import {FormSetupRound} from '@components/event/competition/setup/common.ts'
import {useTranslation} from 'react-i18next'
import Add from '@mui/icons-material/Add'

type Props = {
    index: number
    insertRound: (index: number, values: FormSetupRound) => void
}
const AddRoundButton = ({index, insertRound}: Props) => {
    const {t} = useTranslation()

    return (
        <Box sx={{alignSelf: 'start'}}>
            <Button
                variant="outlined"
                onClick={() => {
                    insertRound(index, {
                        name: '',
                        required: false,
                        matches: [],
                        groups: [],
                        useDefaultSeeding: true,
                        // Nach Zieleinlauf: „Gleichgestellt“ in einer Runde ohne Folgerunde setzt
                        // alle Finalisten auf Platz 1 (Befund R-37) – das ist eine bewusste Wahl.
                        placesOption: 'ASCENDING',
                        places: [],
                        isGroupRound: false,
                        useStartTimeOffsets: false,
                        isQualification: false,
                        matchNamings: [],
                    })
                }}
                sx={{width: 1}}
                startIcon={<Add />}>
                {index === 0
                    ? t('event.competition.setup.plan.first')
                    : t('event.competition.setup.plan.after', {number: index})}
            </Button>
        </Box>
    )
}
export default AddRoundButton
