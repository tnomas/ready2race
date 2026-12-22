/**
 * Merkt sich, dass die Sitzung abgelaufen ist (Befund N-20 vom 21.12.2026): Wer nach einer Pause
 * weiterklickt, stand ohne ein Wort vor der Anmeldung und hielt es für einen Fehler. Die
 * Anmeldeseite sagt jetzt, was geschehen ist und dass es danach auf derselben Seite weitergeht.
 *
 * Gesetzt wird der Vermerk nur dort, wo der Server die Sitzung ablehnt (`isSessionRejection` im
 * UserProvider) - nie beim eigenen Abmelden. Er liegt in `sessionStorage`: je Fenster, und weg,
 * wenn es schließt. Nach zwölf Stunden gilt er nicht mehr; wer am nächsten Morgen die Anmeldung
 * öffnet, braucht den Satz von gestern nicht.
 */

export const SESSION_EXPIRED_KEY = 'session.expiredAt'

const VALID_FOR_MS = 12 * 60 * 60 * 1000

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const safely = <T>(action: () => T, fallback: T): T => {
    try {
        return action()
    } catch {
        // Gesperrter Speicher (privater Modus, volle Quote): Der Satz fehlt dann, mehr nicht.
        return fallback
    }
}

export const noteSessionExpired = (store: Store = sessionStorage, now: number = Date.now()) =>
    safely(() => store.setItem(SESSION_EXPIRED_KEY, String(now)), undefined)

export const clearSessionExpired = (store: Store = sessionStorage) =>
    safely(() => store.removeItem(SESSION_EXPIRED_KEY), undefined)

export const wasSessionExpired = (
    store: Store = sessionStorage,
    now: number = Date.now(),
): boolean =>
    safely(() => {
        const noted = Number(store.getItem(SESSION_EXPIRED_KEY))
        return Number.isFinite(noted) && noted > 0 && now - noted >= 0 && now - noted < VALID_FOR_MS
    }, false)
