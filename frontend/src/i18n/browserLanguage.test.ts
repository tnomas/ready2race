// @vitest-environment jsdom
import {it, expect, vi, afterEach} from 'vitest'
import i18next from 'i18next'
import {i18nReady} from './config'

afterEach(() => {
    vi.restoreAllMocks()
    document.cookie = 'i18next=; Max-Age=0; path=/'
    document.body.replaceChildren()
})
it.each([
    ['de-DE', 'de'],
    ['da-DK', 'da'],
    ['en-US', 'en'],
    ['de_AT', 'de'],
    ['fr-FR', 'en'],
])('beachtet %s vor der englischen HTML-Vorgabe', async (code, expected) => {
    await i18nReady
    document.documentElement.lang = 'en'
    document.body.innerHTML = '<div id="ready2race-root"></div>'
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue([code])
    vi.spyOn(navigator, 'language', 'get').mockReturnValue(code)
    await i18next.changeLanguage()
    expect(i18next.language).toBe(expected)
    expect(document.documentElement.lang).toBe(expected)
    expect(document.getElementById('ready2race-root')?.lang).toBe(expected)
})
it('behält eine ausdrücklich gewählte Sprache und lässt die einbettende Seite unverändert', async () => {
    await i18nReady
    document.documentElement.lang = 'de'
    document.body.innerHTML = '<section><div id="ready2race-root"></div></section>'
    document.cookie = 'i18next=da; path=/'
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de-DE'])
    await i18next.changeLanguage()
    expect(document.getElementById('ready2race-root')?.lang).toBe('da')
    expect(document.documentElement.lang).toBe('de')
})
