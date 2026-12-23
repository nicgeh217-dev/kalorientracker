# Anleitung

**Deutsch** · [English](manual.md)

Alle Funktionen im Einzelnen. Kurzfassung, Installation und der Vergleich zwischen Web-App und Android-App stehen im [README](../README.md).

## Erste Einrichtung
1. Tab **Mehr** → **Einstellungen** öffnen.
2. Dein Tageskalorienziel eintragen (berechnest du selbst).
3. Gemini-API-Key eintragen (https://aistudio.google.com/apikey). Der Key wird nur lokal auf dem Handy gespeichert, nicht im Code und nicht im Repo.

## Sprache
Die App richtet sich nach der Sprache deines Handys: Deutsch bleibt Deutsch, alle anderen Sprachen bekommen Englisch. Unter **Einstellungen → Sprache** kannst du das ändern (Automatisch, Deutsch, English). Die App lädt dafür neu. Gespeicherte Einträge bleiben, wie sie sind, und eine Sicherung passt in beiden Sprachen. Auch die Widgets stellen sich um. Die eingebaute Produktdatenbank behält ihre deutschen Namen.

## Benutzung
- **Navigation:** Heute, **Training**, Kamera-Button, Verlauf und **Mehr** (Gewicht, Produkte, Einstellungen, Sicherung).
- **Heute:** oben die **Wochenleiste** (Montag bis Sonntag, Punkt = Einträge an dem Tag, blau = Ruhetag, rosa = krank; tippen wechselt den Tag, ‹ › blättert die Woche). Darunter (höchstens ein) Hinweis und die Kalorien-Karte mit Ring und dem Fuchs. Danach fünf **Nährstoff-Ringe** (Eiweiß, Kohlenhydrate, Fett, Ballaststoffe, Zucker, jeweils mit einem Essens-Symbol), die „Zuletzt gegessen“-Schnellauswahl und die Mahlzeiten in vier Abschnitten: **Frühstück, Mittagessen, Abendessen, Snacks** (nach Uhrzeit vorgewählt, im Formular änderbar; „+“ trägt direkt in den Abschnitt ein). Eine Mahlzeit antippen öffnet sie zum Bearbeiten oder **Löschen** (mit „Rückgängig“ statt Rückfrage). Per **Drag and Drop** verschiebst du eine Mahlzeit in einen anderen Abschnitt: auf dem Handy die Zeile kurz gedrückt halten und dann ziehen (Zeit und Werte bleiben, mit „Rückgängig“), mit der Maus direkt ziehen. Die Abschnitts-Auswahl im Formular geht weiterhin.
- **Nährstoff-Ringe:** Die Ringe zeigen, wie weit du auf dem Weg zu einem **Richtwert** bist, und werden nie rot. Standard: Eiweiß = dein Proteinziel oder 20 % der Kalorien, Kohlenhydrate 50 %, Fett 30 %, Ballaststoffe 30 g, Zucker „höchstens“ 10 % der Kalorien. Das sind Orientierungswerte, keine Vorgabe. Unter **Einstellungen → Nährstoff-Richtwerte** kannst du jeden Wert überschreiben (leer = Standard). Ballaststoffe und Zucker liest Gemini aus der Nährwerttabelle ab (koreanisch 식이섬유 und 당류); bei Schätzungen sind sie geschätzt. Ältere Einträge ohne diese Werte zeigen „–“ statt einer falschen 0.
- **Kamera-Button (unten Mitte):** öffnet die Auswahl **Foto aufnehmen, Aus Galerie, Beschreiben, Aus Produkten, Manuell**. Fotos (bis zu 4 desselben Produkts, z. B. Vorderseite und Nährwerttabelle) und Beschreibung landen im Scan-Dialog, dort **Auswerten**.
  - Ist eine Nährwerttabelle lesbar, werden die Werte exakt abgelesen. Rot markierte Felder wurden nicht erkannt.
  - Koreanische Produktnamen werden ins Deutsche übersetzt, der Originalname steht in Klammern (Name im Formular prüfbar). Gibt es keine Tabelle (Restaurant, Bäcker) oder nur eine Beschreibung, **schätzt** die KI das ganze Gericht. Das ist markiert (**~**, "Schätzung") und kann 20–40 % danebenliegen.
  - Im Formular siehst du nach einem Scan nur Name, Nährwerte als Zusammenfassung und die Menge mit Schnelltasten (½, 1, 1½, 2 bzw. 50/100/150/200 g). **Werte bearbeiten** klappt alle Felder auf. Fehlen Werte, ist das Formular gleich aufgeklappt und die Felder sind markiert. Bei „pro 100 g“ ist Gramm die Standardeinheit.
- **Kurzbefehle auf dem App-Icon (nur Web-App, auf Android):** Lange aufs Icon drücken zeigt „Foto scannen“ und „Gewicht eintragen“. Beides öffnet die App direkt an der richtigen Stelle.
- **Fotos teilen (nur Web-App, auf Android):** In der Galerie ein oder mehrere Fotos teilen und „Kalorientracker“ wählen. Die App öffnet den Scan-Dialog mit den Fotos (bis zu 4) und, falls vorhanden, dem geteilten Text als Beschreibung.
- **Hinweis:** Kurzbefehle und Teilen funktionieren nur für die **installierte** App. Nach einem Update übernimmt Android die neuen Einträge meist innerhalb eines Tages. Sofort geht es, wenn du die App einmal vom Startbildschirm entfernst und neu installierst (Daten bleiben im Browser erhalten, mach vorher trotzdem eine Sicherung).
- **Manuell:** Werte selbst eintragen, wenn das Foto nichts taugt.
- **Produkte:** erreichst du über den Kamera-Button („Aus Produkten“) oder unter Mehr („Gespeicherte Produkte“). Antippen trägt eine Mahlzeit ein, ✎ benennt um, korrigiert Werte oder löscht (mit „Rückgängig“, alte Mahlzeiten bleiben).
  - **Produktdatenbank:** Tippe oben ins Suchfeld mindestens 3 Zeichen, zum Beispiel „Haribo Gold“. Unter deinen eigenen Produkten erscheinen dann Treffer aus 20.000 der in Deutschland meistgescannten Produkte. Antippen trägt sie ein, danach gehören sie zu deinen Produkten. In der Web-App lädt die Datenbank bei der ersten Suche, ab dann geht es auch offline. Die Daten stammen von Open Food Facts und werden von Freiwilligen gepflegt: Vergleiche die Werte mit der Packung.
- **Offline:** Ohne Internet kannst du Fotos „für später speichern“. Sie erscheinen auf „Heute“ unter „Wartet auf Auswertung“ und werden online ausgewertet.
- **Schätzung nachbessern:** Im Formular „Mit Hinweis neu schätzen“, z. B. „kleine Portion, ohne Öl“.
- **Ziele (Einstellungen):** Kalorien, optional Protein und Zielgewicht. Beim Zielgewicht zeigt „Gewicht“ eine grobe Prognose aus den letzten 4 Wochen.
- **Gewicht:** unter **Mehr → Gewicht** (oder per Kurzbefehl): ein Eintrag pro Tag, Diagramm über die Zeit. Der letzte Wert steht auch im Verlauf unter „Fortschritt“.
- **Verlauf:** Wochenleiste, darunter die Karte des gewählten Tages mit den Schaltern **Ruhetag** und **Krank**. Ein Krankheitstag unterbricht die Fuchs-Serie nicht (zählt aber auch nicht mit), ein Ruhetag betrifft später nur das Training. „Dein Jahr“ zeigt Serie, Rekord und Tage insgesamt und eine **Jahres-Heatmap** (53 Wochen, scrollt seitwärts): Die Farbe zeigt nur, **wie viele Einträge** du an dem Tag hattest (nicht Kalorien), krank = kleiner blauer Punkt, Ruhetag = Haken. Darunter „Letzte 7 Tage“ (Ø kcal, Tage im Ziel, Balken mit Ziellinie).

## Training
Tab **Training**: **Einheit starten** (oder im Kamera-Menü „Training starten“), **Heute Ruhetag** setzen oder ein früheres Training **nachtragen**. Darunter „Letzte Einheiten“ (antippen für Details und **Löschen** mit Rückgängig) und deine **Übungen**.

- **Übungen:** Beim ersten Mal bietet die App Vorschläge an (Kniebeugen, Bankdrücken, Kreuzheben, Schulterdrücken, Klimmzüge, Rudern, Bizeps-Curls, Plank). Eigene Übungen legst du mit Muskelgruppe an, umbenennen und löschen (mit Rückgängig) geht per Antippen. Alte Einheiten bleiben beim Löschen einer Übung erhalten.
- **Einheit:** Übungen hinzufügen, pro Satz Gewicht und Wiederholungen eintragen (vorbelegt vom letzten Mal, 0 kg = Körpergewicht) und mit dem Haken abhaken. **Satz hinzufügen** übernimmt die letzten Werte. Der Haken startet den **Pausen-Timer** (Standard 90 s, mit −15/+15 zwischen 30 und 300 s einstellbar, am Ende vibriert das Handy). **Fertig** speichert, Titel und Dauer entstehen automatisch. Die laufende Einheit wird laufend gesichert: Beim Neuladen oder Schließen kannst du sie mit „Offene Einheit fortsetzen“ weitermachen. Sätze ohne Haken oder ohne Wiederholungen werden nicht gespeichert.
- **Vorlage:** „Letzte Einheit wiederholen“ (Training-Tab) oder in den Details einer Einheit „Diese Einheit wiederholen“ übernimmt Übungen und Sätze als neue, noch nicht abgehakte Einheit. Gelöschte Übungen entfallen.
- **Wochenziel:** Die Karte „Diese Woche“ zählt deine Trainingstage (Montag bis Sonntag, mehrere Einheiten an einem Tag zählen einmal). Mit einem Tipp setzt du optional ein Ziel von 1 bis 7 Tagen. Es zählt nur mit: Die App bewertet nie, auch nicht, wenn du darüber oder darunter liegst.
- **Rekorde:** Bei einem neuen Bestwert (geschätztes Maximum nach Epley: Gewicht × (1 + Wiederholungen / 30)) erscheint der Fuchs mit Krone. Der erste Satz einer Übung zählt nie als Rekord.
- **Fortschritt (im Verlauf):** Gewicht, die drei besten Übungen, Muskelverteilung der letzten 30 Tage (neutral, z. B. „Schultern zuletzt vor 9 Tagen“), Sätze pro Woche (8 Wochen) und die Kraft-Kurve je Übung.
- Training wird nie bewertet, und der Fuchs reagiert nur darauf, ob du einträgst.

## Nur in der Android-App
Diese Teile gibt es in der Web-App nicht. Alles ist freiwillig und lässt sich einzeln einschalten.

- **Übersicht (Tab „Start“):** der Tag auf einen Blick: nächster Termin, Termine und Fristen, Aufgaben, Mails, ab 18 Uhr ein Blick auf morgen, dazu Körperwerte, Kalorien und Training. Ob die App mit „Übersicht“ oder „Heute“ startet, wählst du in den Einstellungen.
- **Aufgaben:** eintragen, mit oder ohne Datum, und abhaken. Eine Aufgabe mit Datum erscheint als Frist unter „Heute“.
- **Kalender:** Einstellungen → Kalender → verbinden. Die App liest die Kalender deines Handys nur und ändert nichts. Einzelne Kalender kannst du ausblenden.
- **Mails:** Einstellungen → Mails. Gezeigt werden die Gmail-Benachrichtigungen, die gerade auf dem Handy stehen, mit Absender und Betreff. Das ist nicht der ganze Posteingang. Ist der Schalter in Android gesperrt: App-Info öffnen, oben rechts ⋮, „Eingeschränkte Einstellungen zulassen“.
- **Health Connect:** Einstellungen → Health Connect. Liest zum Beispiel Schlaf, Schritte und Ruhepuls, die deine Uhr oder dein Armband dort ablegt. Ein Tipp auf eine Kachel zeigt den Verlauf über 7, 30 oder 90 Tage. Auf Wunsch schreibt die App Kalorien und Protein deiner Mahlzeiten zurück.
- **Strichcode:** im Kamera-Menü. Die App sucht zuerst in deinen Produkten, dann in der eingebauten Produktdatenbank (auch offline) und zuletzt im Internet bei Open Food Facts.
- **Widgets:** Kalorien, Ernährung, Körper, Schnellzugriff und Übersicht. Lange auf den Startbildschirm drücken → Widgets → Kalorientracker.
- **Pausen-Timer:** meldet das Ende der Pause auch bei gesperrtem Handy.
- **Designs:** Klar, Nacht, Konbini und Wald, in den Einstellungen.

## Animationen
Beim Start (nur ein Kaltstart pro Sitzung, etwa 2,4 s, Tippen überspringt) dreht sich ein Ring weich ein, der Fuchs hüpft hinein und drei Essens-Symbole schweben nacheinander zu ihm, bevor alles nach oben wegblendet. Beim Eintragen fliegt das passende Symbol von der Kamera-Taste zum Fuchs, der kaut, und die Zahlen und Ringe zählen sich hoch. Es werden nur Bewegung und Transparenz animiert. Mit der Handy-Einstellung **Bewegung reduzieren** gibt es keinen Start-Splash, keinen Flug und die Zahlen springen sofort. Beim Start über Kurzbefehl oder „Teilen“ gibt es ebenfalls keinen Splash.

## Fuchs-Begleiter
Ein kleiner Fuchs oben in der Kalorien-Karte auf „Heute“ erinnert dich in der App ans Tracken und freut sich über Einträge. Beim ersten Start kannst du ihn benennen oder ablehnen.

- **Stimmungen:** neugierig (heute noch nichts eingetragen, mit Sprüchen je nach Tageszeit: Frühstück, Mittag, Nachmittag, Abend), glücklich (eingetragen, kaut kurz nach jedem Eintrag), stolz (Serien-Meilensteine oder Gewicht eingetragen), „vermisst dich“ (2 oder mehr Tage ohne Eintrag, ohne Vorwurf), schläft (nachts, 22–5 Uhr).
- **Fortschritt:** Jeder Tag mit mindestens einem Eintrag zählt. Bei 3, 7, 14, 30 und 60 Tagen schaltet der Fuchs Halstuch, Mütze, Brille, Krone und Umhang frei. Dazu „Tage in Folge“ und Rekord. Antippen zeigt Details und erlaubt Umbenennen.
- **Grundregel:** Der Fuchs reagiert nur darauf, **ob** du einträgst, nie auf Kalorien, Essen oder Gewicht. Seine Sprüche werden per Test auf Wertungen (Diät, „zu viel“, Körper usw.) geprüft. Er wird nie krank und stirbt nie, eine Lücke setzt nur die Serie zurück (außer du markierst den Tag im Verlauf als **Krank**: dann bleibt die Serie bestehen).
- **Ausblenden:** im Fuchs-Dialog („Ausblenden“) oder in den Einstellungen (Haken). Der Zustand wird immer aus deinen Einträgen berechnet, nichts geht bei einer Sicherung verloren.
- **Grenze:** Die Erinnerungen erscheinen nur, wenn du die App öffnest. Echte Push-Nachrichten bei geschlossener App brauchen einen Server und sind nicht eingebaut. Stell dir dafür feste Handy-Wecker (z. B. 12:30 und 19:30).

## Kalorienrechner (Einstellungen → Kalorienrechner öffnen)
Berechnet ein Tagesziel aus Geschlecht, Alter, Größe, Gewicht, Aktivität und Ziel (halten, langsam/moderat abnehmen, zunehmen). Alternativ trägst du dein Ziel weiter selbst ein.

- **Formel:** Grundumsatz nach Mifflin-St Jeor × Aktivitätsfaktor (1,4 / 1,6 / 1,8 / 2,0 nach EFSA). Ergebnis ist ein **Startwert**, im Einzelfall ±10–20 % daneben.
- **Anpassung beim Abnehmen:** Wer leichter wird, verbraucht weniger. Die App schlägt ein neues Ziel vor, wenn sich dein 7-Tage-Schnitt um mindestens 1 kg seit der letzten Rechnung geändert hat. Übernommen wird es **nur nach deiner Bestätigung** ("Übernehmen"/"Später"). Bei erreichtem Zielgewicht schlägt sie die Erhaltung vor. Ein selbst eingetipptes Ziel schaltet die Vorschläge ab.
- **Schutzgrenzen:** nur ab 18 Jahren; kein Abnehmen bei BMI unter 18,5; Zielgewicht nicht unter BMI 18,5; Defizit höchstens 20 % des Gesamtverbrauchs; Ziel nie unter dem Grundumsatz und mindestens 1.200 kcal (Frauen) bzw. 1.500 kcal (Männer). Diese Mindestwerte sind eine vorsichtige App-Grenze, keine bestätigte Leitlinie.
- **Warnung:** Fällt dein Gewichtstrend schneller als ca. 1 % pro Woche, zeigt die App eine Warnung.
- **Kein Ersatz für ärztliche Beratung.** Bei Schwangerschaft/Stillzeit, Diabetes, Herz- oder Nierenerkrankungen, Medikamenten oder einer Essstörung bitte ärztlich klären.
- Quellen: Frankenfield et al. 2005 (Mifflin-St Jeor am genauesten unter den gängigen Formeln, J Am Diet Assoc), Hall et al. 2011 (Lancet: Energieverbrauch sinkt mit dem Gewicht, die 3500-kcal-Regel überschätzt die Abnahme), EFSA (Aktivitätsfaktoren), NICE/NHS (ca. 500–600 kcal Defizit, 0,5–1 kg pro Woche).

## Tipp: Gemini-Key absichern
Für die **Web-App**: In Google AI Studio / Google Cloud den Key auf die Website-Adresse der App (`nicgeh217-dev.github.io`) beschränken und ein Kostenlimit setzen. Für die **Android-App** nur das Kostenlimit setzen, weil sie nicht unter dieser Adresse läuft und ein beschränkter Key dort nicht funktioniert. Dann richtet ein abgegriffener Key kaum Schaden an.

## Sicherung
Unter **Mehr → Sicherung** (oder Einstellungen) → **Sicherung teilen** öffnet sich das Teilen-Menü deines Handys: Schick die Datei an Google Drive, per E-Mail oder an dich selbst. **Als Datei speichern** lädt sie stattdessen herunter. Die Sicherung (Version 2) enthält Mahlzeiten, Produkte, Gewicht, Tagesstatus, Übungen, Trainingseinheiten und Ziele, aber keinen Gemini-Key; ältere Sicherungen (Version 1) lassen sich weiter einspielen. Fotos in der Warteschlange sind nicht dabei.

- **Erinnerung:** Auf „Heute“ erscheint ein Kasten, wenn du noch nie gesichert hast (ab 3 Tagen mit Daten) oder die letzte Sicherung mindestens 7 Tage alt ist und neue Einträge dazugekommen sind. „In 3 Tagen“ blendet ihn aus.
- **Wiederherstellen:** **Sicherung importieren** ersetzt alle aktuellen Daten (nach Rückfrage). Bei einer ungültigen Datei bleibt alles unverändert.
- **Daten weg?** Ist die App leer, erscheint auf „Heute“ die Karte „Neu hier oder zurück?“ mit **Sicherung wiederherstellen**. Die App fordert außerdem persistenten Speicher an; in den Einstellungen siehst du, ob Chrome ihn gewährt hat. Löschst du in Chrome „Cookies und Websitedaten“ für die Seite, sind die Daten trotzdem weg, deshalb regelmäßig sichern.

## Online-Sicherung (automatisch, verschlüsselt)
Unter **Mehr → Einstellungen → Online-Sicherung** sicherst du deine Daten automatisch in ein **privates GitHub-Gist**. Das schützt auch vor gelöschten Browserdaten oder einem neuen Handy.

- **Einrichten (einmalig):** Bei GitHub ein Token erzeugen (der Link steht in der App; klassisches Token, nur der Haken **gist**). Token und ein **eigenes Passwort** (mindestens 8 Zeichen) in die App eintragen, dann „Einrichten und jetzt sichern“.
- **Verschlüsselung:** Die Daten werden auf dem Handy mit deinem Passwort verschlüsselt (PBKDF2 und AES-256-GCM, direkt im Browser). GitHub sieht nur Zufallstext. **Ohne das Passwort ist die Sicherung nicht lesbar, es gibt keine Rettung.** Der Gemini-Key wird nie gesichert.
- **Wann gesichert wird:** automatisch beim Öffnen der App (und beim Zurückkehren in die App), höchstens einmal am Tag und nur, wenn sich etwas geändert hat. Eine App im Hintergrund oder nachts gibt es nicht. „Jetzt sichern“ geht jederzeit. Das Gist behält den Versionsverlauf.
- **Fehler:** Ist die App offline oder das Token abgelaufen, merkt sie sich den Fehler und zeigt ihn in den Einstellungen. Beim Start erscheint nichts.
- **Wichtig:** Token, Gist-Nummer und Passwort liegen auf dem Handy in derselben Datenbank wie deine Daten. Löscht Chrome alles, sind sie mit weg. Notiere sie dir deshalb **außerhalb des Handys** (Passwort-Manager). „Zugangsdaten anzeigen“ zeigt sie dir.
- **Wiederherstellen:** Auf einer leeren App erscheint auf „Heute“ der Knopf **Aus Online-Sicherung** (sonst in den Einstellungen). Token, Gist-Nummer und Passwort eingeben. Bei falschem Passwort bleibt alles unverändert. Danach ist die Online-Sicherung wieder eingeschaltet.
- **Ausschalten:** entfernt die Zugangsdaten vom Handy, das Gist bei GitHub bleibt bestehen.

## Updates
- **Web-App:** Gibt es eine neue Version, zeigt die App oben „Neue Version verfügbar“. Tippe auf **Neu laden**, wenn du gerade nichts bearbeitest.
- **Android-App:** Sie sieht höchstens alle 12 Stunden bei GitHub nach und zeigt einen Hinweis. **Laden** öffnet die neue APK im Browser, du installierst sie über die vorhandene App. Deine Daten bleiben erhalten. Von Hand geht es unter **Einstellungen → App-Version**.
