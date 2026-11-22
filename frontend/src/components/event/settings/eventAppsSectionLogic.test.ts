import {describe, expect, it} from 'vitest'
import {nextApps, switchOffWarning} from './eventAppsSectionLogic.ts'

const usage = [
    {app: 'timing' as const, deviceLinks: 3, connectedDevices: 1},
    {app: 'boards' as const, deviceLinks: 0, connectedDevices: 0},
    {app: 'livestream' as const, deviceLinks: 1, connectedDevices: 0},
]

describe('switchOffWarning', () => {
    it('fragt beim Abschalten einer App mit gültigen Geräte-Links nach und nennt sie', () => {
        expect(switchOffWarning('timing', false, usage)).toEqual({
            deviceLinks: 3,
            connectedDevices: 1,
        })
        expect(switchOffWarning('livestream', false, usage)).toEqual({
            deviceLinks: 1,
            connectedDevices: 0,
        })
    })

    it('schaltet ohne Rückfrage: Einschalten, ohne Links, Apps ohne Geräte-Links', () => {
        expect(switchOffWarning('timing', true, usage)).toBeNull()
        expect(switchOffWarning('boards', false, usage)).toBeNull()
        expect(switchOffWarning('referee', false, undefined)).toBeNull()
        expect(switchOffWarning('material', false, usage)).toBeNull()
    })

    it('fragt nach, wenn der Stand nicht gelesen werden konnte', () => {
        expect(switchOffWarning('boards', false, undefined)).not.toBeNull()
    })
})

describe('nextApps', () => {
    it('baut auf dem gewünschten Stand auf, Regattabüro immer, Reihenfolge des Verzeichnisses', () => {
        expect(nextApps(['material'], 'timing', true)).toEqual(['raceOffice', 'timing', 'material'])
        expect(nextApps(['raceOffice', 'timing', 'material'], 'timing', false)).toEqual([
            'raceOffice',
            'material',
        ])
    })
})
