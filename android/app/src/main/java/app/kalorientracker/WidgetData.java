package app.kalorientracker;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import com.getcapacitor.PluginCall;
import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

// Gemeinsame Daten der Widgets. Android kann die App-Datenbank nicht lesen, darum schickt die Web-App die Tageswerte hierher.
final class WidgetData {
    private static final String PREFS = "kalorien_widget";
    private static final String[] KEYS = {"kcal", "goal", "protein", "carbs", "fat", "proteinGoal", "carbsGoal", "fatGoal", "steps", "sleepMin", "restingHr",
        "dueTodayCount", "dueTomorrowCount", "calendarOn"};
    // Texte für das Übersicht-Widget: Fristen von heute und morgen (für den Wechsel um Mitternacht), ausgeblendete Kalender.
    // lang: Sprache der App, z. B. "de-DE" oder "en-US".
    private static final String[] TEXT_KEYS = {"tomorrowKey", "dueTodayFirst", "dueTomorrowFirst", "calendarHidden", "lang"};

    private WidgetData() {}

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void save(Context context, PluginCall call) {
        SharedPreferences.Editor e = prefs(context).edit();
        e.putString("dateKey", call.getString("dateKey", ""));
        for (String k : KEYS) e.putInt(k, call.getInt(k, 0));
        for (String k : TEXT_KEYS) e.putString(k, call.getString(k, ""));
        e.apply();
    }

    // Sprache der App. Hat sie noch keine geschickt, gilt die des Handys: Deutsch bleibt Deutsch, alles andere wird Englisch.
    static Locale locale(Context context) {
        String lang = prefs(context).getString("lang", "");
        if (!lang.isEmpty()) return Locale.forLanguageTag(lang);
        String device = Locale.getDefault().getLanguage();
        if (device.equals("de")) return Locale.GERMANY;
        return device.equals("en") ? Locale.getDefault() : Locale.UK;
    }

    // Ganze Zahlen: "2.412" bzw. "2,412". Nicht nach der Region, sonst stünde auf "English (Germany)" der deutsche Punkt.
    static NumberFormat numbers(Context context) {
        return NumberFormat.getIntegerInstance(locale(context).getLanguage().equals("de") ? Locale.GERMANY : Locale.US);
    }

    // Liefert die Android-Texte in der Sprache der App, auch wenn das Handy anders eingestellt ist.
    static Context texts(Context context) {
        Configuration config = new Configuration(context.getResources().getConfiguration());
        config.setLocale(locale(context));
        return context.createConfigurationContext(config);
    }

    static String todayKey() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    // Fristen für heute: die von heute, wenn die App heute zuletzt geschickt hat; die von "morgen", wenn das gestern war.
    // Sonst sind die Daten zu alt, dann keine Fristen.
    static final class Deadlines {
        final int count;
        final String first;
        Deadlines(int count, String first) { this.count = count; this.first = first; }
    }

    static Deadlines deadlines(Context context) {
        SharedPreferences p = prefs(context);
        String today = todayKey();
        if (today.equals(p.getString("dateKey", ""))) return new Deadlines(p.getInt("dueTodayCount", 0), p.getString("dueTodayFirst", ""));
        if (today.equals(p.getString("tomorrowKey", ""))) return new Deadlines(p.getInt("dueTomorrowCount", 0), p.getString("dueTomorrowFirst", ""));
        return new Deadlines(0, "");
    }

    // Stammen die Werte von gestern, gilt für heute 0.
    static int today(Context context, String key) {
        SharedPreferences p = prefs(context);
        String today = todayKey();
        return today.equals(p.getString("dateKey", "")) ? p.getInt(key, 0) : 0;
    }

    static PendingIntent action(Context context, String act) {
        Intent intent = new Intent(context, MainActivity.class)
            .setAction(MainActivity.ACTION_WIDGET)
            .putExtra(MainActivity.EXTRA_ACT, act)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, act.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent open(Context context) {
        Intent intent = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, 1, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        for (Class<? extends AppWidgetProvider> cls : new Class[] {KalorienWidgetProvider.class, NutritionWidgetProvider.class, BodyWidgetProvider.class, OverviewWidgetProvider.class, QuickWidgetProvider.class}) {
            int[] ids = manager.getAppWidgetIds(new ComponentName(context, cls));
            if (ids.length == 0) continue;
            try {
                cls.getDeclaredConstructor().newInstance().onUpdate(context, manager, ids);
            } catch (ReflectiveOperationException ignored) {
                // Das Widget zeigt dann den letzten Stand.
            }
        }
    }
}
