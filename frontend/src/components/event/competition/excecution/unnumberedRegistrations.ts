import {CompetitionRegistrationsWithoutTeamNumberDto} from '@api/types.gen.ts'

/**
 * Meldungen eines Wettkampfs ohne Meldungsnummer, als Anzeigenamen („Verein Name“).
 *
 * Die Rundenanlage der ersten Runde übergeht Meldungen ohne Meldungsnummer (Nachmeldungen nach dem
 * Fixieren). Die Oberfläche fragt deshalb nach, bevor sie die Runde anlegt, und nennt die Boote,
 * die sonst still fehlen würden.
 */
export const unnumberedRegistrationsOf = (
    missing: CompetitionRegistrationsWithoutTeamNumberDto[] | undefined | null,
    competitionId: string,
): string[] =>
    (missing ?? [])
        .filter(entry => entry.competitionId === competitionId)
        .map(entry =>
            [entry.registrationClub, entry.registrationName]
                .filter(part => part !== undefined && part !== null && part.trim() !== '')
                .join(' '),
        )
