import type {HelpContent} from './types.ts'

// Rollen, deutsch: was die Rolle tut, was vor, am und nach dem Regattatag ansteht, Stolpersteine.

export const roles: HelpContent['roles'] = {
    spectator: {
        name: 'Zuschauerin oder Zuschauer',
        lead: 'Sie wollen wissen, was läuft, wann jemand startet und wer gewonnen hat. Dafür brauchen Sie kein Konto: Zeitplan, Live-Stand und Ergebnisse sind öffentlich.',
        before: [
            'Öffnen Sie die Veranstaltung unter „[[landing.liveEventsLink]]“ und sehen Sie sich den Zeitplan an.',
            'Legen Sie die Seite als Lesezeichen ab.',
        ],
        during: [
            '„[[results.tabs.live]]“ zeigt den laufenden und die nächsten Läufe.',
            'Achten Sie auf Hinweise der Veranstaltung oben auf der Seite: Dort stehen Verzögerungen.',
        ],
        after: ['Unter „[[results.tabs.results]]“ stehen alle Ergebnisse je Wettkampf.'],
        pitfalls: [
            'Startzeiten sind Planzeiten. Am Regattatag verschieben sie sich.',
            '„[[results.resultPending]]“ heißt: Der Lauf ist vorbei, das Ergebnis wird noch geprüft.',
        ],
        keywords: 'publikum eltern fans gast besucher zuschauen',
    },
    athlete: {
        name: 'Athletin oder Athlet',
        lead: 'Sie starten selbst. Ihr Verein hat Sie gemeldet; Sie wollen wissen, wann und wo Sie dran sind. Der Code auf Ihrem Teilnehmerband öffnet Ihren persönlichen Zeitplan – ohne Konto.',
        before: [
            'Fragen Sie Ihren Verein, in welchen Wettkämpfen Sie gemeldet sind.',
            'Klären Sie, welche Nachweise die Veranstaltung verlangt, und bringen Sie sie mit.',
        ],
        during: [
            'Holen Sie Ihr Teilnehmerband und scannen Sie den Code.',
            'Prüfen Sie unter „[[myEvent.requirements]]“, ob noch etwas offen ist.',
            'Sehen Sie vor jedem Lauf noch einmal auf „[[myEvent.next]]“: Die Startzeit kann sich verschoben haben.',
        ],
        after: [
            'Ihre Ergebnisse stehen in „[[myEvent.tab]]“ und in der öffentlichen Ergebnisliste.',
        ],
        pitfalls: [
            'Die Startnummer gilt für einen Lauf. Im Finale können Sie eine andere tragen als im Vorlauf.',
            'Ohne erledigte Nachweise dürfen Sie je nach Veranstaltung nicht starten.',
            'Sie können sich nicht selbst ummelden. Das macht Ihr Verein über die Meldestelle.',
        ],
        keywords: 'sportler sportlerin ruderer ruderin teilnehmer teilnehmerin starter aktive',
    },
    club: {
        name: 'Verein (meldende Person)',
        lead: 'Sie melden die Athletinnen und Athleten Ihres Vereins. Sie pflegen die Personen einmal, melden sie zu Wettkämpfen, fragen Leihmaterial an und bekommen die Rechnung.',
        before: [
            'Legen Sie Ihr Konto an und warten Sie auf die Freigabe Ihres Vereins.',
            'Pflegen Sie Ihre Personen: Name, Geburtsjahr, Geschlecht.',
            'Melden Sie rechtzeitig vor dem Meldeschluss. Bis dahin können Sie alles ändern.',
            'Prüfen Sie nach dem Meldeschluss Ihre Rechnung und überweisen Sie.',
        ],
        during: [
            'Ausfälle und Wechsel im Boot melden Sie der Meldestelle. Sie trägt die Ummeldung oder Abmeldung ein.',
            'Ergebnisse und Zeitplan Ihrer Teams stehen in der Veranstaltung und auf der öffentlichen Seite.',
        ],
        after: [
            'Ergebnisse und Urkunden Ihrer Teams finden Sie in der Veranstaltung unter „[[apps.areas.clubResults]]“.',
        ],
        pitfalls: [
            'Veröffentlicht heißt nicht, dass die Meldung offen ist: Der Meldezeitraum ist eine eigene Angabe.',
            'Nach dem Meldeschluss sind gemeldete Teams verbindlich.',
            'Auf Listen stehen die Vereine der Personen im Boot, nicht der Verein, der gemeldet hat.',
            'Ohne E-Mail-Adresse an der Person können Sie sie nicht mit einem Konto verbinden.',
        ],
        keywords: 'vereinsvertreter obmann obfrau trainer trainerin sportwart meldeberechtigte',
    },
    helper: {
        name: 'Helferin oder Helfer',
        lead: 'Sie packen am Regattatag an: am Check-in, bei der Ausgabe, an einem Zeitnahme-Posten. Sie arbeiten mit dem Handy in der Helfer-App und sehen nur, was zu Ihrer Aufgabe gehört.',
        before: [
            'Nehmen Sie die Einladung an und melden Sie sich einmal an.',
            'Öffnen Sie die Helfer-App und legen Sie sie auf den Startbildschirm Ihres Handys.',
            'Sehen Sie unter „[[app.assignments.title]]“ nach, wann und wo Sie eingeteilt sind.',
        ],
        during: [
            'Kommen Sie mit geladenem Handy. Erlauben Sie den Zugriff auf die Kamera.',
            'Scannen Sie das Band, lesen Sie Namen und Zustand, und bestätigen Sie mit dem großen Knopf.',
            'Unklarer Fall? Schicken Sie die Person zur Meldestelle, statt zu raten.',
        ],
        after: ['Melden Sie sich ab, wenn Sie ein geliehenes Gerät zurückgeben.'],
        pitfalls: [
            'Über der Kamera steht, wofür Sie scannen („Aufgabe: …“). Prüfen Sie die Zeile, wenn Sie den Platz wechseln.',
            'Ohne Netz geht der Check-in nicht; die App meldet „[[app.offline.title]]“. Zeitnahme-Posten sichern ihre Zeiten dagegen auf dem Gerät.',
        ],
        keywords: 'ehrenamt freiwillige volunteer checkin posten scannen',
    },
    raceOffice: {
        name: 'Regattabüro und Meldestelle',
        lead: 'Sie sind die Anlaufstelle für Vereine. Sie halten den Meldezeitraum im Blick, prüfen Meldungen und Nachweise, tragen Ummeldungen und Abmeldungen ein und fixieren die Meldungen.',
        before: [
            'Prüfen Sie Meldezeitraum und Teilnahmebedingungen.',
            'Beantworten Sie Rückfragen der Vereine und sehen Sie eingehende Meldungen durch.',
            'Fixieren Sie nach dem Meldeschluss die Meldungen.',
        ],
        during: [
            'Tragen Sie Ummeldungen und Abmeldungen sofort ein, damit Startlisten stimmen.',
            'Haken Sie Nachweise ab, die am Tag nachgereicht werden.',
            'Fixieren Sie nach Nachmeldungen erneut – mit behaltenen Nummern.',
        ],
        after: ['Klären Sie offene Nachweise und Rückfragen zu Rechnungen mit der Kasse.'],
        pitfalls: [
            'Neu gemeldete Teams starten nicht, bevor erneut fixiert wurde.',
            'Eine Abmeldung streicht keine Gebühr.',
            'Eine Ummeldung gilt ab einer Runde. Prüfen Sie, dass es die richtige ist.',
        ],
        keywords: 'meldebüro meldestelle regattabüro büro office anmeldung sekretariat',
    },
    management: {
        name: 'Wettkampfleitung',
        lead: 'Sie verantworten den Ablauf: Wettkämpfe und Runden planen, den Zeitplan aufstellen, am Regattatag Läufe aufrufen und beenden, Folgerunden anlegen. Sie sehen alle Bereiche der Veranstaltung.',
        before: [
            'Legen Sie Wettkämpfe und ihre Runden an.',
            'Stellen Sie den Zeitplan auf und proben Sie ihn.',
            'Stellen Sie das Team zusammen und lassen Sie jede Person ihren Arbeitsplatz einmal öffnen.',
            'Entscheiden Sie: Ruft die Automatik den nächsten Lauf auf? Werden Ergebnisse vor der Veröffentlichung freigegeben?',
        ],
        during: [
            'Legen Sie vor dem ersten Lauf jedes Wettkampfs die erste Runde an.',
            'Halten Sie das Band „[[event.raceDay.band.title]]“ im Blick.',
            'Verschieben Sie bei Verzug den Zeitplan und schalten Sie einen Hinweis.',
            'Legen Sie Folgerunden an, sobald die Ergebnisse stehen.',
        ],
        after: [
            'Prüfen Sie, dass alle Läufe beendet und freigegeben sind.',
            'Erzeugen Sie Urkunden und Listen.',
        ],
        pitfalls: [
            'Die Rundenplanung ist nur der Plan. Läufe mit Teams gibt es erst, wenn die Runde angelegt ist.',
            'Ohne fixierte Meldungen lässt sich keine Runde anlegen.',
            'Läufe ohne Platz im Zeitplan ruft die Automatik nie auf.',
        ],
        keywords: 'regattaleitung rennleitung wettkampfleiter leiter organisation chef ol',
    },
    referee: {
        name: 'Schiedsrichterin oder Schiedsrichter',
        lead: 'Sie stehen am Steg oder auf dem Wasser. Auf dem Dashboard sehen Sie den laufenden und den nächsten Lauf, prüfen die Aufstellung, erfassen Start und Ende und setzen strittige Läufe in Klärung.',
        before: [
            'Öffnen Sie das Dashboard einmal auf dem Gerät, das Sie am Steg nutzen.',
            'Klären Sie mit der Leitung, wer Läufe beendet: Sie oder das Regattabüro.',
        ],
        during: [
            'Prüfen Sie vor jedem Start die Aufstellung.',
            'Erfassen Sie den Start und beenden Sie den Lauf.',
            'Setzen Sie bei Streit den Lauf in Klärung und lassen Sie den nächsten starten.',
            'Tragen Sie Strafen mit Grund ein.',
        ],
        after: ['Heben Sie alle Klärungen auf. Kein Lauf bleibt vorläufig.'],
        pitfalls: [
            'Beenden ruft bei eingeschalteter Automatik sofort den nächsten Lauf auf.',
            'Eine Zeitstrafe wird ausgewiesen, nicht hinzugerechnet: Die Zeit im Ergebnis muss die Strafe schon enthalten.',
            'Das Dashboard zeichnet immer hell, auch wenn Sie sonst dunkel arbeiten.',
        ],
        keywords: 'schiri kampfrichter jury startrichter umpire',
    },
    timing: {
        name: 'Zeitnahme',
        lead: 'Sie sorgen dafür, dass jede Zeit stimmt. Als Leitung richten Sie Strecke, Posten und Abläufe ein und überwachen im Leitstand alle Geräte. Am Posten nehmen Sie mit dem Handy die Zeiten.',
        before: [
            'Richten Sie die Zeitnahme ein und verbinden Sie jedes Gerät mit seinem Posten.',
            'Nehmen Sie mit jedem Gerät eine Probezeit.',
            'Spielen Sie eine Startsequenz mit Ton über die Anlage, die Sie am Tag nutzen.',
        ],
        during: [
            'Halten Sie im Leitstand die Verbindung der Posten im Blick.',
            'Ordnen Sie Zeiten ohne Boot zu, solange die Erinnerung frisch ist.',
            'Prüfen Sie die Zeiten jedes Laufs, bevor er beendet wird.',
        ],
        after: [
            'Prüfen Sie, dass kein Gerät noch unübertragene Zeiten hält, bevor es ausgeschaltet wird.',
        ],
        pitfalls: [
            'Ein Posten-Link gilt für genau einen Posten.',
            'Ein entschärfter Posten nimmt keine Zeiten – außer die Zeit ohne Zuordnung.',
            'Die App „[[apps.ids.timing.name]]“ muss an der Veranstaltung eingeschaltet sein, sonst ruhen alle Geräte-Links.',
        ],
        keywords: 'zeitnehmer zeitnehmerin zeitmessung timing stoppen leitstand',
    },
    speaker: {
        name: 'Sprecherin oder Sprecher',
        lead: 'Sie moderieren. Das Sprecher-Board zeigt Ihnen auf einem Bildschirm, wer gerade fährt, wer als Nächstes kommt, wer im Boot sitzt und wie es ausgegangen ist. Sie lesen nur – Sie können nichts verstellen.',
        before: [
            'Öffnen Sie das Board am Sprecherplatz und stellen Sie Größe und Farben ein.',
            'Lesen Sie die Namen der Vereine und Teams einmal durch.',
        ],
        during: [
            'Achten Sie auf „[[speaker.connection.live]]“.',
            'Sagen Sie gekennzeichnete Ergebnisse als vorläufig an.',
        ],
        after: ['Schließen Sie das Fenster. Mehr ist nicht zu tun.'],
        pitfalls: [
            'Sie sehen Ergebnisse früher als das Publikum auf den Boards.',
            'Ein Lauf in Klärung hat noch kein gültiges Ergebnis.',
        ],
        keywords: 'moderator moderatorin kommentator ansager stadionsprecher',
    },
    director: {
        name: 'Regie und Livestream',
        lead: 'Sie bringen Grafiken in den Stream: Startliste, Uhr, Zwischenzeiten, Ergebnis. In der Regie richten Sie Szenen ein, proben sie und sehen am Regattatag, was auf Sendung ist.',
        before: [
            'Richten Sie Szene und Grafiken ein und binden Sie die Szene als Browserquelle ein.',
            'Proben Sie im „[[event.stream.director.trial.title]]“ alle Phasen eines Laufs.',
        ],
        during: [
            'Prüfen Sie vor der Übertragung, dass der „[[event.stream.director.trial.title]]“ aus ist.',
            'Die Grafiken folgen dem Laufzustand. Wird ein Lauf aufgerufen, erscheint seine Startliste.',
        ],
        after: [
            'Nehmen Sie die Browserquelle aus Ihrem Streaming-Programm, wenn die Übertragung endet.',
        ],
        pitfalls: [
            'Im „[[event.stream.director.trial.title]]“ sind die Daten erfunden.',
            'Der Stream zeigt nur freigegebene Ergebnisse. Ohne Freigabe bleibt die Ergebnisgrafik leer.',
        ],
        keywords: 'stream streaming video obs wirecast bildregie übertragung',
    },
    displays: {
        name: 'Anzeigen',
        lead: 'Sie betreuen die Bildschirme am Gelände. Sie bauen Boards aus Kacheln, bringen sie auf die Geräte und schalten Hinweise für alle.',
        before: [
            'Legen Sie je Bildschirm ein Board an und testen Sie es auf dem echten Gerät.',
            'Stellen Sie die Bildschirme so ein, dass sie nicht in den Ruhezustand gehen.',
        ],
        during: [
            'Gehen Sie morgens einmal alle Bildschirme ab.',
            'Schalten Sie bei Verzug einen Hinweis und nehmen Sie ihn wieder weg.',
        ],
        after: ['Ziehen Sie geteilte Links zurück, wenn Geräte verliehen waren.'],
        pitfalls: [
            'Jedes Board braucht seinen eigenen Link.',
            'Boards zeigen nur freigegebene Ergebnisse.',
            'Zeigt ein Bildschirm einen alten Stand oder „[[event.boards.display.unauthorized.title]]“, laden Sie die Seite dort neu. Hilft das nicht, geben Sie den Link neu aus.',
        ],
        keywords: 'bildschirme monitore infoscreen anzeigetafel technik',
    },
    cash: {
        name: 'Kasse',
        lead: 'Sie rechnen die Meldegebühren ab. Sie hinterlegen Bankverbindung und Zahlungsziele, erstellen nach dem Meldeschluss die Rechnungen und verbuchen Zahlungen.',
        before: [
            'Prüfen Sie Bankverbindung, Kontakt, Rechnungspräfix und Zahlungsziele.',
            'Erstellen Sie nach dem Meldeschluss die Rechnungen für die Meldungen.',
        ],
        during: [
            'Erstellen Sie die Rechnungen für Nachmeldungen, wenn die Nachmeldung geschlossen ist.',
            'Verbuchen Sie Barzahlungen gleich.',
        ],
        after: ['Gleichen Sie Zahlungseingänge ab und fassen Sie bei offenen Rechnungen nach.'],
        pitfalls: [
            'Die Rechnung geht an die Konten des Vereins, nicht an eine eigene Rechnungsadresse.',
            'Abmeldungen ändern die Rechnung nicht.',
            'Für Leihmaterial schreibt die App keine Rechnungen. Es gibt nur einen Export je Anbieter.',
        ],
        keywords: 'kassenwart kassiererin finanzen buchhaltung schatzmeister rechnung',
    },
    provider: {
        name: 'Materialanbieter',
        lead: 'Sie verleihen Boote und Zubehör. Sie pflegen Ihre Flotte, machen je Veranstaltung Angebote, entscheiden Anfragen der Vereine, teilen Stücke zu und halten Schäden fest.',
        before: [
            'Pflegen Sie Ihre Flotte.',
            'Nehmen Sie die Einladung der Veranstaltung an und sagen Sie den gemeldeten Bedarf zu oder legen Sie eigene Angebote an.',
            'Entscheiden Sie die Anfragen und schließen Sie die Vergabe vor dem Fixieren der Meldungen.',
            'Teilen Sie die Stücke zu.',
        ],
        during: [
            'Geben Sie Stücke nach der Zuteilung aus.',
            'Tragen Sie bei einem Ausfall eine Ausnahme für den betroffenen Lauf ein.',
            'Erfassen Sie Schäden sofort.',
        ],
        after: [
            'Schließen Sie die Schadensakten ab.',
            'Laden Sie die Abrechnung je Verein als CSV-Datei herunter.',
        ],
        pitfalls: [
            'Niemand rückt von selbst nach.',
            'Ein Schaden mit Ausfall ändert keine Zuteilung. Das tun Sie mit einer Ausnahme je Lauf.',
            'Zieht ein Verein seine Meldung zurück, gibt er auch seine Anfragen frei.',
        ],
        keywords: 'verleih verleiher bootsverleih leihboote flotte vermieter',
    },
    organizerLead: {
        name: 'Leitung des Ausrichters',
        lead: 'Sie führen den Ausrichter: den Verein oder Verband, der Regatten ausrichtet. Sie legen Veranstaltungen an, pflegen Kataloge und Vorlagen, die in allen Ihren Veranstaltungen gelten, und bestimmen, wer mitarbeitet.',
        before: [
            'Hinterlegen Sie Stammdaten, Absender, Bankverbindung und Kontakt einmal beim Ausrichter.',
            'Pflegen Sie die Kataloge: Kategorien, Gebühren, Teilnehmertypen.',
            'Legen Sie die Veranstaltung an und setzen Sie die Wettkampfleitung ein.',
        ],
        during: [
            'Sie haben alle Rechte in jeder Ihrer Veranstaltungen und können überall einspringen.',
        ],
        after: ['Nutzen Sie die Veranstaltung als Ausgangspunkt für die nächste Ausgabe.'],
        pitfalls: [
            'Kataloge und Vorlagen gehören dem Ausrichter, nicht einer Veranstaltung.',
            'Konten und Vereine gehören der Plattform. Sie sehen sie, aber andere Ausrichter auch.',
            'Sie haben keine Rechte der Plattform: Neue Ausrichter legt der Betreiber an, neue Anbieter auch eine Veranstaltung.',
        ],
        keywords: 'veranstalter vorstand verband mandant organisator inhaber',
    },
    operator: {
        name: 'Betreiber der Plattform',
        lead: 'Sie betreiben die Plattform. Sie legen Ausrichter an, pflegen Konten, Vereine und Materialanbieter und springen bei jedem Ausrichter ein, wenn etwas klemmt.',
        before: [
            'Legen Sie den Ausrichter an und setzen Sie seine erste Leitung ein.',
            'Geben Sie neu registrierte Vereine frei.',
            'Legen Sie Materialanbieter an und ordnen Sie ihnen Konten zu. Doppelte Anbieter führen Sie zusammen.',
        ],
        during: [
            'Halten Sie sich bereit: Sie können in jeder Veranstaltung jedes Ausrichters arbeiten.',
        ],
        after: [
            'Prüfen Sie plattformweite Zuweisungen und stufen Sie herab, wer sie nicht mehr braucht.',
        ],
        pitfalls: [
            'Arbeiten Sie für mehrere Ausrichter, wählen Sie zuerst, für welchen. Sonst zeigt die App „[[organizer.choice.choose]]“.',
            'Der letzte Betreiber lässt sich nicht herabstufen.',
            'Eine plattformweite Rolle gilt bei jedem Ausrichter. Vergeben Sie sie sparsam.',
        ],
        keywords: 'admin administrator superadmin system hosting installation',
    },
}
