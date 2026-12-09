package app.kalorientracker;

import android.app.ActivityOptions;
import android.app.Notification;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Gmail-Benachrichtigungen für die Übersicht (Gegenstück: src/native-mail.js). Liest nur, was gerade auf dem Handy steht,
// und öffnet eine Mail über ihre Benachrichtigung. Speichert nichts.
@CapacitorPlugin(name = "Mail")
public class MailPlugin extends Plugin {
    private static final String GMAIL = "com.google.android.gm";

    private boolean hasAccess() {
        Context c = getContext();
        return NotificationManagerCompat.getEnabledListenerPackages(c).contains(c.getPackageName());
    }

    private boolean hasGmail() {
        return getContext().getPackageManager().getLaunchIntentForPackage(GMAIL) != null;
    }

    private static String text(CharSequence s) {
        return s == null ? null : s.toString();
    }

    // Vom ausgeklappten Text (Betreff und Anfang der Mail) nur die erste nicht leere Zeile: mehr braucht die Übersicht nicht.
    private static String firstLine(CharSequence s) {
        if (s == null) return null;
        for (String line : s.toString().split("\n")) {
            String t = line.trim();
            if (!t.isEmpty()) return t;
        }
        return null;
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject out = new JSObject();
        boolean access = hasAccess();
        boolean listening = GmailListener.instance != null;
        // Nach einem App-Update bindet Android den Dienst manchmal nicht neu: dann darum bitten.
        if (access && !listening) {
            try {
                android.service.notification.NotificationListenerService.requestRebind(new ComponentName(getContext(), GmailListener.class));
            } catch (Exception ignored) { }
        }
        out.put("access", access);
        out.put("listening", listening);
        out.put("gmail", hasGmail());
        call.resolve(out);
    }

    // Nur Gmail; Gruppen-Zusammenfassungen (summary), laufende Meldungen (ongoing) und Kategorie werden mitgeschickt, JS filtert.
    @PluginMethod
    public void list(PluginCall call) {
        GmailListener listener = GmailListener.instance;
        if (listener == null || !hasAccess()) {
            call.reject("not listening");
            return;
        }
        try {
            StatusBarNotification[] active = listener.getActiveNotifications();
            JSArray items = new JSArray();
            if (active != null) {
                for (StatusBarNotification sbn : active) {
                    if (!GMAIL.equals(sbn.getPackageName())) continue;
                    Notification n = sbn.getNotification();
                    Bundle extras = n.extras;
                    JSObject item = new JSObject();
                    item.put("key", sbn.getKey());
                    item.put("title", extras == null ? null : text(extras.getCharSequence(Notification.EXTRA_TITLE)));
                    item.put("text", extras == null ? null : text(extras.getCharSequence(Notification.EXTRA_TEXT)));
                    item.put("bigText", extras == null ? null : firstLine(extras.getCharSequence(Notification.EXTRA_BIG_TEXT)));
                    // Zeit der Mail; getPostTime ändert sich, wenn Gmail die Benachrichtigung neu einstellt.
                    item.put("when", n.when > 0 ? n.when : sbn.getPostTime());
                    item.put("category", n.category);
                    item.put("ongoing", (n.flags & (Notification.FLAG_ONGOING_EVENT | Notification.FLAG_FOREGROUND_SERVICE)) != 0);
                    item.put("summary", (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0);
                    items.put(item);
                }
            }
            JSObject out = new JSObject();
            out.put("items", items);
            call.resolve(out);
        } catch (Exception e) {
            call.reject("not listening");
        }
    }

    // Öffnet genau diese Mail. Ist die Benachrichtigung weg oder klappt das Senden nicht, öffnet sich Gmail.
    @PluginMethod
    public void open(PluginCall call) {
        String key = call.getString("key", "");
        boolean opened = false;
        GmailListener listener = GmailListener.instance;
        try {
            if (listener != null && !key.isEmpty()) {
                StatusBarNotification[] found = listener.getActiveNotifications(new String[] { key });
                PendingIntent pi = found != null && found.length > 0 ? found[0].getNotification().contentIntent : null;
                if (pi != null) {
                    Bundle options = null;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                        options = ActivityOptions.makeBasic()
                            .setPendingIntentBackgroundActivityStartMode(ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED)
                            .toBundle();
                    }
                    pi.send(getContext(), 0, null, null, null, null, options);
                    opened = true;
                }
            }
        } catch (PendingIntent.CanceledException e) {
            opened = false;
        } catch (Exception e) {
            opened = false;
        }
        if (!opened) {
            Intent gmail = getContext().getPackageManager().getLaunchIntentForPackage(GMAIL);
            if (gmail != null) {
                gmail.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try { getContext().startActivity(gmail); } catch (Exception ignored) { }
            }
        }
        JSObject out = new JSObject();
        out.put("opened", opened);
        call.resolve(out);
    }

    @PluginMethod
    public void openAccessSettings(PluginCall call) {
        start(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS), call);
    }

    // Für "Eingeschränkte Einstellungen zulassen" (App nicht aus dem Play Store).
    @PluginMethod
    public void openAppInfo(PluginCall call) {
        start(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName())), call);
    }

    private void start(Intent intent, PluginCall call) {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("could not open settings");
        }
    }
}
