import {useState} from 'react'
import {
    Button,
    Stack,
    Table,
    TableHead,
    TableBody,
    TableContainer,
    TableCell,
    TableRow,
} from '@mui/material'
import {format, isSameDay} from 'date-fns'
import type {ShiftPreviewRow} from './common'
import {useTranslation} from 'react-i18next'

/** Beide Spalten zeigen dieselbe Genauigkeit, auch über Mitternacht. */
export function ShiftPreview({rows}: {rows: ShiftPreviewRow[]}) {
    const {t} = useTranslation()
    const [onlyChanged, setOnlyChanged] = useState(false)
    if (!rows.length) return null
    const entries = rows.map(row => ({
        ...row,
        before: new Date(row.oldStartTime),
        after: new Date(row.newStartTime),
    }))
    const changed = entries.filter(row => row.changed)
    const canFilter = changed.length > 0 && changed.length < entries.length
    const first = entries[0].before
    const dates = entries.some(
        ({before, after}) => !isSameDay(first, before) || !isSameDay(first, after),
    )
    const seconds = entries.some(({before, after}) => before.getSeconds() || after.getSeconds())
    const time = seconds ? t('format.timeWithSeconds') : t('format.time')
    const stamp = (value: Date) => (
        <time dateTime={value.toISOString()}>
            {dates && (
                <>
                    {format(value, t('format.date'))}
                    <br />
                </>
            )}
            {format(value, time)}
        </time>
    )
    return (
        <Stack spacing={1}>
            {canFilter && (
                <Button
                    type="button"
                    aria-pressed={onlyChanged}
                    variant={onlyChanged ? 'contained' : 'outlined'}
                    onClick={() => setOnlyChanged(value => !value)}
                    sx={{
                        alignSelf: 'flex-start',
                        minHeight: 44,
                        maxWidth: '100%',
                        overflowWrap: 'anywhere',
                    }}>
                    {t('operations.onlyChanged')}
                </Button>
            )}
            <TableContainer>
                <Table
                    size="small"
                    sx={{
                        tableLayout: 'fixed',
                        fontVariantNumeric: 'tabular-nums',
                        '& .MuiTableCell-root': {
                            px: {xs: 0.5, sm: 1},
                            overflowWrap: 'anywhere',
                            verticalAlign: 'top',
                        },
                        '& thead th:first-of-type': {width: {xs: '36%', sm: '44%'}},
                    }}>
                    <TableHead>
                        <TableRow>
                            <TableCell>{t('event.schedule.slot')}</TableCell>
                            <TableCell align="right">{t('event.schedule.shift.old')}</TableCell>
                            <TableCell align="right">{t('event.schedule.shift.new')}</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {(onlyChanged && canFilter ? changed : entries).map(row => (
                            <TableRow
                                key={row.slotId}
                                sx={
                                    row.changed
                                        ? {'& .MuiTableCell-root': {fontWeight: 'bold'}}
                                        : undefined
                                }>
                                <TableCell component="th" scope="row">
                                    {row.label}
                                </TableCell>
                                <TableCell align="right">{stamp(row.before)}</TableCell>
                                <TableCell align="right">{stamp(row.after)}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </Stack>
    )
}
