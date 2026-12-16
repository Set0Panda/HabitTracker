package com.habittracker.bgsync

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.view.View
import android.widget.RemoteViews
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.time.LocalDate

/**
 * Home-screen widget: today's habits, tap one to tick it without opening the app.
 *
 * The app writes a snapshot (prefs "widget"): labels in the person's language and, for the next few days, the habits due
 * with whether each is done. A tap marks the habit done here at once and adds it to a queue (prefs "wq": {date:{id:1}}).
 * The queue reaches the journal two ways, whichever comes first:
 *  - with background sync on, a one-off job sends it through the same bg_sync route the watch data uses (sealed for an
 *    encrypted journal), so the computer sees it without the phone app being opened;
 *  - the app takes whatever is left in the queue the next time it opens (widgetTake).
 * The widget only ticks: unticking, and number habits, open the app.
 */
object Widget {
    const val TICK = "com.habittracker.bgsync.WIDGET_TICK"
    private const val POST = "widget-post"
    private val ROWS = intArrayOf(R.id.ht_r0, R.id.ht_r1, R.id.ht_r2, R.id.ht_r3, R.id.ht_r4, R.id.ht_r5)

    private fun obj(s: String?): JSONObject = try { JSONObject(s ?: "{}") } catch (e: Exception) { JSONObject() }
    fun snapshot(c: Context) = obj(BgSync.prefs(c).getString("widget", null))
    fun queue(c: Context) = obj(BgSync.prefs(c).getString("wq", null))
    /** Ticks and unticks made on the widget, kept so it keeps showing them until the app has caught up: {date:[ids]} */
    fun ticked(c: Context) = obj(BgSync.prefs(c).getString("wdone", null))
    fun unticked(c: Context) = obj(BgSync.prefs(c).getString("wundo", null))
    private fun setIn(o: JSONObject, date: String, id: String, on: Boolean) {
        val a = o.optJSONArray(date) ?: JSONArray(); val b = JSONArray()
        for (i in 0 until a.length()) if (a.optString(i) != id) b.put(a.optString(i))
        if (on) b.put(id)
        if (b.length() > 0) o.put(date, b) else o.remove(date)
    }

    private fun has(o: JSONObject, date: String, id: String): Boolean {
        val a = o.optJSONArray(date) ?: return false
        for (i in 0 until a.length()) if (a.optString(i) == id) return true
        return false
    }

    /** Drop dates more than a week old, so nothing grows for ever. */
    fun prune(o: JSONObject): JSONObject {
        val min = LocalDate.now().minusDays(7).toString()
        val it = o.keys(); val old = mutableListOf<String>()
        while (it.hasNext()) { val k = it.next(); if (k < min) old.add(k) }
        old.forEach { o.remove(it) }
        return o
    }

    fun refresh(c: Context) {
        val mgr = AppWidgetManager.getInstance(c)
        val ids = mgr.getAppWidgetIds(ComponentName(c, HabitWidget::class.java))
        if (ids.isEmpty()) return
        val v = views(c)
        for (id in ids) mgr.updateAppWidget(id, v)
    }

    private fun openApp(c: Context, req: Int): PendingIntent? {
        val i = c.packageManager.getLaunchIntentForPackage(c.packageName) ?: return null
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
        i.putExtra("ht_open", "today")   // the app jumps to Today, whatever page it was left on
        i.action = "com.habittracker.OPEN_TODAY"   // differs from the launcher's intent, so an app that is already running gets it (onNewIntent) instead of just coming forward
        return PendingIntent.getActivity(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun views(c: Context): RemoteViews {
        val rv = RemoteViews(c.packageName, R.layout.ht_widget)
        val snap = snapshot(c)
        val today = LocalDate.now().toString()
        val wd = ticked(c); val wu = unticked(c)
        val day =snap.optJSONObject("days")?.optJSONObject(today)
        val list = day?.optJSONArray("list") ?: JSONArray()
        openApp(c, 0)?.let { rv.setOnClickPendingIntent(R.id.ht_head, it); rv.setOnClickPendingIntent(R.id.ht_note, it) }
        rv.setTextViewText(R.id.ht_title, snap.optString("title", "Today"))
        if (day == null || list.length() == 0) {
            ROWS.forEach { rv.setViewVisibility(it, View.GONE) }
            rv.setViewVisibility(R.id.ht_list, View.GONE)
            rv.setTextViewText(R.id.ht_count, "")
            rv.setViewVisibility(R.id.ht_note, View.VISIBLE)
            rv.setTextViewText(R.id.ht_note, if (day == null) snap.optString("open", "Open Habit Tracker to load today's habits")
                                             else snap.optString("none", "Nothing due today"))
            return rv
        }
        // undone first, so what's left is always visible
        class Item(val id: String, val text: String, val num: Boolean, val done: Boolean, val value: String)
        val items = (0 until list.length()).mapNotNull { i ->
            val o = list.optJSONObject(i) ?: return@mapNotNull null
            val id = o.optString("id")
            Item(id, o.optString("t"), o.optInt("num") == 1, (o.optInt("done") == 1 || has(wd, today, id)) && !has(wu, today, id), o.optString("v"))
        }
        val done = items.count { it.done }
        rv.setTextViewText(R.id.ht_count, "$done/${items.size}")
        val sorted = items.sortedBy { if (it.done) 1 else 0 }
        fun label(it: Item) = (if (it.done) "✓" else if (it.num) "◔" else "○") + "   ${it.text}" +
            if (it.num && it.value.isNotEmpty()) "  ·  ${it.value}" else ""
        if (Build.VERSION.SDK_INT >= 31) {
            // a scrolling list of every habit due today. Taps fill in the habit on one shared "tick" broadcast;
            // tapping ticks or unticks; number habits have nothing to fill in, so tapping them does nothing (the title opens the app)
            ROWS.forEach { rv.setViewVisibility(it, View.GONE) }
            rv.setViewVisibility(R.id.ht_list, View.VISIBLE)
            val b = RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(true).setViewTypeCount(1)
            for (it in sorted) {
                val row = RemoteViews(c.packageName, R.layout.ht_item)
                row.setTextViewText(R.id.ht_item, label(it))
                row.setInt(R.id.ht_item, "setBackgroundResource", if (it.done) R.drawable.ht_row_done else R.drawable.ht_row)
                row.setTextColor(R.id.ht_item, c.getColor(if (it.done) R.color.ht_muted else R.color.ht_ink))
                if (!it.num) row.setOnClickFillInIntent(R.id.ht_item, Intent().putExtra("id", it.id).putExtra("date", today).putExtra("on", !it.done))
                b.addItem(it.id.hashCode().toLong() * 31 + (if (it.done) 1 else 0), row)
            }
            rv.setRemoteAdapter(R.id.ht_list, b.build())
            val t = Intent(c, HabitWidget::class.java).setAction(TICK)
            rv.setPendingIntentTemplate(R.id.ht_list,
                PendingIntent.getBroadcast(c, 1, t, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE))
            if (done == items.size) {
                rv.setViewVisibility(R.id.ht_note, View.VISIBLE); rv.setTextViewText(R.id.ht_note, snap.optString("allDone", "All done today"))
            } else rv.setViewVisibility(R.id.ht_note, View.GONE)
            return rv
        }
        rv.setViewVisibility(R.id.ht_list, View.GONE)
        val shown = sorted.take(ROWS.size)
        ROWS.forEachIndexed { i, row ->
            val it = shown.getOrNull(i)
            if (it == null) { rv.setViewVisibility(row, View.GONE); return@forEachIndexed }
            rv.setViewVisibility(row, View.VISIBLE)
            rv.setTextViewText(row, label(it))
            rv.setInt(row, "setBackgroundResource", if (it.done) R.drawable.ht_row_done else R.drawable.ht_row)
            rv.setTextColor(row, c.getColor(if (it.done) R.color.ht_muted else R.color.ht_ink))
            val pi = if (it.num) openApp(c, 100 + i) else {
                val t = Intent(c, HabitWidget::class.java).setAction(TICK).putExtra("id", it.id).putExtra("date", today).putExtra("on", !it.done)
                PendingIntent.getBroadcast(c, 200 + i, t, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            }
            pi?.let { p -> rv.setOnClickPendingIntent(row, p) }
        }
        val more = items.size - shown.size
        if (done == items.size) {
            rv.setViewVisibility(R.id.ht_note, View.VISIBLE); rv.setTextViewText(R.id.ht_note, snap.optString("allDone", "All done today"))
        } else if (more > 0) {
            rv.setViewVisibility(R.id.ht_note, View.VISIBLE); rv.setTextViewText(R.id.ht_note, snap.optString("more", "+{0} more").replace("{0}", "$more"))
        } else rv.setViewVisibility(R.id.ht_note, View.GONE)
        return rv
    }

    /** on: tick (true) or untick (false). The queue holds the latest wish per habit: 1 tick, 0 untick. */
    fun tick(c: Context, id: String, date: String, on: Boolean) {
        if (!Regex("^[A-Za-z0-9_-]{1,40}$").matches(id) || !Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(date)) return
        val p = BgSync.prefs(c)
        val q = prune(queue(c)); val d = q.optJSONObject(date) ?: JSONObject(); d.put(id, if (on) 1 else 0); q.put(date, d)
        val wd = prune(ticked(c)); setIn(wd, date, id, on)
        val wu = prune(unticked(c)); setIn(wu, date, id, !on)
        p.edit().putString("wq", q.toString()).putString("wdone", wd.toString()).putString("wundo", wu.toString()).apply()
        refresh(c)
        if (p.getString("key", null) != null) {
            val req = OneTimeWorkRequestBuilder<WidgetPostWorker>()
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()
            WorkManager.getInstance(c).enqueueUniqueWork(POST, ExistingWorkPolicy.REPLACE, req)
        }
    }

    /** Remove from the queue what was sent, unless it was tapped again since (sent: {date:{id:1 or 0}}). */
    @Synchronized fun forget(c: Context, sent: JSONObject) {
        val q = queue(c)
        val it = sent.keys()
        while (it.hasNext()) {
            val date = it.next(); val ids = sent.optJSONObject(date) ?: continue
            val d = q.optJSONObject(date) ?: continue
            val k = ids.keys(); while (k.hasNext()) { val id = k.next(); if (d.optInt(id, -1) == ids.optInt(id)) d.remove(id) }
            if (d.length() == 0) q.remove(date)
        }
        BgSync.prefs(c).edit().putString("wq", q.toString()).apply()
    }
}

class HabitWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, mgr: AppWidgetManager, ids: IntArray) = Widget.refresh(c)

    override fun onReceive(c: Context, intent: Intent) {
        if (intent.action == Widget.TICK) {
            Widget.tick(c, intent.getStringExtra("id") ?: return, intent.getStringExtra("date") ?: return, intent.getBooleanExtra("on", true))
            return
        }
        super.onReceive(c, intent)
    }
}

class WidgetPostWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val c = applicationContext
        if (BgSync.prefs(c).getString("key", null) == null) return Result.success()   // the app picks the queue up instead
        val q = Widget.prune(Widget.queue(c))
        // An encrypted journal's upload is sealed and opened by the app, which understands unticks ("u"). The server's own
        // merge for an unencrypted journal only adds ticks, so there unticks wait in the queue for the app to take.
        val sealed = (BgSync.prefs(c).getString("pub", "") ?: "").isNotEmpty()
        val days = JSONObject(); val sent = JSONObject()
        val it = q.keys()
        while (it.hasNext()) {
            val date = it.next(); val d = q.optJSONObject(date) ?: continue
            val h = JSONObject(); val u = JSONObject(); val s = JSONObject()
            val k = d.keys()
            while (k.hasNext()) { val id = k.next(); val v = d.optInt(id)
                if (v == 1) { h.put(id, 1); s.put(id, 1) } else if (sealed) { u.put(id, 1); s.put(id, 0) } }
            if (s.length() == 0) continue
            val o = JSONObject(); if (h.length() > 0) o.put("h", h); if (u.length() > 0) o.put("u", u)
            days.put(date, o); sent.put(date, s)
        }
        if (days.length() == 0) return Result.success()
        return try {
            BgSync.post(c, days)
            Widget.forget(c, sent)
            Result.success()
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: IOException) {
            Result.retry()
        } catch (e: Exception) {
            Result.success()   // e.g. background sync switched off on the server: the app takes the queue on next open
        }
    }
}
