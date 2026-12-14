package com.habittracker.shealth;

import android.app.Activity;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.samsung.android.sdk.health.data.HealthDataService;
import com.samsung.android.sdk.health.data.HealthDataStore;
import com.samsung.android.sdk.health.data.data.HealthDataPoint;
import com.samsung.android.sdk.health.data.permission.AccessType;
import com.samsung.android.sdk.health.data.permission.Permission;
import com.samsung.android.sdk.health.data.request.DataType;
import com.samsung.android.sdk.health.data.request.DataTypes;
import com.samsung.android.sdk.health.data.request.LocalTimeFilter;
import com.samsung.android.sdk.health.data.request.Ordering;
import com.samsung.android.sdk.health.data.request.ReadDataRequest;
import com.samsung.android.sdk.health.data.response.DataResponse;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

/**
 * Reads Samsung Health's own sleep score (and the sleep sessions it belongs to). Read-only.
 * Works for apps registered with Samsung, or on a phone with Samsung Health's "Developer mode for data read" switched on.
 *
 * Methods (all return promises to the web app):
 *   status()          -> { granted }
 *   requestAccess()   -> { granted }          (shows Samsung Health's permission screen)
 *   readSleep({days}) -> { sessions: [ { day, start, end, minutes, score|null } ] }   day = the morning you woke up
 */
@CapacitorPlugin(name = "ShealthSleep")
public class ShealthSleepPlugin extends Plugin {

    private HealthDataStore store;
    private final Executor exec = Executors.newSingleThreadExecutor();

    private synchronized HealthDataStore store() {
        if (store == null) store = HealthDataService.getStore(getContext());
        return store;
    }

    private Set<Permission> perms() {
        Set<Permission> s = new HashSet<>();
        s.add(Permission.of(DataTypes.SLEEP, AccessType.READ));
        return s;
    }

    private static String describe(Throwable t) {
        String m = t.getMessage();
        return t.getClass().getSimpleName() + (m != null && !m.isEmpty() ? ": " + m : "");
    }

    @PluginMethod
    public void status(final PluginCall call) {
        try {
            store().getGrantedPermissionsAsync(perms()).setCallback(exec,
                granted -> {
                    JSObject r = new JSObject();
                    r.put("granted", granted != null && granted.containsAll(perms()));
                    call.resolve(r);
                },
                t -> call.reject(describe(t)));
        } catch (Throwable t) {
            call.reject(describe(t));
        }
    }

    @PluginMethod
    public void requestAccess(final PluginCall call) {
        final Activity activity = getActivity();
        if (activity == null) {
            call.reject("No activity to show Samsung Health's permission screen");
            return;
        }
        // Samsung's permission screen is launched from the Activity, so start it from the UI thread.
        activity.runOnUiThread(() -> {
            try {
                store().requestPermissionsAsync(perms(), activity).setCallback(exec,
                    granted -> {
                        JSObject r = new JSObject();
                        r.put("granted", granted != null && granted.containsAll(perms()));
                        call.resolve(r);
                    },
                    t -> call.reject(describe(t)));
            } catch (Throwable t) {
                call.reject(describe(t));
            }
        });
    }

    @PluginMethod
    public void readSleep(final PluginCall call) {
        int days = 14;
        Integer d = call.getInt("days");
        if (d != null && d > 0) days = Math.min(d, 3650);   // full history import asks for years
        LocalDateTime from = LocalDate.now().minusDays(days).atStartOfDay();
        LocalDateTime to = LocalDateTime.now().plusDays(1);
        readPage(call, from, to, null, new JSArray(), 0);
    }

    private void readPage(final PluginCall call, final LocalDateTime from, final LocalDateTime to,
                          final String pageToken, final JSArray out, final int page) {
        try {
            ReadDataRequest.DualTimeBuilder<HealthDataPoint> b = DataTypes.SLEEP.getReadDataRequestBuilder()
                .setLocalTimeFilter(LocalTimeFilter.of(from, to))
                .setOrdering(Ordering.ASC);
            if (pageToken != null) b = b.setPageToken(pageToken);
            store().readDataAsync(b.build()).setCallback(exec,
                (DataResponse<HealthDataPoint> resp) -> {
                    try {
                        List<HealthDataPoint> list = resp.getDataList();
                        for (HealthDataPoint p : list) {
                            JSObject o = new JSObject();
                            LocalDateTime start = p.getStartLocalDateTime();
                            LocalDateTime end = p.getEndLocalDateTime();
                            Integer score = p.getValue(DataType.SleepType.SLEEP_SCORE);
                            Duration dur = p.getValue(DataType.SleepType.DURATION);
                            long minutes = dur != null ? dur.toMinutes() : Duration.between(start, end).toMinutes();
                            o.put("day", end.toLocalDate().toString());   // dated by the morning you woke up
                            o.put("start", start.toString());
                            o.put("end", end.toString());
                            o.put("minutes", minutes);
                            if (score != null) o.put("score", score.intValue()); else o.put("score", JSObject.NULL);
                            out.put(o);
                        }
                        String next = resp.getPageToken();
                        if (next != null && !next.isEmpty() && page < 60 && !list.isEmpty()) {
                            readPage(call, from, to, next, out, page + 1);
                        } else {
                            JSObject r = new JSObject();
                            r.put("sessions", out);
                            call.resolve(r);
                        }
                    } catch (Throwable t) {
                        call.reject(describe(t));
                    }
                },
                t -> call.reject(describe(t)));
        } catch (Throwable t) {
            call.reject(describe(t));
        }
    }
}
