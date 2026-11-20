/**
 * Hintereinander statt durcheinander: Aufgaben mit demselben Schlüssel (der Veranstaltung) laufen
 * nacheinander, damit zwei schnelle Änderungen sich beim „frisch lesen, Feld ersetzen, schreiben"
 * nicht überholen. Ein Fehler hält die Schlange nicht an. Gemeinsam genutzt von den Schreibstellen
 * der Veranstaltung (`eventSettingsWrite.ts`) und ihrer Zeitnahme (`timingConfigWrite.ts`).
 */
export function createKeyedQueue() {
    const queues = new Map<string, Promise<unknown>>()
    return <T>(key: string, task: () => Promise<T>): Promise<T> => {
        const previous = queues.get(key) ?? Promise.resolve()
        const run = previous.then(task)
        const settled = run.catch(() => undefined)
        queues.set(key, settled)
        void settled.then(() => {
            if (queues.get(key) === settled) queues.delete(key)
        })
        return run
    }
}
