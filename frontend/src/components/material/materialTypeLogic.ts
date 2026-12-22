import {MaterialTypeDto} from '@api/types.gen.ts'

/**
 * Reine Regeln des einen Katalogs der Materialarten (ADR-0142): wann ein Name schon vergeben ist und
 * wem eine Art gehört. Der Server prüft den Namen genauso (ohne Groß- und Kleinschreibung, ohne
 * Randleerzeichen) und lehnt eine Dublette ab; die Oberfläche sagt es, bevor jemand speichert.
 */

const normalized = (name: string): string => name.trim().toLocaleLowerCase()

/** Die Art, die schon so heißt – ohne Rücksicht auf Groß- und Kleinschreibung. */
export const duplicateTypeOf = <T extends Pick<MaterialTypeDto, 'id' | 'name'>>(
    name: string,
    types: readonly T[],
    exceptId?: string,
): T | undefined => {
    const wanted = normalized(name)
    if (wanted === '') return undefined
    return types.find(type => type.id !== exceptId && normalized(type.name) === wanted)
}

/** Darf „Anlegen“ gedrückt werden? Ein Name muss da sein, und es darf ihn noch nicht geben. */
export const canCreateType = (
    name: string,
    types: readonly Pick<MaterialTypeDto, 'id' | 'name'>[],
): boolean => name.trim() !== '' && duplicateTypeOf(name, types) === undefined
