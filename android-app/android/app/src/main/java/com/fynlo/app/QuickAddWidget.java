package com.fynlo.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;

/** Home-screen buttons that open Fynlo's quick-add screen with the category chosen. */
public class QuickAddWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_quick_add);
        bind(context, views, R.id.widget_food, 1, "?c=food");
        bind(context, views, R.id.widget_transport, 2, "?c=transport");
        bind(context, views, R.id.widget_fun, 3, "?c=fun");
        bind(context, views, R.id.widget_add, 4, "");
        manager.updateAppWidget(ids, views);
    }

    private static void bind(Context context, RemoteViews views, int button, int code, String query) {
        Uri url = Uri.parse("https://" + "fynlo-kappa.vercel.app" + "/quick" + query);
        Intent intent = new Intent(Intent.ACTION_VIEW, url, context, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        views.setOnClickPendingIntent(button, PendingIntent.getActivity(
                context, code, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    }
}
