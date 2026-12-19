import {Alert, Button, Paper, Stack, TextField} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {PriceAdjuster} from '@components/qrApp/PriceAdjuster.tsx'
import {useState} from 'react'

interface CatererTransactionProps {
    onConfirm: (price: string) => void
    submitting: boolean
}

export const CatererTransaction = ({onConfirm, submitting}: CatererTransactionProps) => {
    const {t} = useTranslation()
    const [price, setPrice] = useState<string>('')

    const handleConfirm = () => {
        onConfirm(price)
    }

    return (
        <Stack spacing={2} sx={{width: 1}}>
            <Alert severity="success">{t('caterer.canReceiveFood')}</Alert>
            <Paper variant="outlined" sx={{p: 2}}>
                <Stack spacing={2}>
                    <TextField
                        label={t('caterer.price')}
                        value={price}
                        onChange={e => setPrice(e.target.value)}
                        type="number"
                        slotProps={{htmlInput: {step: '0.01', min: '0'}}}
                        helperText={t('caterer.priceHelper')}
                        fullWidth
                    />
                    <PriceAdjuster price={price} onPriceChange={setPrice} />
                </Stack>
            </Paper>
            <Button
                variant="contained"
                onClick={handleConfirm}
                disabled={submitting}
                size="large"
                fullWidth>
                {t('caterer.confirm')}
            </Button>
        </Stack>
    )
}
