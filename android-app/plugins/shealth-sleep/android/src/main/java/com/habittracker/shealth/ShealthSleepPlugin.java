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
import com.samsung.android.sdk.health.data.data.AggregatedData;
import com.samsung.android.sdk.health.data.data.HealthDataPoint;
import com.samsung.android.sdk.health.data.permission.AccessType;
import com.samsung.android.sdk.health.data.permission.Permission;
import com.samsung.android.sdk.health.data.request.AggregateRequest;
import com.samsung.android.sdk.health.data.request.DataType;
import com.samsung.android.sdk.health.data.request.DataTypes;
import com.samsung.android.sdk.health.data.request.LocalTimeFilter;
import com.samsung.android.sdk.health.data.request.LocalTimeGroup;
import com.samsung.android.sdk.health.data.request.LocalTimeGroupUnit;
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
 * Reads Samsung Health's own data (read-only): sleep sessions with Samsung's sleep score, daily step totals and weigh-ins.
 * Works for apps registered with Samsung, or on a phone with Samsung Health's "Developer mode for data read" switched on.
 * Samsung Health keeps your whole history, unlike Health Connect, which only has data from when it was connected.
 *
 * Methods (all return promises to the web app):
 *   status()                     -> { granted }                       sleep access (the sleep score switch)
 *   requestAccess()              -> { granted }                       asks for sleep only
 *   statusAll()                  -> { sleep, steps, weight }          which kinds are allowed
 *   requestAll()                 -> { sleep, steps, weight }          asks for sleep, steps and weight
 *   readSleep({days}|{from,to})  -> { sessions: [ { day, start, end, minutes, score|null } ] }   day = the morning you woke up
 *   readSteps({from,to})         -> { days: [ { day, steps } ] }
 *   readWeight({from,to})        -> { points: [ { day, time, kg } ] }
 * from / to are dates (YYYY-MM-DD), both included.
 */
@CapacitorPlugin(name = "ShealthSleep")
public class ShealthSleepPlugin extends Plugin {

    private HealthDataStore store;
    private final Executor exec = Executors.newSingleThreadExecutor();
    private static final Permission P_SLEEP = Permission.of(DataTypes.SLEEP, AccessType.READ);
    private static final Permission P_STEPS = Permission.of(DataTypes.STEPS, AccessType.READ);
    private static final Permission P_WEIGHT = Permission.of(DataTypes.BODY_COMPOSITION, AccessType.READ);

    private synchronized HealthDataStore store() {
        if (store == null) store = HealthDataService.getStore(getContext());
        return store;
    }

    private Set<Permission> perms() {
        Set<Permission> s = new HashSet<>();
        s.add(P_SLEEP);
        return s;
    }

    private Set<Permission> permsAll() {
        Set<Permission> s = new HashSet<>();
        s.add(P_SLEEP);
        s.add(P_STEPS);
        s.add(P_WEIGHT);
        return s;
    }

    private static JSObject kinds(Set<Permission> granted) {
        JSObject r = new JSObject();
        r.put("sleep", granted != null && granted.contains(P_SLEEP));
        r.put("steps", granted != null && granted.contains(P_STEPS));
        r.put("weight", granted != null && granted.contains(P_WEIGHT));
        return r;
    }

    private static String describe(Throwable t) {
        String m = t.getMessage();
        return t.getClass().getSimpleName() + (m != null && !m.isEmpty() ? ": " + m : "");
    }

    // ---- permissions ----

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
    public void statusAll(final PluginCall call) {
        try {
            store().getGrantedPermissionsAsync(permsAll()).setCallback(exec,
                granted -> call.resolve(kinds(granted)),
                t -> call.reject(describe(t)));
        } catch (Throwable t) {
            call.reject(describe(t));
        }
    }

    @PluginMethod
    public void requestAccess(final PluginCall call) {
        ask(call, perms(), false);
    }

    @PluginMethod
    public void requestAll(final PluginCall call) {
        ask(call, permsAll(), true);
    }

    private void ask(final PluginCall call, final Set<Permission> want, final boolean perKind) {
        final Activity activity = getActivity();
        if (activity == null) {
            call.reject("No activity to show Samsung Health's permission screen");
            return;
        }
        // Samsung's permission screen is launched from the Activity, so start it from the UI thread.
        activity.runOnUiThread(() -> {
            try {
                store().requestPermissionsAsync(want, activity).setCallback(exec,
                    granted -> {
                        if (perKind) {
                            call.resolve(kinds(granted));
                        } else {
                            JSObject r = new JSObject();
                            r.put("granted", granted != null && granted.containsAll(want));
                            call.resolve(r);
                        }
                    },
                    t -> call.reject(describe(t)));
            } catch (Throwable t) {
                call.reject(describe(t));
            }
        });
    }

    // ---- date range from the call: {from,to} dates, or {days} back from today ----

    private static LocalDateTime[] range(PluginCall call) {
        String f = call.getString("from"), t = call.getString("to");
        if (f != null && t != null) {
            LocalDate from = LocalDate.parse(f), to = LocalDate.parse(t);
            return new LocalDateTime[] { from.atStartOfDay(), to.plusDays(1).atStartOfDay() };
        }
        int days = 14;
        Integer d = call.getInt("days");
        if (d != null && d > 0) days = Math.min(d, 3650);   // full history import asks for years
        return new LocalDateTime[] { LocalDate.now().minusDays(days).atStartOfDay(), LocalDateTime.now().plusDays(1) };
    }

    // ---- sleep ----

    @PluginMethod
    public void readSleep(final PluginCall call) {
        try {
            LocalDateTime[] r = range(call);
            // a night that started the evening before the range still belongs to its first morning
            readSleepPage(call, r[0].minusHours(12), r[1], null, new JSArray(), 0);
        } catch (Throwable t) {
            call.reject(describe(t));
        }
    }

    private void readSleepPage(final PluginCall call, final LocalDateTime from, final LocalDateTime to,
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
                        if (next != null && !next.isEmpty() && page < 200 && !list.isEmpty()) {
                            readSleepPage(call, from, to, next, out, page + 1);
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

    // ---- steps: Samsung's own daily totals (phone + watch, de-duplicated the way the Samsung Health app shows them) ----

    @PluginMethod
    public void readSteps(final PluginCall call) {
        try {
            LocalDateTime[] r = range(call);
            readStepsPage(call, r[0], r[1], null, new JSArray(), 0);
        } catch (Throwable t) {
            call.reject(describe(t));
        }
    }

    private void readStepsPage(final PluginCall call, final LocalDateTime from, final LocalDateTime to,
                               final String pageToken, final JSArray out, final int page) {
        try {
            AggregateRequest.LocalTimeBuilder<Long> b = DataType.StepsType.TOTAL.getRequestBuilder()
                .setLocalTimeFilterWithGroup(LocalTimeFilter.of(from, to), LocalTimeGroup.of(LocalTimeGroupUnit.DAILY, 1))
                .setOrdering(Ordering.ASC);
            if (pageToken != null) b = b.setPageToken(pageToken);
            store().aggregateDataAsync(b.build()).setCallback(exec,
                (DataResponse<AggregatedData<Long>> resp) -> {
                    try {
                        List<AggregatedData<Long>> list = resp.getDataList();
                        for (AggregatedData<Long> a : list) {
                            Long v = a.getValue();
                            if (v == null || v <= 0) continue;
                            JSObject o = new JSObject();
                            o.put("day", a.getStartLocalDateTime().toLocalDate().toString());
                            o.put("steps", v.longValue());
                            out.put(o);
                        }
                        String next = resp.getPageToken();
                        if (next != null && !next.isEmpty() && page < 200 && !list.isEmpty()) {
                            readStepsPage(call, from, to, next, out, page + 1);
                        } else {
                            JSObject r = new JSObject();
                            r.put("days", out);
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

    // ---- weight (from Samsung Health's body composition records) ----

    @PluginMethod
    public void readWeight(final PluginCall call) {
        try {
            LocalDateTime[] r = range(call);
            readWeightPage(call, r[0], r[1], null, new JSArray(), 0);
        } catch (Throwable t) {
            call.reject(describe(t));
        }
    }

    private void readWeightPage(final PluginCall call, final LocalDateTime from, final LocalDateTime to,
                                final String pageToken, final JSArray out, final int page) {
        try {
            ReadDataRequest.DualTimeBuilder<HealthDataPoint> b = DataTypes.BODY_COMPOSITION.getReadDataRequestBuilder()
                .setLocalTimeFilter(LocalTimeFilter.of(from, to))
                .setOrdering(Ordering.ASC);
            if (pageToken != null) b = b.setPageToken(pageToken);
            store().readDataAsync(b.build()).setCallback(exec,
                (DataResponse<HealthDataPoint> resp) -> {
                    try {
                        List<HealthDataPoint> list = resp.getDataList();
                        for (HealthDataPoint p : list) {
                            Float kg = p.getValue(DataType.BodyCompositionType.WEIGHT);
                            if (kg == null || kg <= 0) continue;
                            LocalDateTime at = p.getStartLocalDateTime();
                            JSObject o = new JSObject();
                            o.put("day", at.toLocalDate().toString());
                            o.put("time", at.toString());
                            o.put("kg", kg.doubleValue());
                            out.put(o);
                        }
                        String next = resp.getPageToken();
                        if (next != null && !next.isEmpty() && page < 200 && !list.isEmpty()) {
                            readWeightPage(call, from, to, next, out, page + 1);
                        } else {
                            JSObject r = new JSObject();
                            r.put("points", out);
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
