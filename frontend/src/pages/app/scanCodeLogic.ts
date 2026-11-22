const uuidAtEnd = /([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/
const bareHex = /^[0-9a-fA-F]{32}$/

/**
 * Die eine Auswertung eines Band-Codes, ob gescannt oder von Hand eingegeben: Der QR-Code trägt eine Kennung
 * (UUID) am Ende seines Textes. Von Hand darf sie auch ohne Bindestriche kommen. Liefert die Kennung oder null.
 */
export const parseBandCode = (content: string): string | null => {
    const text = content.trim()
    const match = text.match(uuidAtEnd)
    if (match) return match[1]
    if (bareHex.test(text)) {
        return [
            text.slice(0, 8),
            text.slice(8, 12),
            text.slice(12, 16),
            text.slice(16, 20),
            text.slice(20),
        ].join('-')
    }
    return null
}
