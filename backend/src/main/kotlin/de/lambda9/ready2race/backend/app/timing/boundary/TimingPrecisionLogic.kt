package de.lambda9.ready2race.backend.app.timing.boundary

import de.lambda9.ready2race.backend.app.timingConfig.entity.TimingPrecision
import de.lambda9.ready2race.backend.data.Timecode

/**
 * Das Abschneiden offizieller Zeiten auf die eingestellte Genauigkeit, als reine Logik (Muster
 * [TimingApplyLogic]).
 *
 * **Abschneiden, nie kaufmaennisch runden:** die veroeffentlichte Zeit darf nie schneller sein als
 * die gemessene. 1:31.578 wird bei ZEHNTEL zu 1:31.5 -- niemals zu 1:31.6.
 *
 * **Strafen vor dem Abschneiden:** die Uebernahme rechnet erst `Basiszeit + Strafe` und schneidet
 * dann ab (siehe `TimingOfficialTimeService.targetState` -- dort geht bereits die Summe
 * `effectiveMillis` hinein). Wuerde einzeln abgeschnitten und dann addiert, koennten zwei Boote,
 * die auf der veroeffentlichten Genauigkeit zeitgleich sind, durch verschieden fallende Reste
 * wieder auseinanderlaufen.
 *
 * **Enge Zieleinläufe ([refineCloseFinishes]):** Der Rang folgt der gemessenen Zeit, nicht der
 * angezeigten. Fallen zwei Boote eines Laufs auf der eingestellten Stufe auf dieselbe Zeit, obwohl
 * ihre Messung verschieden ist, bekommen genau diese Boote eine feinere Stufe - gerade so fein,
 * dass die Anzeige den Unterschied zeigt („4:05.30“ und „4:05.35“ statt zweimal „4:05.3“). Bis
 * zum 22.12.2026 standen beide mit derselben Zeit und demselben Platz da (Befund N-8 des
 * Regatta-Durchlaufs): Die Anzeige hat entschieden, wer weiterkommt.
 *
 * Ein echter Gleichstand - dieselbe Messung auf die Millisekunde - bleibt ein Gleichstand.
 */
object TimingPrecisionLogic {

    /** Schrittweite der Stufe in Millisekunden. */
    private fun stepMillis(precision: TimingPrecision): Long = when (precision) {
        TimingPrecision.SEKUNDE -> 1000L
        TimingPrecision.ZEHNTEL -> 100L
        TimingPrecision.HUNDERTSTEL -> 10L
        TimingPrecision.MILLISEKUNDE -> 1L
    }

    /**
     * Schneidet [millis] auf [precision] ab (Ganzzahldivision Richtung minus unendlich, damit auch
     * ein -- fachlich nicht vorkommender -- negativer Wert nie "schneller" wuerde).
     */
    fun truncate(millis: Long, precision: TimingPrecision): Long {
        val step = stepMillis(precision)
        return Math.floorDiv(millis, step) * step
    }

    /**
     * Die [Timecode.MillisecondPrecision], mit der ein an den Lauf geschriebener Timecode gerendert
     * wird: genau die eingestellten Stellen, damit am Lauf "1:31.5" steht und nicht "1:31.500".
     */
    fun timecodePrecision(precision: TimingPrecision): Timecode.MillisecondPrecision = when (precision) {
        TimingPrecision.SEKUNDE -> Timecode.MillisecondPrecision.NONE
        TimingPrecision.ZEHNTEL -> Timecode.MillisecondPrecision.ONE
        TimingPrecision.HUNDERTSTEL -> Timecode.MillisecondPrecision.TWO
        TimingPrecision.MILLISEKUNDE -> Timecode.MillisecondPrecision.THREE
    }

    private val finerFirst = listOf(
        TimingPrecision.SEKUNDE,
        TimingPrecision.ZEHNTEL,
        TimingPrecision.HUNDERTSTEL,
        TimingPrecision.MILLISEKUNDE,
    )

    /**
     * Die Stufe je Boot eines Laufs: [base], außer wo sie eine verschiedene Messung verdeckt.
     *
     * [rawMillis] sind die ungeschnittenen Zeiten (Strafe schon enthalten) der Boote EINES Laufs.
     * Boote, deren Zeiten auf [base] zusammenfallen, bilden eine Gruppe; unterscheiden sich ihre
     * Messungen, bekommt die ganze Gruppe die gröbste feinere Stufe, auf der jede verschiedene
     * Messung auch verschieden angezeigt wird (die Gruppe als Ganzes, damit ihre Zeiten
     * nebeneinander dieselbe Stellenzahl tragen). Gemessen wird in Millisekunden, also trennt
     * spätestens MILLISEKUNDE. Boote ohne Eintrag in der Rückgabe gibt es nicht: jedes Boot aus
     * [rawMillis] bekommt seine Stufe.
     */
    fun <K> refineCloseFinishes(rawMillis: Map<K, Long>, base: TimingPrecision): Map<K, TimingPrecision> {
        val finer = finerFirst.dropWhile { it != base }.drop(1)
        return rawMillis.entries
            .groupBy { (_, millis) -> truncate(millis, base) }
            .flatMap { (_, group) ->
                val distinct = group.map { it.value }.distinct()
                val precision = if (distinct.size <= 1) {
                    base
                } else {
                    finer.firstOrNull { step -> distinct.map { truncate(it, step) }.distinct().size == distinct.size }
                        ?: TimingPrecision.MILLISEKUNDE
                }
                group.map { it.key to precision }
            }
            .toMap()
    }
}
