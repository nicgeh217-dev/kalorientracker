# Fremde Bausteine / Third-party components

Der eigene Code steht unter der [MIT-Lizenz](LICENSE). Diese Teile haben eigene Lizenzen.
The project's own code is under the [MIT License](LICENSE). These parts have their own licenses.

| Baustein / Component | Wofür / Used for | Lizenz / License |
|---|---|---|
| [Barlow Condensed](https://github.com/jpt/barlow), [Figtree](https://github.com/erikdkennedy/figtree) | Schriften / Fonts | [SIL OFL 1.1](fonts/OFL.txt) |
| [Open Food Facts](https://openfoodfacts.org) | Eingebaute Produktdatenbank `data/produkte-de.txt` und Abfrage unbekannter Strichcodes / Built-in product database and lookup of unknown barcodes | [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) |
| [Capacitor](https://github.com/ionic-team/capacitor) (+ [Camera](https://github.com/ionic-team/capacitor-camera), [Local Notifications](https://github.com/ionic-team/capacitor-local-notifications)) | Android-App | MIT |
| [@capacitor-mlkit/barcode-scanning](https://github.com/capawesome-team/capacitor-mlkit) | Strichcode-Scanner / Barcode scanner (Android) | Apache-2.0 |
| [@capgo/capacitor-health](https://github.com/Cap-go/capacitor-health) | Health Connect (Android) | MPL-2.0 |
| [Google ML Kit](https://developers.google.com/ml-kit/terms) | Strichcodes erkennen / Barcode recognition (Android) | Google ML Kit Terms |

`data/produkte-de.txt` enthält Daten von Open Food Facts, verfügbar unter der Open Database License (ODbL) 1.0. Es ist ein bearbeiteter Auszug (ausgewählt, geprüft, gerundet, Marke und Name verbunden) und steht unter derselben Lizenz. Erstellt mit `scripts/products-fetch.py` und `scripts/build-products.mjs`.
`data/produkte-de.txt` contains data from Open Food Facts, available under the Open Database License (ODbL) 1.0. It is an adapted extract (selected, checked, rounded, brand and name joined) and is offered under the same license.

Die Android-App nutzt die Pakete unverändert. The Android app uses these packages unmodified.
