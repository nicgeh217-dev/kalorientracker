# Eingebaute deutsche Produktdatenbank

Stand: 2026-12-23, freigegeben ("Ja, bauen").

## Warum
Produkte aus Deutschland sollen beim Scannen zuverlässig erkannt werden. Bisher fragt der Scanner nur online bei Open Food Facts nach, zeigt oft den Namen ohne Marke ("Marzipan" statt "Ritter Sport Marzipan"), und ohne Scanner (Web-App, iPhone) hilft die Datenbank gar nicht.

## Ziele
- Die rund 20.000 in Deutschland meistgescannten Produkte liegen in der App: sofort da und offline.
- Reihenfolge beim Scan: eigene Produkte, eingebaute Datenbank, Open Food Facts online, dann Foto oder Handeingabe.
- Namenssuche unter "Produkte" in Web-App und Android-App.
- Marke im Namen, eingebaut und online.

## Nicht dabei
Kein Strichcode-Scanner für die Web-App, keine Suche über das Netz beim Tippen (das erlaubt Open Food Facts nicht), kein Zurückschreiben an Open Food Facts, keine automatische Aktualisierung der Datenbank.

## Wege
1. **Auszug einbauen (gewählt):** sofort, offline, auch für die Suche. Preis: rund 1,5 MB, die Daten altern.
2. Nur online verbessern: klein, hilft aber weder offline noch in der Web-App.
3. Eigener Server: aktuell, kostet aber Geld und Pflege und widerspricht "kein Server".

## Aufbau
- `scripts/products-fetch.py`: liest mit DuckDB nur die nötigen Spalten aus dem offiziellen Export (`food.parquet`) und schreibt die deutschen Produkte als JSON-Zeilen in einen Arbeitsordner. Der Export wird nicht gespeichert.
- `scripts/build-products.mjs`: prüft, sortiert nach Beliebtheit in Deutschland (`top-…-de-scans-…`), schreibt `data/produkte-de.txt`.
- `data/produkte-de.txt`: Kopf mit Quelle, Lizenz und Stand, danach je Zeile Strichcode, Marke und Name, kcal, Eiweiß, Kohlenhydrate, Fett, Ballaststoffe, Zucker, Portionsgramm (Tabulator, leer = unbekannt). Reihenfolge = Beliebtheit.
- `src/product-name.js`: Text säubern, vergleichbar machen, Marke und Name zusammensetzen.
- `src/product-db.js`: laden (erst bei Bedarf, wirft nie), nach Strichcode finden, nach Namen suchen.
- `sw.js`: eigener Speicher für die Datenbank, der App-Updates überlebt und nur bei neuem Datenstand neu lädt. Die Web-App lädt sie bei der ersten Suche.

## Aussortiert wird
Ungültige Strichcodes, Codes mit eingebautem Preis (13 Stellen, beginnt mit 2), Produkte ohne Namen, ohne Kalorien oder ohne Eiweiß, Kohlenhydrate und Fett, Werte außerhalb des Möglichen und Kalorien, die nicht zu den Nährwerten passen. Solche Produkte findet der Scan weiterhin online.

## Grenzen
Freiwillige pflegen die Daten. Der Hinweis "Prüfe die Werte mit der Packung" bleibt. Der Auszug steht unter der ODbL, die Quelle steht in der App.

## Gemessen (2026-12-23)
- 207.602 in Deutschland verkaufte und mindestens einmal gescannte Produkte im Export, davon 150.155 mit brauchbaren Werten. Von den 10.000 beliebtesten sind es 93 %.
- Anteil aller Scans, den die eingebauten Produkte abdecken: 20.000 rund 40 %, 50.000 rund 55 %, alle brauchbaren rund 84 %. Der Rest läuft wie bisher online. Mehr Produkte gibt es mit `node scripts/build-products.mjs ORDNER/de.jsonl 50000`.
- Hugging Face erlaubt 3000 Anfragen in 5 Minuten. Das Skript fragt deshalb die Adresse der Datei nur einmal ab.
