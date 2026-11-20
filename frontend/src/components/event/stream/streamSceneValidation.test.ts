import {describe, expect, it} from 'vitest'
import {HEX_COLOR_REGEX} from './streamSceneValidation'

describe('HEX_COLOR_REGEX', () => {
    it.each(['#0f0', '#00FF00', '#abcdef'])('nimmt %s an', value => {
        expect(HEX_COLOR_REGEX.test(value)).toBe(true)
    })

    it.each(['', 'green', '#00FF0', '00FF00', '#gggggg'])('lehnt „%s“ ab', value => {
        expect(HEX_COLOR_REGEX.test(value)).toBe(false)
    })
})
