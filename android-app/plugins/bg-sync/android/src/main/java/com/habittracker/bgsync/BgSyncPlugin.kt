package com.habittracker.bgsync

import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.PermissionController
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * JavaScript side:
 *   configure({enabled, key?, url, anonKey, unit, goal, ticks:[{id,val,target}]}) -> status
 *       key is only needed the first time (or when replacing it); later calls update the settings and keep the key.
 *   status() -> {enabled, lastRun, lastOk, lastResult, bgAvailable, bgGranted, readGranted}
 *   requestAccess() -> status, after asking Health Connect for steps, sleep, weight and background access
 *   runNow() -> runs the background job once, soon (watch status() for the result)
 *   widgetSet({data, synced}) / widgetTake() -> {days}: the home-screen widget (see HabitWidget.kt)
 */
@CapacitorPlugin(name = "BgSync")
class BgSyncPlugin : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val contract = PermissionController.createRequestPermissionResultContract()

    private fun base(): JSObject {
        val p = BgSync.prefs(context)
        val o = JSObject()
        o.put("enabled", p.getString("key", null) != null)
        o.put("lastRun", p.getLong("lastRun", 0L))
        o.put("lastOk", p.getBoolean("lastOk", false))
        o.put("lastResult", p.getString("lastResult", "") ?: "")
        o.put("e2e", true)   // this build can seal uploads for an encrypted journal (bg_sync_box)
        return o
    }

    private suspend fun full(): JSObject {
        val o = base()
        if (HealthConnectClient.getSdkStatus(context) != HealthConnectClient.SDK_AVAILABLE) {
            o.put("bgAvailable", false); o.put("bgGranted", false); o.put("readGranted", false); return o
        }
        val client = HealthConnectClient.getOrCreate(context)
        val avail = client.features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND) ==
            HealthConnectFeatures.FEATURE_STATUS_AVAILABLE
        val g = client.permissionController.getGrantedPermissions()
        o.put("bgAvailable", avail)
        o.put("bgGranted", avail && g.contains(BgSync.BG))
        o.put("readGranted", g.containsAll(BgSync.READ))
        return o
    }

    private fun PluginCall.later(block: suspend PluginCall.() -> Unit) {
        scope.launch {
            try { block() } catch (e: Exception) { reject(e.message ?: e.toString()) }
        }
    }

    @PluginMethod
    fun configure(call: PluginCall) {
        val p = BgSync.prefs(context)
        if (call.getBoolean("enabled") != true) {
            p.edit().remove("key").remove("pub").putString("lastResult", "").putLong("lastRun", 0L).apply()
            BgSync.cancel(context)
            call.resolve(base()); return
        }
        val key = call.getString("key") ?: p.getString("key", null)
        val url = call.getString("url")
        val anon = call.getString("anonKey")
        if (key == null || !Regex("^[0-9a-f]{64}$").matches(key) || url == null || anon == null) {
            call.reject("Background sync needs a device key, so switch it on again"); return
        }
        p.edit()
            .putString("key", key).putString("url", url).putString("anon", anon)
            .putString("unit", call.getString("unit") ?: "kg")
            .putFloat("goal", (call.getDouble("goal") ?: 7.0).toFloat())
            .putString("ticks", (call.getArray("ticks") ?: com.getcapacitor.JSArray()).toString())
            .putString("pub", call.getString("pub") ?: "")
            .apply()
        BgSync.schedule(context)
        call.resolve(base())
    }

    @PluginMethod
    fun status(call: PluginCall) = call.later { resolve(full()) }

    @PluginMethod
    fun requestAccess(call: PluginCall) = call.later {
        if (HealthConnectClient.getSdkStatus(context) != HealthConnectClient.SDK_AVAILABLE) { resolve(full()); return@later }
        val client = HealthConnectClient.getOrCreate(context)
        val avail = client.features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND) ==
            HealthConnectFeatures.FEATURE_STATUS_AVAILABLE
        val want = if (avail) BgSync.READ + BgSync.BG else BgSync.READ
        if (client.permissionController.getGrantedPermissions().containsAll(want)) { resolve(full()); return@later }
        startActivityForResult(this, contract.createIntent(context, want), "permResult")
    }

    @ActivityCallback
    fun permResult(call: PluginCall?, result: ActivityResult) {
        call ?: return
        call.later { resolve(full()) }
    }

    @PluginMethod
    fun runNow(call: PluginCall) {
        if (BgSync.prefs(context).getString("key", null) == null) { call.reject("Background sync is off"); return }
        BgSync.runNow(context)
        call.resolve(base())
    }

    // ---- home-screen widget ----

    /** Save what the widget shows: {title, open, none, allDone, more, days:{date:{list:[{id,t,num,done,v}]}}}.
     *  synced: the app has caught up with everything (taken the queue, pulled from the server), so ticks the widget kept
     *  showing on its own can go: the snapshot has them now, or they were unticked in the app on purpose. */
    @PluginMethod
    fun widgetSet(call: PluginCall) {
        val data = call.getObject("data") ?: run { call.reject("no data"); return }
        val e = BgSync.prefs(context).edit().putString("widget", data.toString())
        if (call.getBoolean("synced") == true && Widget.queue(context).length() == 0) { e.remove("wdone"); e.remove("wundo") }
        e.apply()
        Widget.refresh(context)
        call.resolve()
    }

    /** Hand over ticks made on the widget that haven't reached the server yet: {days:{date:{h:{id:1}, u:{id:1}}}} (h ticks, u unticks), and forget them. */
    @PluginMethod
    fun widgetTake(call: PluginCall) {
        val q = Widget.prune(Widget.queue(context))
        val days = JSObject()
        val it = q.keys()
        while (it.hasNext()) {
            val d = it.next(); val o = q.optJSONObject(d) ?: continue
            val h = JSObject(); val u = JSObject(); val k = o.keys()
            while (k.hasNext()) { val id = k.next(); if (o.optInt(id) == 1) h.put(id, 1) else u.put(id, 1) }
            if (h.length() + u.length() > 0) { val x = JSObject(); if (h.length() > 0) x.put("h", h); if (u.length() > 0) x.put("u", u); days.put(d, x) }
        }
        val p = BgSync.prefs(context); val open = p.getBoolean("wopen", false)
        p.edit().remove("wq").remove("wopen").apply()
        val r = JSObject(); r.put("days", days); r.put("open", open)
        call.resolve(r)
    }

    // The widget opens the app with ht_open=today. Remember it (widgetTake hands it over) and tell a running page right away.
    private fun checkOpen(i: android.content.Intent?) {
        if (i?.getStringExtra("ht_open") != "today") return
        i.removeExtra("ht_open")
        BgSync.prefs(context).edit().putBoolean("wopen", true).apply()
        notifyListeners("widgetOpen", JSObject())
    }

    override fun load() {
        super.load()
        checkOpen(activity?.intent)
    }

    override fun handleOnNewIntent(intent: android.content.Intent?) {
        super.handleOnNewIntent(intent)
        checkOpen(intent)
    }

    override fun handleOnDestroy() {
        super.handleOnDestroy()
    }
}
