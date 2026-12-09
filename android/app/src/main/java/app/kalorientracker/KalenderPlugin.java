package app.kalorientracker;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

// Liest Kalender und Termine aus dem Android-Kalender (Gegenstück: src/native-calendar.js). Nur lesen, nie schreiben.
// checkPermissions und requestPermissions (Alias "calendar") bringt Capacitor selbst mit.
@CapacitorPlugin(
    name = "Kalender",
    permissions = { @Permission(alias = "calendar", strings = { Manifest.permission.READ_CALENDAR }) }
)
public class KalenderPlugin extends Plugin {

    private static final int MAX_EVENTS = 200;

    private boolean allowed() {
        return getPermissionState("calendar") == PermissionState.GRANTED;
    }

    // JS-Zahlen kommen je nach Größe als Integer, Long oder Double an.
    private static Long number(PluginCall call, String key) {
        Object value = call.getData().opt(key);
        return value instanceof Number ? ((Number) value).longValue() : null;
    }

    private static String text(Cursor c, int i) {
        return c.isNull(i) ? "" : c.getString(i);
    }

    @PluginMethod
    public void listCalendars(PluginCall call) {
        if (!allowed()) {
            call.reject("Kein Kalenderrecht");
            return;
        }
        String[] projection = {
            CalendarContract.Calendars._ID,
            CalendarContract.Calendars.CALENDAR_DISPLAY_NAME,
            CalendarContract.Calendars.ACCOUNT_NAME,
            CalendarContract.Calendars.CALENDAR_COLOR,
        };
        JSArray list = new JSArray();
        ContentResolver resolver = getContext().getContentResolver();
        try (Cursor c = resolver.query(CalendarContract.Calendars.CONTENT_URI, projection,
                CalendarContract.Calendars.VISIBLE + " = 1", null, CalendarContract.Calendars.CALENDAR_DISPLAY_NAME + " ASC")) {
            while (c != null && c.moveToNext()) {
                JSObject o = new JSObject();
                o.put("id", c.getLong(0));
                o.put("name", text(c, 1));
                o.put("account", text(c, 2));
                if (!c.isNull(3)) o.put("color", String.format("#%06X", 0xFFFFFF & c.getInt(3)));
                list.put(o);
            }
        } catch (Exception e) {
            call.reject("Kalender nicht lesbar", e);
            return;
        }
        JSObject result = new JSObject();
        result.put("calendars", list);
        call.resolve(result);
    }

    @PluginMethod
    public void listEvents(PluginCall call) {
        if (!allowed()) {
            call.reject("Kein Kalenderrecht");
            return;
        }
        Long from = number(call, "from");
        Long to = number(call, "to");
        if (from == null || to == null || to <= from) {
            call.reject("Zeitraum fehlt");
            return;
        }
        Uri.Builder builder = CalendarContract.Instances.CONTENT_URI.buildUpon();
        ContentUris.appendId(builder, from);
        ContentUris.appendId(builder, to);
        String[] projection = {
            CalendarContract.Instances.EVENT_ID,
            CalendarContract.Instances.TITLE,
            CalendarContract.Instances.BEGIN,
            CalendarContract.Instances.END,
            CalendarContract.Instances.ALL_DAY,
            CalendarContract.Instances.CALENDAR_ID,
        };
        // Nur sichtbare Kalender (wie listCalendars), ohne abgesagte Termine und ohne solche, die ich abgelehnt habe.
        String selection = CalendarContract.Instances.VISIBLE + " = 1 AND (" + CalendarContract.Instances.STATUS + " IS NULL OR " + CalendarContract.Instances.STATUS + " != "
            + CalendarContract.Events.STATUS_CANCELED + ") AND (" + CalendarContract.Instances.SELF_ATTENDEE_STATUS + " IS NULL OR "
            + CalendarContract.Instances.SELF_ATTENDEE_STATUS + " != " + CalendarContract.Attendees.ATTENDEE_STATUS_DECLINED + ")";
        JSArray list = new JSArray();
        ContentResolver resolver = getContext().getContentResolver();
        try (Cursor c = resolver.query(builder.build(), projection, selection, null, CalendarContract.Instances.BEGIN + " ASC")) {
            int count = 0;
            while (c != null && c.moveToNext() && count < MAX_EVENTS) {
                long begin = c.getLong(2);
                String title = text(c, 1).trim();
                JSObject o = new JSObject();
                o.put("id", c.getLong(0) + ":" + begin); // Wiederholungen: dieselbe Termin-ID, anderer Beginn
                o.put("title", title.isEmpty() ? "(ohne Titel)" : title);
                o.put("begin", begin);
                o.put("end", c.getLong(3));
                o.put("allDay", c.getInt(4) == 1);
                o.put("calendarId", c.getLong(5));
                list.put(o);
                count++;
            }
        } catch (Exception e) {
            call.reject("Termine nicht lesbar", e);
            return;
        }
        JSObject result = new JSObject();
        result.put("events", list);
        call.resolve(result);
    }
}
