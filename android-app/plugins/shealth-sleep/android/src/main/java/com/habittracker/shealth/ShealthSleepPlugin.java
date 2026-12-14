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

    // Built when first needed (inside try blocks), so a Samsung Health that refuses a data type can't crash the app on load.
    private static Permission pSleep() { return Permission.of(DataTypes.SLEEP, AccessType.READ); }
    private static Permission pSteps() { return Permission.of(DataTypes.STEPS, AccessType.READ); }
    private static Permission pWeight() { return Permission.of(DataTypes.BODY_COMPOSITION, AccessType.READ); }

    // If the app ever crashes, keep a short note of why, so the web app can show it next time (no log access needed).
    @Override
    public void load() {
        super.load();
        final android.content.SharedPreferences prefs = getContext().getSharedPreferences("shealth", android.content.Context.MODE_PRIVATE);
        final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
        if (prev instanceof CrashNote) return;
        Thread.setDefaultUncaughtExceptionHandler(new CrashNote(prefs, prev));
    }

    private static final class CrashNote implements Thread.UncaughtExceptionHandler {
        private final android.content.SharedPreferences prefs;
        private final Thread.UncaughtExceptionHandler prev;
        CrashNote(android.content.SharedPreferences prefs, Thread.UncaughtExceptionHandler prev) { this.prefs = prefs; this.prev = prev; }
        @Override public void uncaughtException(Thread th, Throwable e) {
            try {
                StringBuilder sb = new StringBuilder();
                Throwable c = e;
                for (int depth = 0; c != null && depth < 4; depth++, c = c.getCause()) {
                    if (depth > 0) sb.append(" | caused by ");
                    sb.append(c.getClass().getName()).append(": ").append(String.valueOf(c.getMessage()));
                    StackTraceElement[] st = c.getStackTrace();
                    for (int i = 0; i < Math.min(4, st.length); i++) sb.append(" @ ").append(st[i].toString());
                }
                String s = sb.length() > 1500 ? sb.substring(0, 1500) : sb.toString();
                prefs.edit().putString("crash", s).putLong("crashAt", System.currentTimeMillis()).commit();
            } catch (Throwable ignored) { }
            if (prev != null) prev.uncaughtException(th, e);
        }
    }

    @PluginMethod
    public void lastCrash(final PluginCall call) {
        android.content.SharedPreferences p = getContext().getSharedPreferences("shealth", android.content.Context.MODE_PRIVATE);
        JSObject r = new JSObject();
        String s = p.getString("crash", null);
        r.put("crash", s != null ? s : JSObject.NULL);
        r.put("at", p.getLong("crashAt", 0));
        if (Boolean.TRUE.equals(call.getBoolean("clear", false))) p.edit().remove("crash").remove("crashAt").apply();
        call.resolve(r);
    }

    private synchronized HealthDataStore store() {
        if (store == null) store = HealthDataService.getStore(getContext());
        return store;
    }

    private Set<Permission> perms() {
        Set<Permission> s = new HashSet<>();
        s.add(pSleep());
        return s;
    }

    private Set<Permission> permsAll() {
        Set<Permission> s = new HashSet<>();
        s.add(pSleep());
        s.add(pSteps());
        s.add(pWeight());
        return s;
    }

    private static JSObject kinds(Set<Permission> granted) {
        JSObject r = new JSObject();
        r.put("sleep", granted != null && granted.contains(pSleep()));
        r.put("steps", granted != null && granted.contains(pSteps()));
        r.put("weight", granted != null && granted.contains(pWeight()));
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
                    try {
                        JSObject r = new JSObject();
                        r.put("granted", granted != null && granted.containsAll(perms()));
                        call.resolve(r);
                    } catch (Throwable t) {
                        call.reject(describe(t));
                    }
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
                granted -> { try { call.resolve(kinds(granted)); } catch (Throwable t) { call.reject(describe(t)); } },
                t -> call.reject(describe(t)));
        } catch (Throwable t) {
            call.reject(describe(t));
        }
    }

    @PluginMethod
    public void requestAccess(final PluginCall call) {
        try { ask(call, perms(), false); } catch (Throwable t) { call.reject(describe(t)); }
    }

    @PluginMethod
    public void requestAll(final PluginCall call) {
        try { ask(call, permsAll(), true); } catch (Throwable t) { call.reject(describe(t)); }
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
                        try {
                            if (perKind) {
                                call.resolve(kinds(granted));
                            } else {
                                JSObject r = new JSObject();
                                r.put("granted", granted != null && granted.containsAll(want));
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
