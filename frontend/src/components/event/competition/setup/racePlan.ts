import type {TFunction} from 'i18next'
import {fillSeedingList, getWeightings, type FormSetupRound} from './common'
import {knockoutSize} from './roundPreview'

export type RaceFormat = 'final' | 'qualifying' | 'knockout' | 'template' | 'later'

export function racePlan(
    format: RaceFormat,
    size: number,
    third: boolean,
    t: TFunction,
): FormSetupRound[] {
    if (format === 'knockout') return knockoutRounds(size, third, t)
    if (format === 'later' || format === 'template') return []
    const qualifying = format === 'qualifying'
    if (qualifying && (!Number.isInteger(size) || size < 2 || size > 128)) return []
    const round = (name: string, isQualification: boolean, capacity?: number): FormSetupRound => ({
        name,
        required: true,
        isQualification,
        useDefaultSeeding: true,
        isGroupRound: false,
        placesOption: 'ASCENDING',
        places: [],
        matchNamings: [],
        groups: [],
        useStartTimeOffsets: false,
        matches: [
            {
                name,
                teams: capacity ? String(capacity) : '',
                executionOrder: 1,
                participants: Array.from({length: capacity ?? 0}, (_, i) => ({seed: i + 1})),
            },
        ],
    })
    const final = round(
        t('event.competition.setup.round.finals.long.final.final'),
        false,
        qualifying ? size : undefined,
    )
    return qualifying
        ? [round(t('event.competition.setup.wizard.qualifier'), true), final]
        : [final]
}

export function knockoutRounds(
    teams: number,
    matchForPlaceThree: boolean,
    t: TFunction,
): FormSetupRound[] {
    const preview = knockoutSize(Number(teams))
    if (!preview) return []
    const {rounds: roundCount, byes: teamsMatchesDiff} = preview

    type TreeHelperMatch = {
        name: string
        teams: number
        position: number
    }
    type TreeHelperRound = {
        matches: TreeHelperMatch[]
        name: string
    }
    const rounds: TreeHelperRound[] = []

    for (let r = 0; r < roundCount; r++) {
        const matchesTeams: number[] = []

        // Normally MatchCount is two to the power of r except in the final round, if third place match is selected
        const matchCount = matchForPlaceThree && r === 0 ? 2 : Math.pow(2, r)

        for (let m = 0; m < matchCount; m++) {
            // If this is the first round and the participants are not fitting into default "two to the power of X(Round count)"
            // then some matches will have only a teams of 1 (Starting with Match Weighting 1 going upwards)
            const teams = r === roundCount - 1 && m <= teamsMatchesDiff - 1 ? 2 - 1 : 2

            matchesTeams.push(teams)
        }

        const getRoundName = (short: boolean, matchForPlaceThree?: boolean) => {
            let result = t('event.competition.setup.round.round') + ` ${roundCount - r}`

            if (r === roundCount - 1 && teamsMatchesDiff > 0) {
                return result
            }

            if (r === 0) {
                result = t(
                    `event.competition.setup.round.finals.long.final.${!short ? 'round' : matchForPlaceThree ? 'matchForThirdPlace' : 'final'}`,
                )
            } else if (r === 1) {
                result = t(
                    `event.competition.setup.round.finals.${short ? 'short' : 'long'}.semifinal`,
                )
            } else if (r === 2) {
                result = t(
                    `event.competition.setup.round.finals.${short ? 'short' : 'long'}.quarterfinal`,
                )
            } else if (r === 3) {
                result = t(
                    `event.competition.setup.round.finals.${short ? 'short' : 'long'}.roundOf16`,
                )
            } else if (r === 4) {
                result = t(
                    `event.competition.setup.round.finals.${short ? 'short' : 'long'}.roundOf32`,
                )
            }
            return result
        }

        // Sort the matches so that the name and execution order match the displayed matches but the teams are assigned
        // based on the match weighting (which is represented by the matches list index) e.g. 1,2,3,4,5,6,7,8 -> 1,8,5,4,3,6,7,2
        const matchesInBracketOrder: {
            name: string
            position: number
        }[] = getWeightings(matchesTeams.length).map(w => {
            return r === 0
                ? {
                      name: `${getRoundName(true, w === 2)}`,
                      position: w,
                  }
                : {
                      name: `${getRoundName(true)}-${w}`,
                      position: w,
                  }
        })

        const matches: TreeHelperMatch[] = matchesTeams.map((v, index) => ({
            teams: v,
            name: matchesInBracketOrder[index].name,
            position: matchesInBracketOrder[index].position,
        }))

        const newRound: TreeHelperRound = {
            matches: matches,
            name: getRoundName(false),
        }
        rounds.push(newRound)
    }

    const tree: Array<FormSetupRound> = rounds
        .map((r, index) => ({round: r, index: index}))
        .sort((a, b) => b.index - a.index)
        .map(({round}, roundIndex) => ({
            name: round.name,
            required: roundIndex === roundCount - 1, // Only last round is required
            matches: round.matches.map((match, matchIndex) => ({
                teams: match.teams.toString(),
                name: match.name,
                participants:
                    matchForPlaceThree && roundIndex === roundCount - 1
                        ? matchIndex === 0
                            ? [{seed: 1}, {seed: 2}]
                            : teams > 3
                              ? [{seed: 3}, {seed: 4}]
                              : [{seed: 3}]
                        : [],
                executionOrder: match.position,
            })),
            groups: [],
            statisticEvaluations: undefined,
            isQualification: false,
            matchNamings: [],
            useDefaultSeeding: matchForPlaceThree ? roundIndex !== roundCount - 1 : true,
            placesOption:
                roundIndex === roundCount - 1
                    ? matchForPlaceThree
                        ? 'CUSTOM'
                        : 'ASCENDING'
                    : 'EQUAL',
            isGroupRound: false,
            useStartTimeOffsets: false,
            places:
                roundIndex === roundCount - 1 && matchForPlaceThree
                    ? [
                          {roundOutcome: 1, place: 1},
                          {roundOutcome: 2, place: 3},
                          {roundOutcome: 3, place: 4},
                          {roundOutcome: 4, place: 2},
                      ]
                    : [],
        }))

    // Der Assistent speichert direkt. Dieselben Setzplätze wie im Rundenformular eintragen.
    tree.forEach((round, index) => {
        if (index === 0 || !round.useDefaultSeeding) return
        const sizes = round.matches.map(match => Number(match.teams))
        const seeds = fillSeedingList(sizes.length, Math.max(...sizes), sizes, 0)
        round.matches.forEach((match, i) => {
            match.participants = seeds[i].map(seed => ({seed}))
        })
    })
    return tree
}
