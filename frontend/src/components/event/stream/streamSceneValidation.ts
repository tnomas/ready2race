/**
 * Die Chroma-Farbe einer Szene: `#rgb` oder `#rrggbb` — dieselbe Regel, die der Server an
 * `StreamSceneRequest` prüft. Seit dem Einrichten in der Regie (ADR-0118) speichert jedes Feld
 * für sich; ungültige Eingaben fallen auf den gespeicherten Wert zurück.
 */
export const HEX_COLOR_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/
