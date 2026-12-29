// @vitest-environment jsdom
import {render} from '@testing-library/react'
import {expect, it, vi} from 'vitest'
import {ShiftPreview} from './ShiftPreview'
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) =>
            ({
                'format.date': 'dd.MM.yyyy',
                'format.time': 'HH:mm',
                'format.timeWithSeconds': 'HH:mm:ss',
            })[key] ?? key,
    }),
}))
const row = {
    slotId: '1',
    label: 'Finale',
    changed: true,
    oldStartTime: '2027-08-14T23:59:00',
    newStartTime: '2027-08-15T00:01:30',
}
it('zeigt beim Tageswechsel Datum und Sekunden auf beiden Seiten', () => {
    const view = render(<ShiftPreview rows={[row]} />)
    try {
        expect(view.getByRole('rowheader').textContent).toBe('Finale')
        expect(view.getAllByRole('cell').map(cell => cell.textContent)).toEqual([
            '14.08.202723:59:00',
            '15.08.202700:01:30',
        ])
    } finally {
        view.unmount()
    }
})
it('hält ganze Minuten am selben Tag kurz und unterscheidet gleichzeitige Starts an verschiedenen Tagen', () => {
    const same = {...row, newStartTime: '2027-08-14T23:58:00'}
    const view = render(<ShiftPreview rows={[same]} />)
    try {
        expect(view.getAllByRole('cell').map(cell => cell.textContent)).toEqual(['23:59', '23:58'])
        view.rerender(
            <ShiftPreview
                rows={[
                    same,
                    {
                        ...same,
                        slotId: '2',
                        oldStartTime: '2027-08-15T23:59:00',
                        newStartTime: '2027-08-15T23:58:00',
                    },
                ]}
            />,
        )
        expect(view.getAllByRole('cell')[2].textContent).toContain('15.08.2027')
    } finally {
        view.unmount()
    }
})
