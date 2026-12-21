import {BoardConfig, BoardElement, BoardTile} from '@api/types.gen'

/**
 * Vorlagen für ein neues Board. Ein leeres Formular mit drei gleichen Kacheln ergab auf dem Bildschirm
 * dreimal „Im Rennen“ – wer zum ersten Mal ein Board anlegt, weiß nicht, dass jede Kachel erst ihren
 * Platz in der Laufreihenfolge braucht. Die Vorlagen sind fertige, sinnvolle Anzeigen; ändern kann man
 * danach alles.
 */
export const BOARD_TEMPLATE_IDS = ['dock', 'program', 'results', 'blank'] as const
export type BoardTemplateId = (typeof BOARD_TEMPLATE_IDS)[number]

const REFRESH_SECONDS = 15

/** Die Vorgaben einer Lauf-Kachel; `offset` ist der Platz in der Laufreihenfolge (0 = aktuell). */
export const matchElement = (offset: number): BoardElement => ({
    type: 'MATCH',
    offset,
    showCrew: true,
    showCountdown: true,
    showTimes: true,
    contrastColors: true,
    autoFit: true,
})

const tile = (element: BoardElement, colSpan = 1, rowSpan = 1): BoardTile => ({
    rotationIntervalSeconds: 10,
    colSpan,
    rowSpan,
    elements: [element],
})

export const boardTemplate = (id: BoardTemplateId): BoardConfig => {
    switch (id) {
        case 'dock':
            // Am Steg: was läuft, wer als Nächstes dran ist, was zuletzt herauskam.
            return {
                columns: 3,
                refreshIntervalSeconds: REFRESH_SECONDS,
                tiles: [tile(matchElement(0)), tile(matchElement(1)), tile(matchElement(-1))],
            }
        case 'program':
            // Am Eingang: das Tagesprogramm groß, daneben Uhr und Verspätung.
            return {
                columns: 3,
                refreshIntervalSeconds: REFRESH_SECONDS,
                tiles: [
                    tile(
                        {
                            type: 'MATCH_LIST',
                            listMode: 'SCHEDULE',
                            scheduleMode: 'FOLLOW',
                            limit: 10,
                            useShortNames: false,
                        },
                        2,
                        2,
                    ),
                    tile({type: 'CLOCK', showEventName: true}),
                    tile({type: 'DELAY'}),
                ],
            }
        case 'results':
            // An der Siegerehrung: das jüngste Ergebnis groß, die letzten als Liste.
            return {
                columns: 2,
                refreshIntervalSeconds: REFRESH_SECONDS,
                tiles: [
                    tile(matchElement(-1)),
                    tile({
                        type: 'MATCH_LIST',
                        listMode: 'RESULTS',
                        limit: 10,
                        useShortNames: false,
                    }),
                ],
            }
        case 'blank':
            return {
                columns: 1,
                refreshIntervalSeconds: REFRESH_SECONDS,
                tiles: [tile(matchElement(0))],
            }
    }
}

/** Was ein Board zeigt, als Folge von Bausteinen – die Karte der Liste macht daraus einen Satz. */
export type BoardContentPart =
    | {kind: 'match'; offset: number}
    | {kind: 'list'; mode: NonNullable<BoardElement['listMode']>}
    | {kind: 'other'; type: Exclude<BoardElement['type'], 'MATCH' | 'MATCH_LIST'>}

const partOf = (element: BoardElement): BoardContentPart => {
    if (element.type === 'MATCH') return {kind: 'match', offset: element.offset ?? 0}
    if (element.type === 'MATCH_LIST') return {kind: 'list', mode: element.listMode ?? 'UPCOMING'}
    return {kind: 'other', type: element.type}
}

const sameKey = (part: BoardContentPart) =>
    part.kind === 'match'
        ? `m${part.offset}`
        : part.kind === 'list'
          ? `l${part.mode}`
          : `o${part.type}`

/** Die Bausteine in Lesereihenfolge; `repeated` zählt, was mehrfach vorkommt (dreimal „Im Rennen“). */
export const boardContent = (
    config: BoardConfig,
): {parts: BoardContentPart[]; repeated: BoardContentPart[]} => {
    const seen = new Map<string, number>()
    const parts: BoardContentPart[] = []
    const repeated: BoardContentPart[] = []
    config.tiles.forEach(t =>
        t.elements.forEach(element => {
            const part = partOf(element)
            const key = sameKey(part)
            const count = (seen.get(key) ?? 0) + 1
            seen.set(key, count)
            if (count === 1) parts.push(part)
            // Texte und Ehrungen dürfen mehrfach vorkommen: Sie tragen je eigenen Inhalt.
            else if (
                count === 2 &&
                (part.kind !== 'other' || part.type === 'CLOCK' || part.type === 'DELAY')
            )
                repeated.push(part)
        }),
    )
    return {parts, repeated}
}
