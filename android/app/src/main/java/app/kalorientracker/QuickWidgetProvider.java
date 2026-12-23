package app.kalorientracker;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

// Schnellzugriff: vier Knöpfe, die direkt Foto, Strichcode, Training und Gewicht öffnen.
public class QuickWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_quick);
        Context t = WidgetData.texts(context);
        label(v, R.id.qw_camera, R.id.qw_camera_label, t.getString(R.string.widget_photo));
        label(v, R.id.qw_barcode, R.id.qw_barcode_label, t.getString(R.string.widget_scan));
        label(v, R.id.qw_workout, R.id.qw_workout_label, t.getString(R.string.widget_workout));
        label(v, R.id.qw_weight, R.id.qw_weight_label, t.getString(R.string.widget_weight));
        v.setOnClickPendingIntent(R.id.qw_camera, WidgetData.action(context, "camera"));
        v.setOnClickPendingIntent(R.id.qw_barcode, WidgetData.action(context, "barcode"));
        v.setOnClickPendingIntent(R.id.qw_workout, WidgetData.action(context, "workout"));
        v.setOnClickPendingIntent(R.id.qw_weight, WidgetData.action(context, "weight"));
        for (int id : ids) manager.updateAppWidget(id, v);
    }

    // Beschriftung und derselbe Text für Vorleser.
    private static void label(RemoteViews v, int button, int text, String value) {
        v.setTextViewText(text, value);
        v.setContentDescription(button, value);
    }
}
