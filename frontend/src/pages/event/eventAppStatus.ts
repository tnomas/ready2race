import {MatchForRunningStatusDto, StreamSceneDto} from '@api/types.gen.ts'

/**
 * Zustandszeilen der Startseite (Design 5.3), rein aus bestehenden Endpunkten abgeleitet — keine
 * zweite Rechnung: Läufe aus `GET /event/{id}/matches` (`activatedAt` heißt „aufgerufen", also
 * In Vorbereitung oder Läuft; die feinere Unterscheidung kennt nur das Schiedsrichter-Dashboard),
 * Posten, Boards und Szenen als Anzahl, offene Materialanfragen über `requestFilterCounts`.
 * Apps ohne günstige Quelle zeigen ihre Beschreibung.
 */

export type RaceOfficeStatus = {
    /** Aufgerufene Läufe ohne Ergebnis (In Vorbereitung oder Läuft). */
    called: number
    /** Der früheste geplante Start eines noch nicht aufgerufenen Laufs ohne Ergebnis. */
    nextStart: string | null
}

export function raceOfficeStatus(
    matches: readonly Pick<
        MatchForRunningStatusDto,
        'activatedAt' | 'startTime' | 'hasPlacesSet' | 'finishedAt'
    >[],
): RaceOfficeStatus {
    // Beendet ist nicht offen - auch wenn ein ausgeschiedenes Boot keinen Platz trägt (Befund R-33:
    // „nächster geplanter Start 03:08“ für einen längst beendeten Vorlauf mit DNS).
    const open = matches.filter(m => !m.hasPlacesSet && m.finishedAt == null)
    const called = open.filter(m => m.activatedAt != null).length
    const upcoming = open
        .filter(m => m.activatedAt == null && m.startTime)
        .map(m => m.startTime as string)
        .filter(time => Number.isFinite(Date.parse(time)))
        .sort((a, b) => Date.parse(a) - Date.parse(b))
    return {called, nextStart: upcoming[0] ?? null}
}

/**
 * In welchem Abschnitt das Regattabüro steht (R-2): Solange es keinen Lauf gibt, ist Vorbereitung -
 * mit Meldungen die Meldephase, ohne die Planung. Ein Renntag-Zustand („Kein Lauf aufgerufen“)
 * hätte da nichts zu sagen.
 */
export type RaceOfficePhase = 'planning' | 'registration' | 'raceDay'

export const raceOfficePhase = (matchCount: number, registrationCount: number): RaceOfficePhase =>
    matchCount > 0 ? 'raceDay' : registrationCount > 0 ? 'registration' : 'planning'

export type LivestreamStatus = {scenes: number; trial: number}

export const livestreamStatus = (
    scenes: readonly Pick<StreamSceneDto, 'trialMode'>[],
): LivestreamStatus => ({
    scenes: scenes.length,
    trial: scenes.filter(s => s.trialMode).length,
})
