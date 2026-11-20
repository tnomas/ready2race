import {createElement, Fragment, isValidElement} from 'react'
import {describe, expect, it} from 'vitest'
import {flattenChildren} from './flattenChildren.ts'

const row = (key: string) => createElement('div', {key}, key)

describe('flattenChildren', () => {
    it('löst Fragmente auf, auch verschachtelte', () => {
        const flat = flattenChildren([
            row('a'),
            createElement(Fragment, {key: 'f'}, row('b'), createElement(Fragment, null, row('c'))),
        ])
        expect(flat).toHaveLength(3)
        expect(flat.every(isValidElement)).toBe(true)
    })

    it('lässt leere Kinder weg', () => {
        expect(flattenChildren([false, null, undefined, row('a')])).toHaveLength(1)
    })

    it('hält die Schlüssel eindeutig', () => {
        const flat = flattenChildren([
            createElement(Fragment, {key: 'x'}, row('a')),
            createElement(Fragment, {key: 'y'}, row('a')),
        ])
        const keys = flat.map(n => (isValidElement(n) ? n.key : null))
        expect(new Set(keys).size).toBe(2)
    })
})
