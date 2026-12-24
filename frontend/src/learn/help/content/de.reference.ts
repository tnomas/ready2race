import type {HelpContent} from './types.ts'

// Störfälle, Checklisten, Verstehen, Glossar, häufige Fragen – deutsch.

export const incidents: HelpContent['incidents'] = {
    network: {
        title: 'Das Netz ist weg',
        cause: 'WLAN oder Mobilfunk ist ausgefallen oder überlastet. Die App meldet „[[common.error.network]]“ oder zeigt „[[event.liveDashboard.connection.offline]]“.',
        now: [
            'Ruhe bewahren: Was gespeichert war, bleibt gespeichert.',
            'Zeitnahme-Posten nehmen weiter Zeiten. Sie liegen auf dem Gerät und werden nachgesendet. Die Seite nicht schließen.',
            'Alles andere braucht Netz. Wechseln Sie am wichtigsten Gerät auf den Hotspot eines Handys.',
            'Führen Sie Aufrufe, Starts und Zeiten so lange auf Papier mit.',
            'Zurück im Netz: Seite neu laden, Stand prüfen, Papier nachtragen. Nichts doppelt auslösen.',
        ],
        card: 'Posten nehmen weiter Zeiten. Sonst: Hotspot, auf Papier mitschreiben, nach dem Wiederverbinden neu laden und nachtragen.',
        keywords: 'internet wlan offline verbindung ausfall kein empfang mobilfunk störung',
    },
    'device-silent': {
        title: 'Ein Gerät am Posten sendet nicht',
        cause: 'Das Gerät hat kein Netz, der Posten ist entschärft, die Seite ist veraltet oder die App [[apps.ids.timing.name]] ist an der Veranstaltung ausgeschaltet.',
        now: [
            'Am Gerät: Steht dort „noch nicht übertragen“? Dann fehlt nur das Netz. Zeiten weiter nehmen, Seite offen lassen.',
            'Steht dort „[[timing.board.armed.blockedTitle]]“? Schalter eine Sekunde halten.',
            'Seite neu laden. Der Posten bleibt verbunden.',
            'Hilft das nicht: Im [[workplace.names.leitstand]] unter „[[timing.leitstand.tab.devices]]“ den Posten neu teilen und am Gerät den neuen Link öffnen.',
            'Bis dahin die Zeit an diesem Posten von Hand stoppen und später eintragen.',
        ],
        card: 'Netz? Scharf geschaltet? Neu laden. Sonst Posten im Leitstand neu teilen. Solange von Hand stoppen.',
        keywords: 'handy tablet posten erfassung keine zeiten kommt nicht an übertragen',
    },
    'wrong-call': {
        title: 'Der falsche Lauf ist aufgerufen',
        cause: 'Ein Klick auf den falschen Lauf, oder die Automatik hat einen Lauf aufgerufen, der noch nicht dran ist.',
        now: [
            'Am falschen Lauf „[[event.match.call.uncall]]“ wählen.',
            'Den richtigen Lauf mit „[[event.match.call.call]]“ aufrufen.',
            'Prüfen, ob die Anzeigen den richtigen Lauf zeigen.',
        ],
        card: 'Am falschen Lauf „Aufruf zurücknehmen“, dann den richtigen aufrufen.',
        keywords: 'falsch aufgerufen verklickt aufruf zurück vorbereitung',
    },
    'start-missed': {
        title: 'Der Start wurde nicht erfasst',
        cause: 'Die Boote sind unterwegs, aber niemand hat „[[event.competition.execution.match.control.markStarted]]“ gewählt, oder die Startsequenz lief nicht.',
        now: [
            'Sofort „[[event.competition.execution.match.control.markStarted]]“ wählen. Der Lauf steht dann auf „Läuft“.',
            'Die tatsächliche Startzeit notieren, möglichst auf die Zehntelsekunde.',
            'Mit eigener Zeitnahme: Im [[workplace.names.leitstand]] unter „[[timing.leitstand.tab.results]]“ steht am Lauf „[[timing.leitstand.results.manualStart.action]]“. Uhrzeit eintragen; schon erfasste Zielzeiten rechnen danach sofort.',
            'Ohne eigene Zeitnahme: Die Zeiten nach dem Zieleinlauf im Wettkampf unter „[[event.competition.page.tabs.execution]]“ von Hand eintragen.',
        ],
        card: 'Sofort „Start erfassen“, echte Startzeit notieren. Im Leitstand unter Ergebnisse „Start nachtragen“.',
        keywords: 'start vergessen nicht gestartet uhr läuft nicht ist-start',
    },
    'wrong-time': {
        title: 'Eine Zeit ist falsch',
        cause: 'Zu früh oder zu spät getippt, dem falschen Boot zugeordnet oder ein Zahlendreher.',
        now: [
            'Mit eigener Zeitnahme: Im [[workplace.names.leitstand]] unter „[[timing.leitstand.tab.times]]“ die Zeit dem richtigen Boot zuordnen.',
            'Sonst: Wettkampf öffnen, Reiter „[[event.competition.page.tabs.execution]]“, am Lauf „[[event.competition.execution.results.enter]]“ und die Zeit korrigieren.',
            'War das Ergebnis schon freigegeben: Die Korrektur nimmt die Freigabe zurück. Prüfen und erneut freigeben.',
            'Hängt eine Folgerunde am Ergebnis: Besetzung prüfen.',
        ],
        card: 'Zeit im Leitstand neu zuordnen oder im Wettkampf unter Durchführung korrigieren. Danach erneut freigeben.',
        keywords: 'falsche zeit vertippt korrigieren zahlendreher zuordnung falsches boot',
    },
    'finished-by-mistake': {
        title: 'Ein Lauf wurde versehentlich beendet',
        cause: 'Zu früh auf „[[event.competition.execution.match.control.finish]]“ getippt. Bei eingeschalteter Automatik ist dadurch schon der nächste Lauf aufgerufen.',
        now: [
            'Am Steg: Im [[event.liveDashboard.title]] steht nach dem Beenden oben der Hinweis mit „[[event.liveDashboard.control.reopen.action]]“. Das geht, solange aus dem Lauf noch keine nächste Runde entstanden ist.',
            'Im Regattabüro: Am Lauf „[[event.competition.execution.match.control.reopen]]“ wählen. Besteht die nächste Runde schon, vorher diese Runde löschen.',
            'Wurde der nächste Lauf dadurch aufgerufen und ist noch nicht dran: dort „[[event.match.call.uncall]]“.',
            'Den Lauf regulär zu Ende führen.',
        ],
        card: 'Am Steg „Wieder öffnen“, im Büro „Beenden zurücknehmen“. Den zu früh aufgerufenen Folgelauf zurücknehmen.',
        keywords: 'beendet versehentlich zu früh rückgängig wieder öffnen',
    },
    'wrong-published': {
        title: 'Ein falsches Ergebnis ist öffentlich',
        cause: 'Freigegeben, bevor geprüft war, oder die Freigabe ist für die Veranstaltung gar nicht eingeschaltet.',
        now: [
            'Mit Freigabe: Am Lauf „[[event.competition.execution.release.revoke]]“. Das Ergebnis ist sofort nicht mehr öffentlich.',
            'Ohne Freigabe: Den Lauf in Klärung setzen. Er gilt dann als vorläufig.',
            'Ergebnis korrigieren, prüfen, freigeben bzw. Klärung aufheben.',
            'Wurde schon angesagt oder geehrt: Sprecher und Siegerehrung informieren.',
        ],
        card: '„Freigabe zurücknehmen“ oder Lauf in Klärung setzen. Korrigieren. Sprecher informieren.',
        keywords: 'falsch veröffentlicht ergebnis öffentlich zurückziehen freigabe fehler',
    },
    'boat-missing': {
        title: 'Ein Boot fehlt in der Startliste',
        cause: 'Das Team wurde nach dem Fixieren gemeldet, es ist abgemeldet, oder die Runde wurde angelegt, bevor es gemeldet war.',
        now: [
            'Wettkampf öffnen, Reiter „[[event.competition.page.tabs.registrations]]“: Ist das Team gemeldet? Hat es eine Meldungsnummer? Ist es abgemeldet?',
            'Fehlt die Nummer: Unter [[apps.areas.registrations]] „[[event.action.finalizeRegistrations.refinalize]]“ wählen, vergebene Nummern behalten.',
            'Besteht die Runde schon und hat noch keine Ergebnisse: Runde löschen und neu anlegen.',
            'Hat die Runde schon Ergebnisse: Die Wettkampfleitung entscheidet, ob das Boot in einem späteren Lauf mitfährt.',
        ],
        card: 'Gemeldet? Nummer vergeben? Abgemeldet? Erneut fixieren (Nummern behalten), Runde ohne Ergebnisse neu anlegen.',
        keywords: 'team fehlt startliste nicht drauf vergessen nachmeldung nicht gesetzt',
    },
    'session-expired': {
        title: 'Die Anmeldung ist abgelaufen',
        cause: 'Nach sechs Stunden ohne Aktivität endet die Anmeldung. Die App führt zur Anmeldeseite, oder ein Arbeitsplatz zeigt „[[timing.board.banner.unauthorized]]“.',
        now: [
            'Neu anmelden. Die App führt Sie zurück an die Stelle, an der Sie waren.',
            'Eine Eingabe, die Sie gerade begonnen hatten, tragen Sie noch einmal ein.',
            'Geräte an Posten, Boards und Szenen arbeiten mit ihrem eigenen Link und sind nicht betroffen.',
        ],
        card: 'Neu anmelden. Geräte mit eigenem Link (Posten, Boards) sind nicht betroffen.',
        keywords: 'ausgeloggt abgemeldet sitzung session login abgelaufen',
    },
    'stale-display': {
        title: 'Eine Anzeige zeigt einen alten Stand',
        cause: 'Der Bildschirm hat die Verbindung verloren, das Gerät schläft, oder das Ergebnis ist noch nicht freigegeben.',
        now: [
            'Prüfen, ob es wirklich alt ist: Boards zeigen nur freigegebene Ergebnisse.',
            'Am Bildschirm die Seite neu laden.',
            'Netz des Bildschirms prüfen. Energiesparmodus und Bildschirmschoner ausschalten.',
            'Bleibt das Board leer: Wurde sein Link zurückgezogen oder die App [[apps.ids.boards.name]] ausgeschaltet?',
        ],
        card: 'Freigegeben? Seite am Bildschirm neu laden. Netz und Energiesparmodus prüfen.',
        keywords: 'board bildschirm veraltet aktualisiert nicht hängt eingefroren alt',
    },
    forbidden: {
        title: '„Kein Zugriff“ – ein Menüpunkt fehlt oder eine Aktion wird abgelehnt',
        cause: 'Für diese Stelle fehlt Ihnen die Rolle. Oder Ihre Rolle gilt an einer anderen Veranstaltung. Oder die App ist für diese Veranstaltung ausgeschaltet. Öffnen Sie eine Seite, für die das Recht fehlt, führt die App auf Ihre Übersicht und sagt das in einer Einblendung.',
        now: [
            'Prüfen Sie oben, in welcher Veranstaltung Sie sind.',
            'Bitten Sie die Leitung, unter [[apps.frame.settings]] › [[settings.sections.team]] Ihre Rolle zu prüfen.',
            'Nach einer neuen Zuweisung: Seite neu laden.',
            'Am Regattatag: Wer die Rolle hat, übernimmt den Handgriff. Rechte klären Sie danach.',
        ],
        card: 'Richtige Veranstaltung? Leitung prüft die Rolle unter Einstellungen › Team. Neu laden.',
        keywords: '403 keine berechtigung nicht erlaubt verboten fehlt menü unsichtbar rechte',
    },
    'organizer-choice': {
        title: 'Die App verlangt „[[organizer.choice.choose]]“',
        cause: 'Ihr Konto arbeitet für mehrere Ausrichter. Außerhalb einer Veranstaltung muss die App wissen, für welchen Sie gerade arbeiten.',
        now: [
            'Wählen Sie oben in der Seitenleiste den Ausrichter.',
            'Die Wahl bleibt auf diesem Gerät, bis Sie sie ändern.',
            'In einer Veranstaltung ist nichts zu wählen: Sie gehört genau einem Ausrichter.',
        ],
        card: 'Oben in der Seitenleiste den Ausrichter wählen.',
        keywords: 'veranstalter wählen mandant auswahl welcher ausrichter mehrere',
    },
    'app-missing': {
        title: 'Eine App ist verschwunden',
        cause: 'Die App ist für diese Veranstaltung nicht eingeschaltet. Die Seite zeigt dann „[[apps.inactive.action]]“ oder nennt, wer sie einschalten kann.',
        now: [
            'Wer die Veranstaltung einrichtet, schaltet die App unter [[apps.frame.settings]] › [[settings.sections.apps]] ein.',
            'Die Daten der App sind nicht weg. Geräte-Links arbeiten wieder, sobald die App an ist.',
        ],
        card: 'Unter Einstellungen › Apps wieder einschalten. Daten und Links bleiben.',
        keywords: 'app fehlt nicht aktiviert ausgeschaltet verschwunden deaktiviert',
    },
    'club-cannot-enter': {
        title: 'Ein Verein kann nicht melden',
        cause: 'Die Veranstaltung ist nicht veröffentlicht, der Meldezeitraum hat nicht begonnen oder ist vorbei, oder der Verein ist noch nicht freigegeben.',
        now: [
            'Unter [[apps.frame.settings]] › [[settings.sections.publication]] prüfen: „[[settings.setup.published.label]]“ an?',
            'Unter [[apps.frame.settings]] › [[settings.sections.registrations]] den „[[settings.raceOffice.registrationPeriod.label]]“ prüfen.',
            'Nach dem Meldeschluss: Nimmt der Wettkampf Nachmeldungen an?',
            'Ist der Verein neu? Dann muss ihn der Betreiber freigeben.',
        ],
        card: 'Veröffentlicht? Meldezeitraum offen? Wettkampf nimmt Nachmeldungen? Verein freigegeben?',
        keywords: 'verein meldung geht nicht geschlossen anmeldung nicht möglich',
    },
    'next-round-blocked': {
        title: 'Die nächste Runde lässt sich nicht anlegen',
        cause: 'Es fehlen Platzierungen, ein Lauf ist in Klärung, oder die Meldungen sind nicht fixiert. Die App nennt den Grund im Reiter „[[event.competition.page.tabs.execution]]“.',
        now: [
            'Den Hinweis im Reiter „[[event.competition.page.tabs.execution]]“ lesen.',
            'Fehlende Ergebnisse eintragen, Klärungen aufheben.',
            'Ein geteilter Platz hält die Runde nur auf, wenn von ihm abhängt, wer weiterkommt: Der Hinweis nennt Lauf und Platz. Gleichstand entscheiden (Zielfoto, Los) und im Ergebnis die Plätze von Hand setzen.',
            'Startet in einem Lauf nur ein Boot, fehlt auch dort Platz 1: Der Hinweis bietet „[[event.competition.execution.soloMatches.name]]“ an.',
            'Sind die Meldungen nicht fixiert: unter [[apps.areas.registrations]] fixieren.',
            'Danach „[[event.competition.execution.nextRound.create]]“.',
        ],
        card: 'Hinweis unter Durchführung lesen: Ergebnisse vollständig? Klärung offen? Meldungen fixiert?',
        keywords: 'folgerunde finale geht nicht anlegen blockiert fehlt',
    },
    'mail-missing': {
        title: 'Eine E-Mail kommt nicht an',
        cause: 'Die E-Mail liegt im Spam-Ordner, die Adresse hat einen Tippfehler, oder der Versand läuft noch.',
        now: [
            'Spam-Ordner prüfen. Der Absender ist der Name des Ausrichters.',
            'Adresse prüfen: am Konto bzw. an der Person.',
            'Einladung erneut senden. Rechnungen brauchen nach dem Erstellen einige Minuten.',
            'Bleibt alles aus: Der Betreiber prüft den Versand der Plattform.',
        ],
        card: 'Spam prüfen, Adresse prüfen, erneut senden.',
        keywords: 'email mail kommt nicht einladung rechnung nicht erhalten spam',
    },
    'provider-away': {
        title: 'Der Materialanbieter ist nicht erreichbar',
        cause: 'Anfragen sind offen, ein Boot ist ausgefallen oder ein Team steht ohne Stück da, und beim Anbieter geht niemand ans Telefon.',
        now: [
            'Öffnen Sie [[apps.ids.material.name]] und wählen Sie den Anbieter. Wer die Veranstaltung einrichtet, darf dort für ihn handeln.',
            'Unter „[[apps.areas.requests]]“ die offenen Anfragen entscheiden, mit Rücksicht auf die geplante Anzahl.',
            'Unter „[[apps.areas.assignment]]“ ein freies Stück zuteilen; fällt ein Boot nur für einen Lauf aus, dort eine „[[material.assignment.exception]]“ eintragen.',
            'Einen Schaden auf Papier notieren: Die Schadensakte pflegt nur der Anbieter.',
            'Den Anbieter danach informieren. An jeder Zeile steht, dass der Ausrichter gehandelt hat.',
        ],
        card: 'Materialvermietung öffnen, für den Anbieter entscheiden und zuteilen, Schäden auf Papier, danach informieren.',
        keywords:
            'anbieter verleiher leihboot nicht erreichbar telefon ausfall ersatzboot zuteilen vertreten',
    },
}

export const checklists: HelpContent['checklists'] = {
    'week-before': {
        title: 'Eine Woche vorher',
        intro: 'Für die Wettkampfleitung. Was jetzt steht, muss am Regattatag niemand mehr suchen.',
        items: [
            'Meldeschluss ist vorbei, Meldungen sind geprüft und fixiert.',
            'Jeder Wettkampf hat eine Rundenplanung.',
            'Jeder Lauf hat einen Platz im Zeitplan. Der Zeitplan ist einmal durchgespielt.',
            'Rechnungen für die Meldungen sind erstellt.',
            'Team steht: Jede Person hat ihre Rolle und hat sich einmal angemeldet.',
            'Zeitnahme ist eingerichtet: System gewählt, Posten angelegt, Abläufe gehört.',
            'Boards sind gebaut und auf den echten Bildschirmen geprüft.',
            'Livestream: Szene eingebunden und im Probemodus geprobt.',
            'Helfer sind eingeteilt und kennen ihre Schicht.',
            'Leihmaterial: Anfragen entschieden, Vergabe geschlossen, Stücke zugeteilt.',
            'Urkundenvorlage ist auf dem echten Papier probegedruckt.',
            'Notfallkarte und Checklisten sind gedruckt.',
        ],
    },
    'day-before': {
        title: 'Am Vortag',
        intro: 'Vor Ort, mit den Geräten, die morgen im Einsatz sind.',
        items: [
            'WLAN und Mobilfunk an Steg, Start, Ziel und Regattabüro geprüft.',
            'Ein Hotspot als Reserve liegt bereit.',
            'Alle Geräte geladen, Ladegeräte und Powerbanks vor Ort.',
            'Jedes Posten-Gerät ist verbunden und hat eine Probezeit gesendet.',
            'Startsequenz mit Ton über die Anlage gehört.',
            'Jeder Bildschirm zeigt sein Board. Energiesparmodus ist aus.',
            'Nachmeldungen sind eingearbeitet, erneut fixiert mit behaltenen Nummern.',
            'Die erste Runde der ersten Wettkämpfe ist angelegt, Startlisten sind geprüft.',
            'Startlisten und Zeitplan liegen ausgedruckt im Regattabüro.',
            'Geklärt: Wer ruft auf, wer beendet, wer gibt frei.',
            'Teilnehmerbänder liegen sortiert zur Ausgabe bereit.',
        ],
    },
    morning: {
        title: 'Am Morgen des Regattatags',
        intro: 'Eine Stunde vor dem ersten Start.',
        items: [
            'Richtige Veranstaltung geöffnet, auf jedem Gerät.',
            'Alle angemeldet. Die Anmeldung hält sechs Stunden ohne Aktivität.',
            'Leitstand: alle Posten verbunden.',
            'Schiedsrichter-Dashboard zeigt den ersten Lauf.',
            'Sprecher-Board ist live verbunden.',
            'Boards laufen. Kein Hinweis von gestern steht mehr.',
            'Livestream: Probemodus ist aus.',
            'Check-in ist besetzt und scannt.',
            'Ummeldungen und Abmeldungen vom Morgen sind eingetragen.',
            'Erster Lauf des Tages wird von Hand aufgerufen.',
        ],
    },
    'after-event': {
        title: 'Nach dem letzten Lauf',
        intro: 'Bevor alle nach Hause gehen.',
        items: [
            'Kein Lauf steht mehr auf „In Vorbereitung“, „Läuft“ oder „Klärung“.',
            'Alle Ergebnisse sind freigegeben.',
            'Kein Posten-Gerät hält noch unübertragene Zeiten.',
            'Urkunden sind erzeugt, Siegerehrung ist vorbereitet.',
            'Rechnungen für Nachmeldungen sind erstellt.',
            'Schäden am Leihmaterial sind erfasst.',
            'Hinweis für alle ist entfernt.',
            'Geliehene Geräte sind abgemeldet, geteilte Links zurückgezogen.',
            'Notiert, was beim nächsten Mal anders laufen soll.',
        ],
    },
    'desk-office': {
        title: 'Arbeitsplatz Regattabüro',
        intro: 'Für Meldestelle und Wettkampfleitung am Regattatag.',
        items: [
            'Rechner am Strom, Drucker funktioniert.',
            'Geöffnet: [[apps.ids.raceOffice.name]] › [[apps.areas.raceDay]].',
            'Band „[[event.raceDay.band.title]]“ zeigt den ersten Lauf unter „[[event.raceDay.band.next]]“.',
            'Bekannt, ob die Automatik an ist.',
            'Startlisten und Zeitplan auf Papier griffbereit.',
            'Formular oder Zettel für Ummeldungen und Abmeldungen liegt aus.',
            'Telefonnummern von Steg, Zeitnahme und Sprecher liegen bereit.',
            'Notfallkarte hängt sichtbar.',
        ],
    },
    'desk-timing': {
        title: 'Arbeitsplatz Zeitnahme',
        intro: 'Für die Zeitnahme-Leitung und jeden Posten.',
        items: [
            'Leitstand geöffnet, im eigenen Fenster.',
            'Jeder Posten ist besetzt. Jedes Gerät zeigt den richtigen Posten.',
            'Jedes Gerät: geladen, Bildschirm bleibt an, Ton an.',
            'Probezeit von jedem Posten im Leitstand angekommen.',
            'Posten wissen: lieber eine Zeit ohne Zuordnung als keine.',
            'Posten wissen: bei „noch nicht übertragen“ die Seite offen lassen.',
            'Stoppuhr und Zettel als Reserve an Start und Ziel.',
            'Geklärt, wer Zeiten ohne Boot zuordnet.',
        ],
    },
    'desk-referee': {
        title: 'Arbeitsplatz Schiedsrichter',
        intro: 'Am Steg, mit dem Tablet.',
        items: [
            'Dashboard geöffnet, verbunden.',
            'Tablet geladen, in der Sonne lesbar, gegen Wasser geschützt.',
            'Erster Lauf steht als nächster da, Aufstellung geprüft.',
            'Geklärt: Wer erfasst den Start, wer beendet den Lauf.',
            'Bekannt, wie ein Lauf in Klärung gesetzt wird.',
            'Startliste auf Papier als Reserve.',
        ],
    },
    'desk-speaker': {
        title: 'Arbeitsplatz Sprecher',
        intro: 'Am Mikrofon.',
        items: [
            'Sprecher-Board geöffnet, „[[speaker.connection.live]]“.',
            'Größe und Farben passen zum Bildschirm.',
            'Zeitplan auf Papier als Reserve.',
            'Bekannt, woran vorläufige Ergebnisse zu erkennen sind.',
            'Draht zum Regattabüro steht: Telefon oder Funk.',
        ],
    },
    'desk-director': {
        title: 'Arbeitsplatz Regie',
        intro: 'Am Streaming-Rechner.',
        items: [
            'Regie geöffnet, im eigenen Fenster.',
            'Szene ist als Browserquelle eingebunden und sichtbar.',
            '„[[event.stream.director.trial.title]]“ ist aus.',
            'Beim ersten Aufruf geprüft: Startliste erscheint.',
            'Bekannt: Ergebnisse erscheinen erst nach der Freigabe.',
        ],
    },
    'desk-displays': {
        title: 'Arbeitsplatz Anzeigen',
        intro: 'Für alle Bildschirme am Gelände.',
        items: [
            'Jeder Bildschirm zeigt sein Board in voller Größe.',
            'Energiesparmodus und Bildschirmschoner sind aus.',
            'Uhr auf den Boards stimmt.',
            'Kein alter Hinweis steht mehr.',
            'Bekannt, wo man einen Hinweis für alle schaltet.',
            'Links der Boards liegen bereit, falls ein Gerät getauscht wird.',
        ],
    },
    'desk-helpers': {
        title: 'Arbeitsplatz Check-in und Ausgabe',
        intro: 'Für Helferinnen und Helfer mit der Helfer-App.',
        items: [
            'Handy geladen, Helfer-App geöffnet, angemeldet.',
            'Richtige Veranstaltung gewählt.',
            'Kamera erlaubt, ein Probe-Scan hat geklappt.',
            'Die Zeile „Aufgabe: …“ über der Kamera stimmt.',
            'Bekannt, wie man einen Code von Hand eingibt und wo die Hilfe ist (Fragezeichen oben rechts).',
            'Bekannt, wohin unklare Fälle gehen: zur Meldestelle.',
        ],
    },
}

export const concepts: HelpContent['concepts'] = {
    levels: {
        title: 'Plattform, Ausrichter, Veranstaltung',
        summary:
            'Drei Ebenen, jede mit eigenen Daten. Wer das einmal verstanden hat, weiß, wo er etwas ändern muss – und für wen die Änderung gilt.',
        blocks: [
            {
                paragraphs: [
                    'Die Plattform ist die Software als Ganzes. Auf ihr arbeiten ein oder mehrere Ausrichter. Jeder Ausrichter richtet Veranstaltungen aus.',
                    'Wer „Veranstalter“ sagt, meint in dieser App den Ausrichter: den Verein oder Verband, der Regatten ausrichtet.',
                ],
            },
            {
                heading: 'Was allen gemeinsam gehört: die Plattform',
                list: [
                    'Konten. Eine Person hat ein Konto, gleich für wie viele Ausrichter oder Vereine sie arbeitet.',
                    'Vereine und ihre Personen. Ein Verein pflegt seine Athletinnen und Athleten einmal und meldet sie bei jedem Ausrichter.',
                    'Materialanbieter und ihre Flotten. Jede Veranstaltung kann Anbieter einladen oder einen neuen anlegen.',
                    'Die festen Rollen wie „[[job.COMPETITION_MANAGEMENT.name]]“ oder „[[job.TIMEKEEPER.name]]“. Sie heißen überall gleich und bedeuten überall dasselbe.',
                    'Das Erscheinungsbild der Plattform und der Mailserver.',
                ],
                paragraphs: [
                    'Das alles pflegt der Betreiber der Plattform im Bereich „[[platform.area]]“.',
                ],
            },
            {
                heading: 'Was ein Ausrichter über alle seine Veranstaltungen hinweg hat',
                list: [
                    'Seine Veranstaltungen. Nur er legt sie an und löscht sie.',
                    'Kataloge: Kategorien, Gebühren, Teilnehmertypen und was sonst in Auswahllisten steht.',
                    'Vorlagen: für Wettkämpfe und ihre Rundenabläufe, für Dokumente, Urkunden, Zeitnahme und Arbeitsarten der Helfer.',
                    'Vorgaben: Bankverbindung und Kontakt, die jede Veranstaltung erbt, solange sie keine eigenen hat.',
                    'Eigene Rollen, wenn die festen nicht passen.',
                    'Mailvorlagen und der Absender der E-Mails.',
                    'Sein Auftritt: Name, Logo, Farben und die Einstiegsseite mit allen seinen veröffentlichten Veranstaltungen.',
                    'Rechnungen und die fortlaufende Rechnungsnummer.',
                    'Seine Mitglieder: Wer beim Ausrichter eine Rolle hat, hat sie in jeder seiner Veranstaltungen.',
                ],
                paragraphs: [
                    'Das alles steht im Bereich „[[organizer.area.title]]“, außerhalb einer Veranstaltung. Einmal gepflegt, steht es in jeder Veranstaltung bereit.',
                ],
            },
            {
                heading: 'Was nur zu einer Veranstaltung gehört',
                list: [
                    'Name, Ort, Tage, Veröffentlichung und Meldezeitraum.',
                    'Die Auswahl der Apps.',
                    'Wettkämpfe, Runden, Läufe und der Zeitplan.',
                    'Meldungen, Ummeldungen, Abmeldungen und Nachweise.',
                    'Die Einrichtung der Zeitnahme: Strecke, Posten, Geräte.',
                    'Boards, Szenen des Livestreams, Schichten und Aufgaben.',
                    'Ergebnisse und Urkunden.',
                    'Das Team der Veranstaltung: Rollen, die nur hier gelten.',
                    'Materialvermietung: eingeladene Anbieter, gemeldeter Bedarf und Angebote.',
                ],
                paragraphs: [
                    'Das alles steht in der Veranstaltung selbst und hinter ihrem Zahnrad.',
                ],
            },
            {
                heading: 'Wo ändere ich was?',
                table: {
                    head: ['Ich will …', 'Ebene', 'Dort'],
                    rows: [
                        [
                            'eine Gebühr für alle künftigen Regatten ändern',
                            'Ausrichter',
                            '[[organizer.area.templatesOffice]]',
                        ],
                        [
                            'die Gebühr eines Wettkampfs dieser Regatta ändern',
                            'Veranstaltung',
                            '[[apps.ids.raceOffice.name]] › [[apps.areas.planning]]',
                        ],
                        [
                            'jemandem für eine einzige Regatta die Zeitnahme geben',
                            'Veranstaltung',
                            '[[apps.frame.settings]] › [[settings.sections.team]]',
                        ],
                        [
                            'jemandem für alle unsere Regatten die Zeitnahme geben',
                            'Ausrichter',
                            '[[organizer.area.members]]',
                        ],
                        ['Logo und Farben ändern', 'Ausrichter', '[[organizer.area.appearance]]'],
                        [
                            'die Bankverbindung für alle Rechnungen hinterlegen',
                            'Ausrichter',
                            '[[organizer.area.templatesOffice]]',
                        ],
                        [
                            'für eine Regatta ein anderes Konto nutzen',
                            'Veranstaltung',
                            '[[apps.frame.settings]] › [[settings.sections.cash]]',
                        ],
                        [
                            'einen Verein freigeben oder zusammenführen',
                            'Plattform',
                            '[[navigation.titles.clubs]]',
                        ],
                        [
                            'einen neuen Ausrichter anlegen',
                            'Plattform',
                            '[[platform.organizers.title]]',
                        ],
                        [
                            'einen Bootsverleih neu aufnehmen',
                            'Plattform',
                            '[[navigation.titles.materialAdmin]]',
                        ],
                    ],
                },
            },
            {
                heading: 'Was ein Ausrichter nicht sieht',
                paragraphs: [
                    'Kein Ausrichter sieht die Veranstaltungen, Kataloge, Vorlagen, Rollen oder Rechnungen eines anderen.',
                    'Konten und Vereine sind dagegen gemeinsam: Ein Verein, der bei zwei Ausrichtern meldet, ist derselbe Verein mit denselben Personen.',
                ],
            },
            {
                heading: 'Woran erkenne ich, wo ich bin?',
                paragraphs: [
                    'Steht oben der Name einer Veranstaltung, arbeiten Sie in ihr. Alles, was Sie dort ändern, gilt nur für sie.',
                    'Außerhalb einer Veranstaltung zeigt die Seitenleiste die Bereiche „[[organizer.area.title]]“ und – nur für Betreiber – „[[platform.area]]“.',
                    'Gibt es auf Ihrer Plattform nur einen Ausrichter, merken Sie von der mittleren Ebene wenig: Sie ist dann einfach „Ihre“ Verwaltung.',
                ],
            },
        ],
        keywords:
            'veranstalter mandant mandanten mandantenfähigkeit global ebenen hierarchie organisation tenant wem gehört was gilt wo übergreifend',
    },
    rights: {
        title: 'Wer darf was: Rollen und wo sie gelten',
        summary: 'Eine Rolle sagt, was jemand darf. Wo sie zugewiesen ist, sagt, wo es gilt.',
        blocks: [
            {
                paragraphs: [
                    'Jedes Konto bekommt eine oder mehrere Rollen. Dieselbe Rolle kann an drei Stellen zugewiesen sein – und reicht dann unterschiedlich weit.',
                ],
            },
            {
                heading: 'Die festen Rollen',
                table: {
                    head: ['Rolle', 'Darf'],
                    rows: [
                        [
                            '[[job.ORGANIZER_MANAGEMENT.name]]',
                            '[[job.ORGANIZER_MANAGEMENT.description]]',
                        ],
                        [
                            '[[job.COMPETITION_MANAGEMENT.name]]',
                            '[[job.COMPETITION_MANAGEMENT.description]]',
                        ],
                        [
                            '[[job.REGISTRATION_OFFICE.name]]',
                            '[[job.REGISTRATION_OFFICE.description]]',
                        ],
                        ['[[job.FINANCE.name]]', '[[job.FINANCE.description]]'],
                        ['[[job.JUDGE.name]]', '[[job.JUDGE.description]]'],
                        ['[[job.TIMEKEEPER.name]]', '[[job.TIMEKEEPER.description]]'],
                        ['[[job.DISPLAYS.name]]', '[[job.DISPLAYS.description]]'],
                        ['[[job.ANNOUNCER.name]]', '[[job.ANNOUNCER.description]]'],
                        ['[[job.STREAM_DIRECTOR.name]]', '[[job.STREAM_DIRECTOR.description]]'],
                        [
                            '[[job.HELPER_COORDINATION.name]]',
                            '[[job.HELPER_COORDINATION.description]]',
                        ],
                        ['[[job.HELPER_CHECK_IN.name]]', '[[job.HELPER_CHECK_IN.description]]'],
                        [
                            '[[job.HELPER_REQUIREMENTS.name]]',
                            '[[job.HELPER_REQUIREMENTS.description]]',
                        ],
                        [
                            '[[job.HELPER_ACCESS_PASS.name]]',
                            '[[job.HELPER_ACCESS_PASS.description]]',
                        ],
                        ['[[job.HELPER_CATERING.name]]', '[[job.HELPER_CATERING.description]]'],
                        [
                            '[[job.CLUB_REPRESENTATIVE.name]]',
                            '[[job.CLUB_REPRESENTATIVE.description]]',
                        ],
                        ['[[job.MATERIAL_PROVIDER.name]]', '[[job.MATERIAL_PROVIDER.description]]'],
                        ['[[job.ADMIN.name]]', '[[job.ADMIN.description]]'],
                    ],
                },
            },
            {
                heading: 'Wo eine Rolle gilt',
                list: [
                    'An einer Veranstaltung zugewiesen: gilt nur dort. Richtig für Helfer, Schiedsrichter, Zeitnahme eines Wochenendes.',
                    'Beim Ausrichter zugewiesen: gilt in allen seinen Veranstaltungen, auch in künftigen. Richtig für das feste Team.',
                    'Plattformweit zugewiesen: gilt bei jedem Ausrichter. Das ist der Betreiber.',
                ],
            },
            {
                heading: 'Regeln, die man kennen sollte',
                list: [
                    'Wer die Rolle einer App hat, bedient sie und richtet sie ein. Die Zeitnahme stellt die Zeitnahme ein, die Kasse die Kasse.',
                    'Veranstaltungen anlegen und löschen, Kataloge, Vorlagen und eigene Rollen ändern: Das geht nur mit einer Rolle beim Ausrichter, nie aus einer Rolle an einer Veranstaltung.',
                    'Sie vergeben nur Rollen, deren Rechte Sie selbst haben – und nur dort, wo Sie sie haben.',
                    'Vereine und Anbieter haben Rechte „im eigenen Bereich“: Sie sehen und ändern nur ihren Verein bzw. ihr Material.',
                    'Lesen heißt nicht ändern. Bereiche, die Sie nur lesen dürfen, tragen den Vermerk „[[apps.frame.readOnly]]“.',
                    'Eine abgeschaltete App sieht niemand, gleich mit welcher Rolle.',
                ],
            },
            {
                heading: 'Eigene Rollen',
                paragraphs: [
                    'Passt keine feste Rolle, legt der Ausrichter unter „[[organizer.area.members]]“ eine eigene an. Sie gehört ihm und ist nur bei ihm vergebbar.',
                ],
            },
        ],
        keywords:
            'rechte berechtigung rolle job zugriff geltungsbereich privileg darf nicht erlaubt admin scope zuweisung',
    },
    lifecycle: {
        title: 'Der Weg einer Veranstaltung',
        summary: 'Von der Idee bis zur Urkunde: fünf Abschnitte, jeder mit seinen Handgriffen.',
        blocks: [
            {
                heading: '1. Aufsetzen',
                paragraphs: [
                    'Veranstaltung anlegen oder aus einer früheren übernehmen. Apps wählen. Team zusammenstellen. Noch ist nichts öffentlich.',
                ],
            },
            {
                heading: '2. Planen',
                paragraphs: [
                    'Wettkämpfe mit Besetzung und Gebühren anlegen. Runden planen. Zeitnahme, Boards und Livestream einrichten. Helfer einteilen.',
                ],
            },
            {
                heading: '3. Melden',
                paragraphs: [
                    'Veröffentlichen und Meldezeitraum öffnen. Vereine melden. Nach dem Meldeschluss prüfen, fixieren, Rechnungen erstellen. Dann den Zeitplan aufstellen.',
                ],
            },
            {
                heading: '4. Regattatag',
                paragraphs: [
                    'Runden anlegen, Läufe aufrufen, starten, Zeiten nehmen, beenden, freigeben. Folgerunden anlegen. Bei Verzug den Zeitplan verschieben.',
                ],
            },
            {
                heading: '5. Abschließen',
                paragraphs: [
                    'Ergebnisse prüfen, Urkunden erzeugen, Nachmeldungen abrechnen, Schäden festhalten. Die Veranstaltung ist der Ausgangspunkt für das nächste Jahr.',
                ],
            },
            {
                heading: 'Was sich nicht umkehren lässt',
                list: [
                    'Verschickte E-Mails und Rechnungen.',
                    'Meldungsnummern von Teams, die schon in Läufen stehen.',
                    'Ob eine Veranstaltung im Challenge-Modus läuft: Das wird beim Anlegen festgelegt.',
                ],
                paragraphs: [
                    'Fast alles andere lässt sich zurücknehmen: Aufruf, Beenden, Freigabe, Abmeldung, Veröffentlichung.',
                ],
            },
        ],
        keywords: 'ablauf phasen reihenfolge wann was zuerst überblick prozess fahrplan',
    },
    'match-states': {
        title: 'Die Zustände eines Laufs',
        summary:
            'Jeder Lauf ist in genau einem Zustand. Alle Anzeigen lesen ihn an derselben Stelle ab.',
        blocks: [
            {
                table: {
                    head: ['Zustand', 'Bedeutet', 'So kommt er zustande'],
                    rows: [
                        [
                            '[[event.match.status.upcoming]]',
                            'Geplant, noch nicht dran.',
                            'Der Lauf steht im Zeitplan.',
                        ],
                        [
                            '[[event.match.status.preparing]]',
                            'Die Boote gehen aufs Wasser. Alle Anzeigen zeigen den Lauf.',
                            '„[[event.match.call.call]]“',
                        ],
                        [
                            '[[event.match.status.runningPlain]]',
                            'Das Rennen läuft.',
                            '„[[event.competition.execution.match.control.markStarted]]“ oder die Startsequenz',
                        ],
                        [
                            '[[event.match.status.clarification]]',
                            'Strittig. Das Ergebnis ist vorläufig, der Betrieb geht weiter.',
                            '„[[event.liveDashboard.clarification.set]]“',
                        ],
                        [
                            '[[event.match.status.finished]]',
                            'Abgeschlossen. Das Ergebnis zählt.',
                            '„[[event.competition.execution.match.control.finish]]“',
                        ],
                        [
                            '[[event.match.status.cancelled]]',
                            'Findet nicht statt.',
                            'Im Zeitplan abgesagt.',
                        ],
                    ],
                },
            },
            {
                heading: 'Drei Besonderheiten',
                list: [
                    'Freilos: ein Lauf ohne Gegner. Kein eigener Zustand – das Team kommt weiter, ohne zu fahren.',
                    'Abgemeldet: Das Boot steht in der Liste, ohne Platz und am Ende. Es startet nicht.',
                    'Freigegeben: kein Zustand des Laufs, sondern des Ergebnisses. Ein beendeter Lauf kann öffentlich noch „[[results.resultPending]]“ zeigen.',
                ],
            },
            {
                heading: 'Jeder Schritt hat einen Weg zurück',
                list: [
                    '„[[event.match.call.uncall]]“ macht aus „In Vorbereitung“ wieder „Anstehend“.',
                    '„[[event.competition.execution.match.control.reopen]]“ öffnet einen beendeten Lauf wieder.',
                    '„[[event.liveDashboard.clarification.resolve]]“ beendet die Klärung.',
                    '„[[event.competition.execution.release.revoke]]“ nimmt ein Ergebnis aus der Öffentlichkeit.',
                ],
            },
        ],
        keywords:
            'status zustand in vorbereitung läuft beendet klärung anstehend aktiv am start aktivieren laufstatus',
    },
    numbers: {
        title: 'Startnummer und Meldungsnummer',
        summary: 'Zwei Zahlen an einem Boot. Sie sehen gleich aus und bedeuten Verschiedenes.',
        blocks: [
            {
                table: {
                    head: ['', 'Meldungsnummer', 'Startnummer'],
                    rows: [
                        ['Gilt für', 'den ganzen Wettkampf', 'einen einzelnen Lauf'],
                        ['Entsteht', 'beim Fixieren der Meldungen', 'beim Anlegen der Runde'],
                        [
                            'Ändert sich',
                            'nicht mehr, sobald das Team in einem Lauf steht',
                            'von Runde zu Runde',
                        ],
                        [
                            'Dient',
                            'der Verwaltung und der Zuteilung von Leihmaterial',
                            'dem Erkennen auf dem Wasser, an Start und Ziel',
                        ],
                    ],
                },
            },
            {
                heading: 'Die Regel der Veranstaltung',
                paragraphs: [
                    'Ohne besondere Regel vergibt die App die Startnummer je Lauf nach der Setzposition: 1, 2, 3 …',
                    'Mit „[[settings.raceOffice.teamNumbers.label]]“ trägt ein Boot in jedem Lauf seine Meldungsnummer. Das ist richtig, wenn die Nummer am Boot klebt – etwa bei Leihbooten.',
                    'Die Regel wirkt beim Anlegen neuer Runden. Bestehende Läufe behalten, was sie haben.',
                ],
            },
            {
                heading: 'Und die „Bahn“?',
                paragraphs: [
                    'Den Begriff gibt es in der App nicht mehr. Wo früher „Bahn“ stand, steht heute die Startnummer.',
                ],
            },
        ],
        keywords:
            'bahn bahnnummer bootsnummer bugnummer teamnummer nummer startplatz lane bib unterschied',
    },
    shortcuts: {
        title: 'Tastatur und Schnellsprung',
        summary: 'Wenige Tasten, die viel Klicken sparen.',
        blocks: [
            {
                table: {
                    head: ['Taste', 'Wirkung'],
                    rows: [
                        ['/', 'öffnet den [[quickJump.label]]'],
                        ['Pfeil auf, Pfeil ab', 'wählt im [[quickJump.label]] einen Treffer'],
                        ['Enter', 'springt zum Treffer; speichert ein Feld der Einstellungen'],
                        [
                            'Esc',
                            'schließt den [[quickJump.label]]; verwirft die Eingabe in einem Feld der Einstellungen',
                        ],
                        [
                            'Tab',
                            'geht zum nächsten Feld; speichert dabei das verlassene Feld der Einstellungen',
                        ],
                    ],
                },
            },
            {
                heading: 'Was der Schnellsprung findet',
                list: [
                    'Bereiche der Apps, zum Beispiel „[[apps.areas.raceDay]]“.',
                    'Wettkämpfe nach Rennnummer oder Namen.',
                    'Einzelne Einstellungen.',
                    'Andere Veranstaltungen.',
                    'Anleitungen dieser Hilfe.',
                ],
            },
            {
                paragraphs: [
                    'In den Arbeitsplätzen von Zeitnahme und Regie gibt es keinen [[quickJump.label]]: Dort gehören die Tasten dem Arbeitsplatz.',
                ],
            },
        ],
        keywords: 'tastenkürzel shortcut hotkey suche lupe slash tastatur schnell',
    },
}

export const glossary: HelpContent['glossary'] = [
    {
        term: 'Abmeldung',
        also: ['Streichung', 'Rückzug', 'DNS'],
        text: 'Ein gemeldetes Boot startet nicht. Es bleibt in den Listen stehen, ohne Platz und am Ende. Gebühren bleiben.',
    },
    {
        term: 'App',
        also: ['Modul', 'Bereich'],
        text: 'Ein Arbeitsbereich in einer Veranstaltung, zum Beispiel Regattabüro, Zeitnahme oder Anzeigen. Je Veranstaltung ein- und ausschaltbar.',
    },
    {
        term: 'Arbeitsplatz',
        also: ['Vollbild'],
        text: 'Eine Anwendung im eigenen Fenster: Leitstand, Posten, Regie, Sprecher.',
    },
    {
        term: 'Aufrufen',
        also: ['aktivieren', 'Am Start', 'Laufende Läufe'],
        text: 'Einen Lauf ankündigen. Er ist danach „In Vorbereitung“. Das Gegenstück heißt „Aufruf zurücknehmen“.',
    },
    {
        term: 'Ausrichter',
        also: ['Veranstalter', 'Mandant', 'Organisator'],
        text: 'Der Verein oder Verband, der Veranstaltungen ausrichtet. Ihm gehören Kataloge, Vorlagen, eigene Rollen und Rechnungen.',
    },
    {
        term: 'Band „Jetzt“',
        also: ['Betrieb'],
        text: 'Der Kopf des Renntags: was in Vorbereitung ist, läuft oder in Klärung steht, und was als Nächstes kommt.',
    },
    {
        term: 'Bedingungen',
        also: ['Nachweise', 'Teilnahmebedingungen', 'Lizenz', 'Attest'],
        text: 'Was eine Person vorlegen muss, um starten zu dürfen. Je Veranstaltung festgelegt, je Person abgehakt.',
    },
    {
        term: 'Betreiber',
        also: ['Admin', 'Administrator', 'Superadmin'],
        text: 'Wer die Plattform betreibt: legt Ausrichter an, pflegt Konten, Vereine und Anbieter, arbeitet bei jedem Ausrichter.',
    },
    {
        term: 'Board',
        also: ['Anzeige', 'Bildschirm', 'Infoscreen', 'Anzeigetafel'],
        text: 'Eine Bildschirmseite aus Kacheln mit eigenem Link für einen Bildschirm am Gelände.',
    },
    {
        term: 'Check-in',
        also: ['Einchecken', 'Check-out'],
        text: 'Das Protokoll, wann ein Boot aufs Wasser geht und zurückkommt. Es greift nicht in den Ablauf der Läufe ein.',
    },
    {
        term: 'Dieses Gerät',
        text: 'Einstellungen, die nur in diesem Browser gelten, etwa Schriftgröße oder Töne.',
    },
    {
        term: 'Einrichten',
        also: ['Setup', 'Konfiguration'],
        text: 'Der Zustand eines Arbeitsplatzes, in dem man ihn einstellt: im Leitstand die Strecke, in der Regie die Szene.',
    },
    {
        term: 'Fixieren',
        also: ['Festschreiben', 'Meldungen abschließen'],
        text: 'Der Schritt nach dem Meldeschluss, der jedem Team seine Meldungsnummer gibt. Voraussetzung für das Anlegen von Runden.',
    },
    {
        term: 'Freigabe',
        also: ['veröffentlichen'],
        text: 'Ein Ergebnis öffentlich machen. Nur nötig, wenn die Veranstaltung es so eingestellt hat. Jede Korrektur nimmt sie zurück.',
    },
    {
        term: 'Freilos',
        also: ['Bye', 'kampflos'],
        text: 'Ein Lauf ohne Gegner. Das Team kommt weiter, ohne zu fahren.',
    },
    {
        term: 'Geltungsbereich',
        also: ['Scope', 'Kontext'],
        text: 'Wo eine Rolle gilt: an einer Veranstaltung, beim Ausrichter oder plattformweit.',
    },
    {
        term: 'Geräte-Link',
        also: ['Token', 'QR-Code', 'Posten-Link'],
        text: 'Ein Link, mit dem ein Gerät ohne Konto arbeitet: an einem Posten, als Board oder als Szene.',
    },
    {
        term: 'Helfer-App',
        also: ['PWA', 'Scanner-App'],
        text: 'Die Ansicht fürs Handy: scannen, Check-in, Nachweise, Zeitnahme-Posten, eigene Einsätze.',
    },
    {
        term: 'Katalog',
        also: ['Stammdaten', 'Auswahlliste'],
        text: 'Eine Liste des Ausrichters, aus der Veranstaltungen wählen: Kategorien, Gebühren, Teilnehmertypen.',
    },
    {
        term: 'Kennung',
        also: ['Rennnummer'],
        text: 'Die Nummer eines Wettkampfs in der Ausschreibung, zum Beispiel „12“.',
    },
    {
        term: 'Klärung',
        also: ['Protest', 'Einspruch', 'strittig'],
        text: 'Ein Lauf ist strittig. Sein Ergebnis gilt als vorläufig, der Regattatag geht weiter.',
    },
    {
        term: 'Kurzname',
        also: ['Kürzel', 'Bootsklasse'],
        text: 'Die Abkürzung eines Wettkampfs, zum Beispiel „JM4x“.',
    },
    {
        term: 'Lauf',
        also: ['Rennen', 'Heat', 'Partie', 'Match'],
        text: 'Ein einzelner Start innerhalb einer Runde.',
    },
    {
        term: 'Leitstand',
        also: ['Zeitnahme-Zentrale', 'Kontrollraum'],
        text: 'Der Arbeitsplatz der Zeitnahme-Leitung: Posten, Zeiten, Ergebnisse, Geräte.',
    },
    {
        term: 'Mein Event',
        also: ['persönlicher Zeitplan'],
        text: 'Die persönliche Seite einer Athletin oder eines Athleten: eigene Läufe, Startzeiten, Ergebnisse, offene Nachweise.',
    },
    {
        term: 'Meldender Verein',
        text: 'Der Verein, der eine Meldung abgibt und die Rechnung bekommt. Er wird nirgends angezeigt.',
    },
    {
        term: 'Meldung',
        also: ['Anmeldung', 'Nennung'],
        text: 'Ein Verein meldet Personen bzw. Teams zu Wettkämpfen einer Veranstaltung.',
    },
    {
        term: 'Meldungsnummer',
        also: ['Bootsnummer', 'Teamnummer'],
        text: 'Die feste Nummer eines Teams im Wettkampf. Entsteht beim Fixieren.',
    },
    {
        term: 'Nachmeldung',
        also: ['Spätmeldung'],
        text: 'Eine Meldung nach dem Meldeschluss, mit eigener Gebühr und nur in Wettkämpfen, die sie erlauben.',
    },
    {
        term: 'Plattform',
        also: ['Installation', 'System'],
        text: 'Die Software als Ganzes mit allem, was allen Ausrichtern gemeinsam gehört: Konten, Vereine, Personen, Anbieter.',
    },
    {
        term: 'Posten',
        also: ['Messstelle', 'Station'],
        text: 'Eine Stelle am Kurs, an der Zeiten genommen werden: Start, Zwischenzeit, Ziel.',
    },
    {
        term: 'Programmpunkt',
        also: ['Slot', 'Zeitfenster'],
        text: 'Ein Eintrag im Zeitplan mit Startzeit: ein Lauf, eine Startgruppe oder eine Pause.',
    },
    {
        term: 'Regattabüro',
        also: ['Meldestelle', 'Meldebüro'],
        text: 'Die App für Planung, Meldungen, Renntag, Ergebnisse und Kasse. Immer eingeschaltet.',
    },
    {
        term: 'Regie',
        also: ['Bildregie', 'Stream-Regie'],
        text: 'Der Arbeitsplatz für die Grafiken des Livestreams.',
    },
    {
        term: 'Renntag',
        also: ['Wettkampftag', 'Regattatag', 'Zeitplan'],
        text: 'Der Bereich des Regattabüros mit dem Zeitplan und dem Band „Jetzt“.',
    },
    {
        term: 'Rolle',
        also: ['Job', 'Berechtigung', 'Recht'],
        text: 'Ein Bündel von Rechten, das einem Konto zugewiesen wird. Feste Rollen heißen überall gleich; eigene gehören einem Ausrichter.',
    },
    {
        term: 'Runde',
        also: ['Vorlauf', 'Hoffnungslauf', 'Halbfinale', 'Finale'],
        text: 'Eine Stufe eines Wettkampfs. Sie bündelt Läufe.',
    },
    {
        term: 'Scharf schalten',
        also: ['entschärfen', 'entsperren'],
        text: 'Einen Posten für die Erfassung freigeben. Ein entschärfter Posten nimmt keine zugeordneten Zeiten.',
    },
    {
        term: 'Startnummer',
        also: ['Bahn', 'Bahnnummer', 'Startplatz', 'Lane'],
        text: 'Die Nummer eines Boots in einem Lauf.',
    },
    {
        term: 'Startsequenz',
        also: ['Ablauf', 'Countdown', 'Startprozedur'],
        text: 'Der getaktete Ablauf eines Starts mit Tönen. Sie setzt den Start des Laufs selbst.',
    },
    {
        term: 'Szene',
        also: ['Overlay', 'Browserquelle'],
        text: 'Eine Zusammenstellung von Grafiken für den Livestream, eingebunden in das Streaming-Programm.',
    },
    {
        term: 'Team',
        also: ['Mannschaft', 'Boot', 'Crew', 'Besetzung'],
        text: 'Die Personen, die gemeinsam in einem Wettkampf starten. Auch: die Mitarbeitenden einer Veranstaltung oder eines Ausrichters.',
    },
    {
        term: 'Testveranstaltung',
        also: ['Übungsregatta', 'Testsystem', 'Sandbox', 'Probe'],
        text: 'Eine Veranstaltung zum Üben: nie öffentlich, ohne E-Mails und Rechnungen.',
    },
    {
        term: 'Ummeldung',
        also: ['Ersatz', 'Besetzungswechsel', 'Substitution'],
        text: 'Eine Person im Boot wird durch eine andere ersetzt, ab einer bestimmten Runde.',
    },
    {
        term: 'Veranstaltung',
        also: ['Regatta', 'Event', 'Wettkampfwochenende'],
        text: 'Eine Regatta mit ihren Tagen, Wettkämpfen, Meldungen und Ergebnissen.',
    },
    {
        term: 'Vereinskette',
        also: ['Renngemeinschaft', 'Rgm'],
        text: 'Die Vereine der Personen eines Boots in Bootsreihenfolge. So wird ein gemischtes Boot benannt.',
    },
    {
        term: 'Vorgabe',
        also: ['Standard', 'Default'],
        text: 'Bankverbindung oder Kontakt des Ausrichters, die eine Veranstaltung erbt, solange sie keine eigene hat.',
    },
    {
        term: 'Vorlage',
        also: ['Template', 'Muster'],
        text: 'Etwas Vorbereitetes zum Wiederverwenden: ein Rundenablauf, ein Dokument, eine Urkunde, eine Mail.',
    },
    {
        term: 'Welle',
        also: ['Kette', 'Startgruppe'],
        text: 'Läufe, die im Zeitplan gemeinsam aufgerufen werden.',
    },
    {
        term: 'Wertungskategorie',
        also: ['Wertung', 'Klasse'],
        text: 'Eine eigene Rangliste innerhalb eines Wettkampfs, zum Beispiel nach Altersklasse.',
    },
    {
        term: 'Wettkampf',
        also: ['Rennen', 'Disziplin', 'Bootsklasse'],
        text: 'Ein Rennen der Ausschreibung, zum Beispiel „12 JM4x“. Er besteht aus Runden und Läufen.',
    },
    {
        term: 'Zeitnahmeprofil',
        also: ['Zeitnahmetyp'],
        text: 'Legt fest, wie ein Wettkampf, eine Runde oder ein Lauf gestoppt wird. Vererbt sich von der Veranstaltung nach unten.',
    },
    {
        term: 'Zeitstrafe',
        also: ['Strafe', 'Penalty', 'Strafzeit'],
        text: 'Wird am Ergebnis ausgewiesen, aber nicht hinzugerechnet: Die eingetragene Zeit enthält sie schon.',
    },
    {
        term: 'Zuweisung',
        text: 'Die Verbindung von Konto und Rolle an einer Stelle: Veranstaltung, Ausrichter oder Plattform.',
    },
    {
        term: 'Zwischenzeit',
        also: ['Split', 'Durchgangszeit'],
        text: 'Eine Zeit an einem Posten zwischen Start und Ziel.',
    },
]

export const faq: HelpContent['faq'] = {
    'who-sees-event': {
        question: 'Wer sieht meine Veranstaltung, solange sie nicht veröffentlicht ist?',
        answer: 'Nur angemeldete Konten mit einer Rolle an ihr oder bei ihrem Ausrichter. Vereine und Öffentlichkeit sehen sie erst nach der Veröffentlichung.',
    },
    'organizer-vs-platform': {
        question: 'Was gilt für alle Ausrichter, und was nur für uns?',
        answer: 'Konten, Vereine, Personen und Materialanbieter teilen sich alle. Veranstaltungen, Kataloge, Vorlagen, eigene Rollen und Rechnungen gehören je einem Ausrichter.',
    },
    'change-after-close': {
        question: 'Der Meldeschluss ist vorbei. Was geht noch?',
        answer: 'Nachmelden, solange die Nachmeldung offen ist und der Wettkampf sie erlaubt. Danach trägt die Meldestelle Ummeldungen und Abmeldungen ein.',
    },
    'two-numbers': {
        question: 'Warum hat ein Boot zwei Nummern?',
        answer: 'Die Meldungsnummer gilt für den ganzen Wettkampf, die Startnummer für einen Lauf. Auf Wunsch sind beide gleich.',
    },
    'no-menu': {
        question: 'Warum sehe ich einen Menüpunkt nicht, den andere haben?',
        answer: 'Ihnen fehlt die Rolle dafür, Ihre Rolle gilt an einer anderen Veranstaltung, oder die App ist für diese Veranstaltung ausgeschaltet.',
    },
    'test-safely': {
        question: 'Wie probiere ich etwas aus, ohne Schaden anzurichten?',
        answer: 'In einer Testveranstaltung: Sie wird nie öffentlich und verschickt nichts. Den Zeitplan einer echten Veranstaltung spielen Sie mit „[[operations.try]]“ durch.',
    },
    'results-not-public': {
        question: 'Der Lauf ist beendet. Warum steht öffentlich noch kein Ergebnis?',
        answer: 'Die Veranstaltung verlangt eine Freigabe, und sie fehlt noch. Oder das Ergebnis wurde korrigiert: Das nimmt die Freigabe zurück.',
    },
    'offline-timing': {
        question: 'Was passiert mit Zeiten, wenn am Posten das Netz ausfällt?',
        answer: 'Sie liegen sicher auf dem Gerät und werden gesendet, sobald es wieder verbunden ist. Die Seite bis dahin nicht schließen.',
    },
    'forgot-password': {
        question: 'Ich habe mein Passwort vergessen.',
        answer: 'Wählen Sie auf der Anmeldeseite „[[user.login.forgotPassword]]“. Sie bekommen einen Link per E-Mail.',
    },
    language: {
        question: 'Wie stelle ich die Sprache um?',
        answer: 'Über das Sprach-Symbol in der Kopfleiste: Deutsch, Englisch oder Dänisch. Die Wahl gilt für Ihr Konto.',
    },
    print: {
        question: 'Kann ich Checklisten und die Notfallkarte ausdrucken?',
        answer: 'Ja. Jede Checkliste und die Notfallkarte haben einen Knopf „Drucken“. Gedruckt wird nur die Liste, ohne Menüs.',
    },
    'no-account-needed': {
        question: 'Brauche ich ein Konto?',
        answer: 'Zum Zuschauen nicht. Athletinnen und Athleten öffnen ihren Zeitplan mit dem Code am Band. Ein Konto braucht, wer meldet oder an der Veranstaltung mitarbeitet.',
    },
}

export const diagrams: HelpContent['diagrams'] = {
    levels: {
        caption: 'Jede Ebene enthält die nächste. Was weiter außen steht, gilt für mehr.',
        platform: {
            name: 'Plattform',
            items: ['Konten', 'Vereine und Personen', 'Materialanbieter', 'feste Rollen'],
            who: 'pflegt der Betreiber',
        },
        organizer: {
            name: 'Ausrichter',
            items: [
                'Kataloge und Vorlagen',
                'Vorgaben',
                'eigene Rollen',
                'Mailvorlagen',
                'Auftritt',
                'Rechnungen',
                'Mitglieder',
            ],
            who: 'pflegt die Leitung des Ausrichters',
        },
        event: {
            name: 'Veranstaltung',
            items: [
                'Wettkämpfe und Läufe',
                'Meldungen',
                'Zeitplan',
                'Zeitnahme',
                'Boards',
                'Ergebnisse',
                'Team',
            ],
            who: 'pflegt das Team der Veranstaltung',
        },
    },
    scopes: {
        caption: 'Dieselbe Rolle, drei Reichweiten.',
        rows: [
            {where: 'an einer Veranstaltung', reach: 'nur diese Veranstaltung'},
            {where: 'beim Ausrichter', reach: 'alle Veranstaltungen dieses Ausrichters'},
            {where: 'plattformweit', reach: 'alle Ausrichter und ihre Veranstaltungen'},
        ],
    },
    lifecycle: {
        caption: 'Fünf Abschnitte. Die Übergänge sind die Stellen, an denen etwas fest wird.',
        phases: [
            {name: 'Aufsetzen', items: ['anlegen', 'Apps', 'Team']},
            {name: 'Planen', items: ['Wettkämpfe', 'Runden', 'Zeitnahme']},
            {name: 'Melden', items: ['veröffentlichen', 'fixieren', 'Zeitplan']},
            {name: 'Regattatag', items: ['aufrufen', 'starten', 'freigeben']},
            {name: 'Abschließen', items: ['Ergebnisse', 'Urkunden', 'Kasse']},
        ],
    },
    matchStates: {
        caption: 'Der Weg eines Laufs. Die Klärung ist ein Abzweig, kein Ende.',
        planned: 'Anstehend',
        preparing: 'In Vorbereitung',
        running: 'Läuft',
        finished: 'Beendet',
        clarification: 'Klärung',
        call: 'aufrufen',
        start: 'Start erfassen',
        finish: 'beenden',
        clarify: 'in Klärung setzen',
        resolve: 'aufheben',
        released: 'freigegeben',
    },
}

export const synonyms: HelpContent['synonyms'] = [
    ['veranstalter', 'ausrichter', 'mandant', 'organisator'],
    ['bahn', 'bahnnummer', 'startnummer', 'startplatz'],
    ['bootsnummer', 'teamnummer', 'meldungsnummer'],
    ['passwort', 'kennwort', 'password'],
    ['login', 'anmelden', 'anmeldung', 'einloggen'],
    ['anmeldung', 'meldung', 'nennung'],
    ['rennen', 'wettkampf', 'lauf'],
    ['regatta', 'veranstaltung', 'event'],
    ['aktivieren', 'aufrufen'],
    ['protest', 'einspruch', 'klarung'],
    ['bildschirm', 'monitor', 'board', 'anzeige'],
    ['handy', 'smartphone', 'tablet', 'gerat'],
    ['rechte', 'berechtigung', 'rolle', 'zugriff'],
    ['admin', 'administrator', 'betreiber'],
    ['ersatz', 'ummeldung', 'tausch'],
    ['streichen', 'abmeldung', 'abmelden'],
    ['urkunde', 'zertifikat'],
    ['darkmode', 'dunkel', 'dunkelmodus'],
    ['kopieren', 'duplizieren', 'vorlage'],
    ['testen', 'uben', 'testveranstaltung', 'ubungsregatta'],
    ['strafe', 'zeitstrafe', 'penalty'],
    ['meldeschluss', 'meldefrist', 'meldezeitraum'],
    ['offline', 'netz', 'verbindung', 'internet', 'wlan'],
    ['drucken', 'ausdrucken', 'pdf'],
    ['leihboot', 'material', 'materialvermietung'],
    ['stoppen', 'zeitnahme', 'zeitmessung'],
    ['helfer', 'ehrenamt', 'freiwillige'],
]
