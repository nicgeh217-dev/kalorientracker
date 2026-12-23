package app.kalorientracker;

import android.Manifest;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract;
import android.text.format.DateFormat;
import android.view.View;
import android.widget.RemoteViews;
import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;

// Übersicht auf dem Startbildschirm: Datum, kommende Termine von heute (nur Titel), Fristen von heute, Kalorien.
// Die Termine liest das Widget selbst aus dem Kalender, damit sie ohne geöffnete App stimmen.
// Die Regeln für "heute" sind dieselben wie in src/agenda.js.
public class OverviewWidgetProvider extends AppWidgetProvider {
    private static final int MAX_TITLES = 3;
    private static final int ALARM_REQUEST = 4711;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        RemoteViews views = views(context);
        for (int id : ids) manager.updateAppWidget(id, views);
        scheduleMidnight(context);
    }

    private static RemoteViews views(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_overview);
        Context t = WidgetData.texts(c);
        Locale locale = WidgetData.locale(c);
        // Wochentag, Tag und Monat in der Schreibweise der Sprache: "Mittwoch, 23. Dezember", "Wednesday, December 23".
        v.setTextViewText(R.id.ow_date, new SimpleDateFormat(DateFormat.getBestDateTimePattern(locale, "EEEEdMMMM"), locale).format(new Date()));
        v.setTextViewText(R.id.ow_empty, t.getString(R.string.widget_overview_empty));

        // Jeder Titel in einer eigenen Zeile (einzeilig gekürzt), "+N weitere" in einer eigenen Zeile darunter.
        List<Event> events = todaysEvents(c);
        int[] rows = {R.id.ow_ev1, R.id.ow_ev2, R.id.ow_ev3};
        for (int i = 0; i < rows.length; i++) {
            if (i < events.size()) {
                v.setTextViewText(rows[i], events.get(i).title);
                v.setViewVisibility(rows[i], View.VISIBLE);
            } else {
                v.setViewVisibility(rows[i], View.GONE);
            }
        }
        if (events.size() > MAX_TITLES) {
            v.setTextViewText(R.id.ow_more, t.getString(R.string.widget_overview_more, events.size() - MAX_TITLES));
            v.setViewVisibility(R.id.ow_more, View.VISIBLE);
        } else {
            v.setViewVisibility(R.id.ow_more, View.GONE);
        }

        WidgetData.Deadlines d = WidgetData.deadlines(c);
        if (d.count <= 0) {
            v.setViewVisibility(R.id.ow_deadlines, View.GONE);
        } else {
            v.setTextViewText(R.id.ow_deadlines, d.count == 1
                ? t.getString(R.string.widget_overview_deadline, d.first)
                : t.getString(R.string.widget_overview_deadlines, d.count, d.first));
            v.setViewVisibility(R.id.ow_deadlines, View.VISIBLE);
        }
        v.setViewVisibility(R.id.ow_empty, events.isEmpty() && d.count <= 0 ? View.VISIBLE : View.GONE);

        NumberFormat nf = NumberFormat.getIntegerInstance(locale);
        int kcal = WidgetData.today(c, "kcal");
        int goal = WidgetData.prefs(c).getInt("goal", 0);
        v.setTextViewText(R.id.ow_kcal, goal > 0 ? t.getString(R.string.widget_overview_kcal, nf.format(kcal), nf.format(goal)) : nf.format(kcal) + " kcal");

        v.setOnClickPendingIntent(R.id.ow_root, WidgetData.action(c, "dashboard"));
        return v;
    }

    private static final class Event {
        final String title;
        final long begin;
        final boolean allDay;
        Event(String title, long begin, boolean allDay) { this.title = title; this.begin = begin; this.allDay = allDay; }
    }

    // Lokale Mitternacht von heute plus days Tage.
    private static long localMidnight(int days) {
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, 0);
        cal.set(Calendar.MINUTE, 0);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        cal.add(Calendar.DAY_OF_MONTH, days);
        return cal.getTimeInMillis();
    }

    private static String utcKey(long ms) {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f.format(new Date(ms));
    }

    // Termine von heute, die noch nicht vorbei sind: ganztägige zuerst, dann nach Beginn, dann nach Titel.
    private static List<Event> todaysEvents(Context c) {
        List<Event> out = new ArrayList<>();
        SharedPreferences p = WidgetData.prefs(c);
        if (p.getInt("calendarOn", 0) != 1) return out;
        if (c.checkSelfPermission(Manifest.permission.READ_CALENDAR) != PackageManager.PERMISSION_GRANTED) return out;
        Set<String> hidden = new HashSet<>(Arrays.asList(p.getString("calendarHidden", "").split(",")));

        long dayStart = localMidnight(0);
        long dayEnd = localMidnight(1);
        long now = System.currentTimeMillis();
        String today = WidgetData.todayKey();
        String untitled = WidgetData.texts(c).getString(R.string.widget_overview_untitled);

        Uri.Builder builder = CalendarContract.Instances.CONTENT_URI.buildUpon();
        ContentUris.appendId(builder, localMidnight(-1));
        ContentUris.appendId(builder, localMidnight(2));
        String[] projection = {
            CalendarContract.Instances.TITLE,
            CalendarContract.Instances.BEGIN,
            CalendarContract.Instances.END,
            CalendarContract.Instances.ALL_DAY,
            CalendarContract.Instances.CALENDAR_ID,
        };
        // Wie KalenderPlugin.listEvents: nur sichtbare Kalender, ohne abgesagte und ohne abgelehnte Termine.
        String selection = CalendarContract.Instances.VISIBLE + " = 1 AND (" + CalendarContract.Instances.STATUS + " IS NULL OR "
            + CalendarContract.Instances.STATUS + " != " + CalendarContract.Events.STATUS_CANCELED + ") AND ("
            + CalendarContract.Instances.SELF_ATTENDEE_STATUS + " IS NULL OR " + CalendarContract.Instances.SELF_ATTENDEE_STATUS + " != "
            + CalendarContract.Attendees.ATTENDEE_STATUS_DECLINED + ")";
        try (Cursor cur = c.getContentResolver().query(builder.build(), projection, selection, null, CalendarContract.Instances.BEGIN + " ASC")) {
            while (cur != null && cur.moveToNext()) {
                if (hidden.contains(String.valueOf(cur.getLong(4)))) continue;
                long begin = cur.getLong(1);
                long end = cur.getLong(2);
                boolean allDay = cur.getInt(3) == 1;
                boolean onDay;
                if (allDay) {
                    String start = utcKey(begin);
                    onDay = end > begin ? start.compareTo(today) <= 0 && today.compareTo(utcKey(end)) < 0 : start.equals(today);
                } else if (end == begin) {
                    onDay = begin >= dayStart && begin < dayEnd && begin >= now; // ohne Dauer: am Tag des Beginns, noch nicht vorbei
                } else {
                    onDay = begin < dayEnd && end > dayStart && end > now; // berührt heute, noch nicht vorbei
                }
                if (!onDay) continue;
                String title = cur.isNull(0) ? "" : cur.getString(0).trim();
                out.add(new Event(title.isEmpty() ? untitled : title, begin, allDay));
            }
        } catch (SecurityException e) {
            return new ArrayList<>();
        } catch (Exception e) {
            return new ArrayList<>();
        }
        out.sort((a, b) -> {
            if (a.allDay != b.allDay) return a.allDay ? -1 : 1;
            if (!a.allDay && a.begin != b.begin) return Long.compare(a.begin, b.begin);
            return a.title.compareTo(b.title);
        });
        return out;
    }

    // Kurz nach Mitternacht neu zeichnen (ungefährer Alarm, braucht kein Extra-Recht).
    private static void scheduleMidnight(Context c) {
        AlarmManager alarms = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;
        int[] ids = AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, OverviewWidgetProvider.class));
        Intent intent = new Intent(c, OverviewWidgetProvider.class)
            .setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        PendingIntent pi = PendingIntent.getBroadcast(c, ALARM_REQUEST, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        alarms.set(AlarmManager.RTC, localMidnight(1) + 60_000L, pi);
    }
}
