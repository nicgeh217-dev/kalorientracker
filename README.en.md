# Kalorientracker

[Deutsch](README.md) · **English**

Take a photo of a nutrition label and you're done. The app reads the values, including on Korean, Japanese and Chinese packaging, and adds up your calories and nutrients. It also tracks workouts and weight, and comes with a small fox that is happy about every entry and never judges what you eat.

There is no account, no advertising and no app server. Your entries stay on your device.

The app speaks English and German. It follows the language of your phone, and you can change it in the settings. "Kalorientracker" is German for calorie tracker.

**[Open the web app](https://nicgeh217-dev.github.io/kalorientracker/)** · **[Download the Android app (APK)](https://github.com/nicgeh217-dev/kalorientracker/releases/latest)** · [Manual](docs/manual.md)

| Scanned label | Today | Training |
|:---:|:---:|:---:|
| <img src="docs/bilder/web-scan.png" width="230" alt="Scan result: tuna kimbap with 205 kcal and adjustable amount"> | <img src="docs/bilder/web-heute.png" width="230" alt="Day view with remaining calories, nutrients and the week"> | <img src="docs/bilder/web-training.png" width="230" alt="Training history with records and muscle groups"> |

All pictures show made-up data and the German version.

## What it does

- **Photograph a label or a meal:** If there is a nutrition label, the values are read from it. Without one, the AI estimates, and the entry is marked as an estimate. You check everything before saving.
- **German product database:** 20,000 of the products scanned most often in Germany are built in. You can find them by name or brand, even offline. The Android app also recognizes them by barcode.
- **Your day at a glance:** calories, protein, carbs, fat, fiber and sugar, grouped by meal.
- **Training:** sessions with sets, weights, a rest timer, records and progress per exercise.
- **Weight and goals:** history, a rough forecast and a calorie calculator with safety limits.
- **Patterns:** the app compares your last few weeks and shows what often occurs together. Only when you ask for it.
- **Offline:** you can add entries without internet. Photos can be saved and read later.
- **Backup:** as a file, or automatic and encrypted in your own GitHub Gist.

## Web app or Android app?

Both share the same core: food, training, weight, history and backup. What differs is where they run.

- The **web app** is a website that behaves like an app. You open a link and can add it to your home screen. It also runs on iPhones and computers. In return, it can only do what the browser allows.
- The **Android app** is installed on your phone from a file (APK). With your permission it can work with the phone itself: widgets, calendar, health data and notifications.

| | Web app | Android app |
|---|---|---|
| Runs on | Android, iPhone, computer | Android 8 or newer |
| Installing | open the link | download the APK and allow the install |
| Updates | automatic | notice in the app, then install the new APK |
| Photo scan, training, weight, history, backup | ✓ | ✓ |
| Works offline | ✓ | ✓ |
| Product database with name search | ✓ (loads on your first search) | ✓ (included from the start) |
| Share photos from the gallery into the app, icon shortcuts | ✓ (Android only) | – |
| Daily overview with tasks, calendar and Gmail subject lines | – | ✓ |
| Sleep, steps, heart rate and more from Health Connect | – | ✓ |
| Five home screen widgets | – | ✓ |
| Barcode scanner | – | ✓ |
| Rest timer alerts while the phone is locked | – | ✓ |
| Four designs | – | ✓ |
| Where data is stored | in the browser. Clearing the site data deletes your entries | in the app. Uninstalling it deletes your entries |

**Which one is for you?** To try it out, on an iPhone or on a computer, use the web app. If you have an Android phone and want everything in one place, use the Android app.

**Important:** the two store data separately and do not sync. To move, choose "Share backup" in one and "Import backup" in the other. Importing replaces whatever is already there.

| Overview | Today | Sleep |
|:---:|:---:|:---:|
| <img src="docs/bilder/app-uebersicht.png" width="230" alt="Android app: overview with appointments, deadlines and tasks"> | <img src="docs/bilder/app-heute.png" width="230" alt="Android app: day view with calories, sleep and steps"> | <img src="docs/bilder/app-schlaf.png" width="230" alt="Android app: sleep phases over the last 30 days"> |

These three screens are from the Android app.

## Installing

**Web app on Android:** open the [link](https://nicgeh217-dev.github.io/kalorientracker/) in Chrome, tap the ⋮ menu, then "Add to Home screen".

**Web app on iPhone:** open the link in Safari, tap the share icon, then "Add to Home Screen".

**Android app:**
1. Open the [latest release](https://github.com/nicgeh217-dev/kalorientracker/releases/latest) and download `Kalorientracker.apk`.
2. Open the file. Android asks whether your browser may install apps. Allow it for this step.
3. Calendar, Health Connect and mail can be switched on one by one in the settings later, if you want them.

The app is not on the Play Store, so Android shows a warning when you install it.

## Setting up photo recognition

The app uses Google Gemini to read photos. You need your own key, which [Google AI Studio](https://aistudio.google.com/apikey) also offers for free. The app guides you through the setup in three steps. Google requires users to be 18 or older. Without a key, you enter the values yourself.

## Your data

Entries stay on your device. These features send something to other services:

- **Photo scan and lookup:** photos, description or barcode go to Google Gemini, using your key.
- **Patterns:** averages, for example about food, sleep and heart rate, go to Google Gemini. The first time, the app shows you which ones before sending.
- **Unknown barcode:** if it is not in the built-in database, the number goes to Open Food Facts.
- **Online backup:** stored encrypted in your own GitHub account.

Appointments and mail are only displayed. They are not stored or sent anywhere. The full details are on the [privacy page](https://nicgeh217-dev.github.io/kalorientracker/privacypolicy.html).

## Tech

- JavaScript with no framework and no build step, storage in IndexedDB, a service worker for offline use
- Android shell built with [Capacitor](https://capacitorjs.com), plus custom Java code for widgets, calendar and Gmail notifications
- More than 600 automated tests using the Node.js test runner. They run on GitHub on every push, and then the APK is built.
- Developed together with [Claude Code](https://claude.com/claude-code)

```bash
npm test                     # all tests, no packages needed
python -m http.server 8080   # open locally: http://localhost:8080
```

- `main` is the published web app, the Android app is built from `native`.
- For every change to the web app, raise the number in `CACHE` in `sw.js` and add new files to `ASSETS`. Otherwise the app will not notice the update.
- The version is set in `package.json` and `src/build-info.js`.
- Texts are written in German in the code and wrapped in `tr()`. The English version is in `src/en.js`, and a test reports anything that is missing.
- To refresh the product database, run `scripts/products-fetch.py`, then `scripts/build-products.mjs`. Both explain their usage at the top of the file (German).
- Design notes and plans (German) are in `docs/superpowers/`.

## Notes and license

This is a personal project and not a medical device. Estimated nutrition values can be off by 20 to 40%. The product database is maintained by volunteers, so compare its values with the package. It does not replace medical advice, especially if you have a health condition, are pregnant or have an eating disorder.

The code is under the [MIT License](LICENSE). The product database in `data/` is an extract from [Open Food Facts](https://openfoodfacts.org) and is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Fonts and third-party packages have [their own licenses](THIRD-PARTY.md). Bugs and ideas are welcome as an [issue](https://github.com/nicgeh217-dev/kalorientracker/issues). Please leave out personal health data.
