# Manual

[Deutsch](anleitung.md) · **English**

Every feature in detail. The short version, installation and the comparison between web app and Android app are in the [README](../README.en.md).

## First setup
1. Open the **More** tab → **Settings**.
2. Enter your daily calorie goal, or let the calculator suggest one.
3. Enter a Gemini API key (https://aistudio.google.com/apikey). The key is stored on your phone only, not in the code and not in the repo.

## Language
The app follows the language of your phone: German stays German, every other language gets English. You can change this under **Settings → Language** (Automatic, Deutsch, English). The app reloads for this. Entries you have already saved stay as they are, and a backup works in both languages. The built-in product database keeps the names as printed on German packages.

## Using the app
- **Navigation:** Today, **Training**, History, **More** (weight, products, settings, backup) and the plus button for logging. The Android app also has **Home**.
- **Today:** at the top the **week bar** (Monday to Sunday, dot = entries on that day, blue = rest day, pink = sick; tap to change the day, ‹ › to change the week). Below it at most one notice and the calorie card with the ring and the fox. Then the nutrients (protein, carbs, fat, fiber, sugar) and the meals in four sections: **Breakfast, Lunch, Dinner, Snacks** (preselected by time of day, can be changed in the form; "+" logs directly into a section). Tap a meal to edit or **delete** it (with "Undo" instead of a question). To move a meal to another section, hold the row briefly and then drag it. With a mouse you can drag right away.
- **Nutrients:** The rings show how far along you are towards a **reference value** and never turn red. Defaults: protein = your protein goal or 20% of calories, carbs 50%, fat 30%, fiber 30 g, sugar "at most" 10% of calories. These are only a guide. You can override each value under **Settings → Reference values for nutrients** (empty = default). Older entries without fiber or sugar show "–" instead of a false 0.
- **Plus button:** opens the choices **Take a photo, From gallery, Describe, Products, Manually**. Photos (up to 4 of the same product, e.g. front and nutrition label) and a description go to the scan dialog. Tap **Analyze** there.
  - If a nutrition label is readable, its values are read exactly. Fields marked in red were not recognized.
  - Foreign product names are translated, with the original name in brackets. If there is no label (restaurant, bakery) or only a description, the AI **estimates** the whole dish. Such entries are marked (**~**) and can be off by 20–40%.
  - After a scan the form only shows the name, a summary of the nutrition facts and the amount with quick buttons. **Edit values** opens all fields. If values are missing, the form is already open and the fields are marked.
- **Shortcuts on the app icon (web app on Android only):** Hold the icon to see "Scan a photo" and "Log weight".
- **Sharing photos (web app on Android only):** Share one or more photos in the gallery and choose "Kalorientracker". The app opens the scan dialog with the photos (up to 4) and the shared text as a description.
- **Note:** Shortcuts and sharing only work for the **installed** app.
- **Products:** via the plus button or under More ("Saved products"). Tap one to log a meal, ✎ renames it, corrects values or deletes it (with "Undo", old meals are kept).
  - **Product database:** Type at least 3 characters into the search field, for example "Haribo Gold". Matches from the 20,000 products scanned most often in Germany appear below your own products. Tap one to log it, after that it is one of your products. The web app loads the database on your first search, from then on it also works offline. The data comes from Open Food Facts and is maintained by volunteers: compare the values with the package.
- **Offline:** Without internet you can save photos for later. They appear on "Today" under "Waiting to be analyzed" and can be analyzed once you are online.
- **Improving an estimate:** "Estimate again with a hint" in the form, e.g. "small portion, no oil".
- **Goals (Settings):** calories, optionally protein and target weight. With a target weight, "Weight" shows a rough forecast from the last 4 weeks.
- **Weight:** under **More → Weight**: one entry per day and a chart over time.
- **Numbers:** In English "1,200" means one thousand two hundred. For decimals you can type 72.5 or 72,5.
- **History:** week bar and the card of the selected day with the switches **Rest day** and **Sick**. A sick day doesn't break the fox streak (but doesn't count either), a rest day only affects training. "Your year" shows streak, best and total days and a **heatmap of the year**: the color only shows **how many entries** you had that day, not calories. "Last 7 days" shows average kcal, days on target and bars with a goal line.

## Training
**Training** tab: **Start workout**, set **Rest day today** or **add a past workout**. Below are your "Recent workouts" (tap for details and **Delete** with undo) and your **Exercises**.

- **Exercises:** The first time, the app offers suggestions (squat, bench press, deadlift and more). You can search the catalog in English and German or create your own exercises with a muscle group. Old workouts are kept when you delete an exercise.
- **Workout:** Add exercises, enter weight and reps for each set (filled in from last time, 0 kg = bodyweight) and check it off. The check mark starts the **rest timer** (90 s by default, adjustable between 30 and 300 s, the phone vibrates at the end). Finishing saves the workout, title and duration are created automatically. The open workout is saved as you go: after reloading or closing the app you can continue with "Resume open workout". Sets without a check mark or without reps are not saved.
- **Template:** "Repeat last workout" or, in the details of a workout, "Repeat this workout" copies exercises and sets into a new workout.
- **Weekly goal:** The "This week" card counts your training days (Monday to Sunday). Tap it to set an optional goal of 1 to 7 days. The app only counts, it never judges.
- **Records:** For a new best (estimated maximum according to Epley: weight × (1 + reps / 30)) the fox appears with a crown. The first set of an exercise never counts as a record.
- **Progress (in History):** weight, your three best exercises, muscle split of the last 30 days, sets per week (8 weeks) and the strength curve for each exercise.

## Android app only
These parts are not in the web app. All of them are optional and can be switched on one by one.

- **Overview ("Home" tab):** the day at a glance: next event, events and deadlines, tasks, mail, a look at tomorrow from 6 pm, plus body values, calories and training. You choose in the settings whether the app starts with "Overview" or "Today".
- **Tasks:** add them with or without a date and check them off. A task with a date appears as a deadline under "Today".
- **Calendar:** Settings → Calendar → connect. The app only reads the calendars on your phone and changes nothing. You can hide individual calendars.
- **Mail:** Settings → Mail. Shows the Gmail notifications currently on your phone, with sender and subject. That is not your whole inbox. If the switch is locked in Android: open App info, tap ⋮ in the top right, "Allow restricted settings".
- **Health Connect:** Settings → Health Connect. Reads for example sleep, steps and resting heart rate that your watch or band stores there. Tap a tile to see 7, 30 or 90 days. If you like, the app writes the calories and protein of your meals back.
- **Barcode:** via the plus button. The app first searches your products, then the built-in product database (offline too) and finally Open Food Facts on the internet.
- **Widgets:** calories, nutrition, body, quick access and overview. Hold the home screen → Widgets → Kalorientracker. They use the language set in the app.
- **Rest timer:** tells you that your rest is over even when the phone is locked.
- **Themes:** Clear, Night, Konbini and Forest, in the settings.

## Animations
On a cold start (once per session, about 2.4 s, tap to skip) the fox hops into a ring. When you log something, a matching symbol flies to the fox, and numbers and rings count up. If your phone is set to **reduce motion**, there is no splash and no flight, and numbers jump right away.

## Fox companion
A small fox in the calorie card on "Today" reminds you to track and is happy about entries. You can name it or decline it on the first start.

- **Moods:** curious (nothing logged today yet), happy (logged something), proud (streak milestones or weight logged), missed you (2 or more days without an entry, no blame), asleep (at night, 10 pm to 5 am).
- **Progress:** Every day with at least one entry counts. At 3, 7, 14, 30 and 60 days the fox unlocks a scarf, beanie, glasses, crown and cape.
- **Basic rule:** The fox only reacts to **whether** you log, never to calories, food or weight. It never gets sick and never dies. A gap only resets the streak, unless you mark the day as **sick** in History.
- **Hiding it:** in the fox dialog ("Hide") or in the settings.
- **Limit:** Reminders only appear when you open the app. Real push messages would need a server and are not built in.

## Calorie calculator (Settings → Open calorie calculator)
Calculates a daily goal from sex, age, height, weight, activity and goal (maintain, lose slowly or moderately, gain). You can also enter your own goal.

- **Formula:** basal metabolic rate according to Mifflin-St Jeor × activity factor (1.4 / 1.6 / 1.8 / 2.0 according to EFSA). The result is a **starting point**, off by ±10–20% in individual cases.
- **Adjusting while losing weight:** A lighter body uses less energy. The app suggests a new goal when your 7-day average has changed by at least 1 kg since the last calculation. It is only applied **after you confirm it**. Entering your own goal switches the suggestions off.
- **Safety limits:** only from age 18; no weight loss at a BMI below 18.5; target weight not below BMI 18.5; deficit at most 20% of total expenditure; goal never below the basal metabolic rate and at least 1,200 kcal (women) or 1,500 kcal (men). These minimums are a cautious limit of the app, not a confirmed guideline.
- **Warning:** If your weight trend drops faster than about 1% per week, the app shows a warning.
- **Not a substitute for medical advice.** If you are pregnant or breastfeeding, have diabetes, heart or kidney disease, take medication or have an eating disorder, please ask a doctor.
- Sources: Frankenfield et al. 2005 (J Am Diet Assoc), Hall et al. 2011 (Lancet), EFSA (activity factors), NICE/NHS (deficit of about 500–600 kcal, 0.5–1 kg per week).

## Tip: protect your Gemini key
For the **web app**: in Google AI Studio / Google Cloud, limit the key to the address of the app (`nicgeh217-dev.github.io`) and set a spending limit. For the **Android app**, only set the spending limit: it doesn't run under this address, so a limited key would not work there.

## Backup
**More → Backup** (or Settings) → **Share backup** opens the share menu of your phone: send the file to Google Drive, by email or to yourself. **Save as file** downloads it instead. The backup contains meals, products, weight, day status, exercises, workouts and goals, but no Gemini key and no waiting photos.

- **Reminder:** "Today" shows a notice if you have never made a backup (from 3 days with data) or if the last one is at least 7 days old and there are new entries.
- **Restoring:** **Import backup** replaces all current data (after asking). If the file is invalid, nothing changes.
- **Data gone?** If the app is empty, "Today" shows the card "New here or coming back?" with **Restore backup**. If you clear "Cookies and site data" for the page in Chrome, the data is gone, so back up regularly.

## Online backup (automatic, encrypted)
Under **More → Settings → Online backup** your data is backed up automatically to a **private GitHub gist**. This also protects you if browser data gets deleted or you get a new phone.

- **Setup (once):** Create a token on GitHub (the link is in the app; classic token, only the **gist** box). Enter the token and **your own password** (at least 8 characters) in the app, then tap "Set up and back up now".
- **Encryption:** The data is encrypted on your phone with your password (PBKDF2 and AES-256-GCM). GitHub only sees random text. **Without the password the backup can't be read, there is no recovery.** The Gemini key is never backed up.
- **When it runs:** when you open the app or come back to it, at most once a day and only if something changed. "Back up now" works at any time.
- **Errors:** If the app is offline or the token has expired, it remembers the error and shows it in the settings.
- **Important:** Token, gist ID and password are stored on the phone in the same database as your data. Write them down **somewhere outside your phone** (password manager). "Show credentials" displays them.
- **Restoring:** An empty app shows the button **From online backup** on "Today" (otherwise in the settings). Enter token, gist ID and password. If the password is wrong, nothing changes.
- **Switching off:** removes the credentials from the phone, the gist on GitHub is kept.

## Updates
- **Web app:** If there is a new version, the app shows "New version available". Tap **Reload** when you're not in the middle of editing.
- **Android app:** It checks GitHub at most every 12 hours and shows a notice. **Download** opens the new APK in the browser, and you install it over the existing app. Your data is kept. You can also check yourself under **Settings → App version**.
