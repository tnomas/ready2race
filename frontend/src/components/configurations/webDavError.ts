import type {ErrorCode} from '@api/types.gen.ts'

type WebDavLoadErrorKey =
    | 'webDAV.import.error.unreachable'
    | 'webDAV.import.error.loadFolders'
    | 'webDAV.import.error.loadOptions'

/**
 * Welcher Satz erklärt einen gescheiterten Abruf beim WebDAV-Server? Antwortet der Server gar nicht,
 * meldet das Backend 502 `WEBDAV_UNREACHABLE` – das ist ein Zustand draußen (Adresse, Netz, Server
 * aus), kein Fehler der Anwendung, und verdient einen eigenen Satz.
 */
export const webDavLoadErrorKey = (
    error: unknown,
    what: 'folders' | 'options',
): WebDavLoadErrorKey => {
    const code =
        typeof error === 'object' && error !== null && 'errorCode' in error
            ? (error as {errorCode?: ErrorCode}).errorCode
            : undefined
    if (code === 'WEBDAV_UNREACHABLE') return 'webDAV.import.error.unreachable'
    return what === 'folders'
        ? 'webDAV.import.error.loadFolders'
        : 'webDAV.import.error.loadOptions'
}
