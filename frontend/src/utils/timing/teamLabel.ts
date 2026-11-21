import {TimingTeamDto} from '@api/types.gen.ts'

type BoatNameSource = Pick<TimingTeamDto, 'teamName' | 'clubName' | 'participantNames'>

/**
 * Wie ein Boot an Posten, Startbildschirm und Leitstand heißt: bei Einer und Zweier die Personen,
 * dahinter die Vereinskette (`clubName` trägt sie seit dem 21.11.2026, nicht mehr den meldenden
 * Verein); bei größeren Booten nur die Vereinskette. Der Meldungsname fällt weg, solange es Personen
 * oder Vereine gibt – er lautet oft nur „#3“ oder „Team 1“ und stand dann als „#1 #3“ neben der
 * Startnummer (Befund R-27).
 */
export function boatName(team: BoatNameSource): string {
    const persons = team.participantNames ?? []
    const club = team.clubName ?? undefined
    if (persons.length > 0 && persons.length <= 2) {
        return [persons.join(' / '), club].filter((part): part is string => !!part).join(' · ')
    }
    if (club) return club
    if (team.teamName) return team.teamName
    return persons.join(' / ')
}

/**
 * Kurzes Menschen-Label eines Teams: `#12 · Ida Sörensen · Kieler RV`. Hierher gezogen, weil der
 * Startbildschirm (Zeitnahme) dieselbe Beschriftung zeigt — zwei Implementierungen würden am Start
 * und auf dem Bedienboard unterschiedliche Namen für dasselbe Boot anzeigen.
 */
export function teamLabel(team: TimingTeamDto | undefined, fallbackId: string): string {
    if (team === undefined) return fallbackId
    const bits: string[] = []
    if (team.startNumber !== undefined) bits.push(`#${team.startNumber}`)
    const name = boatName(team)
    if (name) bits.push(name)
    return bits.length > 0 ? bits.join(' · ') : fallbackId
}
