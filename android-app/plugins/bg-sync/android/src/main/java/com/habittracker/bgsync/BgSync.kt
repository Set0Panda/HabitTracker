package com.habittracker.bgsync

import android.content.Context
import android.content.SharedPreferences
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.math.BigDecimal
import java.math.RoundingMode
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant
import java.time.LocalDate
import java.time.Period
import java.time.ZoneId
import java.util.Locale
import java.util.concurrent.TimeUnit

/**
 * Background watch sync. Once an hour (when Android lets it, with a network), read the last three days of steps, sleep
 * and weight from Health Connect and send them to the journal's bg_sync database function, using a device key the app
 * created. The server applies the same rules as the app: it only fills empty boxes (or ones the watch filled before)
 * and ticks steps habits whose goal was reached. Nothing here touches the app's own sign-in.
 */
object BgSync {
    const val PREFS = "bgsync"
    private const val WORK = "bgsync-hourly"
    private const val NOW = "bgsync-now"
    const val BG = "android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND"
    val READ_STEPS = HealthPermission.getReadPermission(StepsRecord::class)
    val READ_SLEEP = HealthPermission.getReadPermission(SleepSessionRecord::class)
    val READ_WEIGHT = HealthPermission.getReadPermission(WeightRecord::class)
    val READ = setOf(READ_STEPS, READ_SLEEP, READ_WEIGHT)

    fun prefs(c: Context): SharedPreferences = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private fun net() = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

    fun schedule(c: Context) {
        val req = PeriodicWorkRequestBuilder<BgSyncWorker>(1, TimeUnit.HOURS)
            .setConstraints(net())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 10, TimeUnit.MINUTES)
            .build()
        WorkManager.getInstance(c).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.UPDATE, req)
    }

    fun runNow(c: Context) {
        val req = OneTimeWorkRequestBuilder<BgSyncWorker>().setConstraints(net()).build()
        WorkManager.getInstance(c).enqueueUniqueWork(NOW, ExistingWorkPolicy.REPLACE, req)
    }

    fun cancel(c: Context) {
        val wm = WorkManager.getInstance(c)
        wm.cancelUniqueWork(WORK)
        wm.cancelUniqueWork(NOW)
    }

    // ---- reading Health Connect ----

    private class Seg(val start: Long, val end: Long, val stage: String)
    private class Night(var start: Long, var end: Long, var ms: Long) {
        var deep = 0L; var rem = 0L; var light = 0L; var awake = 0L
    }

    private fun stageName(t: Int): String? = when (t) {
        SleepSessionRecord.STAGE_TYPE_AWAKE, SleepSessionRecord.STAGE_TYPE_AWAKE_IN_BED -> "awake"
        SleepSessionRecord.STAGE_TYPE_SLEEPING -> "asleep"
        SleepSessionRecord.STAGE_TYPE_LIGHT -> "light"
        SleepSessionRecord.STAGE_TYPE_DEEP -> "deep"
        SleepSessionRecord.STAGE_TYPE_REM -> "rem"
        else -> null
    }

    /** The same night rules as the app (app.js sleepNights): overlaps merged, wake-ups under 90 min kept in the night,
     *  naps under 30 min ignored, one main sleep per morning. */
    private fun nights(segs: List<Seg>, zone: ZoneId): Map<LocalDate, Night> {
        val iv = segs.filter { it.stage != "awake" && it.end > it.start }.sortedBy { it.start }
        val union = ArrayList<LongArray>()
        for (s in iv) {
            val l = union.lastOrNull()
            if (l != null && s.start <= l[1]) l[1] = maxOf(l[1], s.end) else union.add(longArrayOf(s.start, s.end))
        }
        val blocks = ArrayList<Night>()
        for (u in union) {
            val l = blocks.lastOrNull(); val len = u[1] - u[0]
            if (l != null && u[0] - l.end < 90 * 60000L) { l.end = u[1]; l.ms += len } else blocks.add(Night(u[0], u[1], len))
        }
        val best = HashMap<LocalDate, Night>()
        for (b in blocks) {
            if (b.ms < 30 * 60000L) continue
            val k = Instant.ofEpochMilli(b.end).atZone(zone).toLocalDate()
            val cur = best[k]
            if (cur == null || b.ms > cur.ms) best[k] = b
        }
        for (b in best.values) for (s in segs) {
            val len = minOf(s.end, b.end) - maxOf(s.start, b.start)
            if (len <= 0) continue
            when (s.stage) { "deep" -> b.deep += len; "rem" -> b.rem += len; "awake" -> b.awake += len; else -> b.light += len }
        }
        return best
    }

    private fun hours(ms: Long): String =
        BigDecimal(Math.round(ms / 36e3) / 100.0).setScale(2, RoundingMode.HALF_UP).stripTrailingZeros().toPlainString()

    /** Estimated score, as in app.js sleepScoresByDay. Null without deep/REM stage data. */
    private fun score(n: Night, goal: Double): String? {
        val asleep = n.deep + n.rem + n.light
        if (n.deep + n.rem <= 0 || asleep <= 0) return null
        val dur = 50 * minOf(1.0, (n.ms / 36e5) / (if (goal > 0) goal else 7.0))
        val rest = 30 * minOf(1.0, ((n.deep + n.rem).toDouble() / asleep) / .4)
        val cont = 20 * minOf(1.0, (asleep.toDouble() / (asleep + n.awake)) / .95)
        return Math.max(1L, Math.min(100L, Math.round(dur + rest + cont))).toString()
    }

    suspend fun collect(c: Context, client: HealthConnectClient, granted: Set<String>): JSONObject {
        val p = prefs(c)
        val zone = ZoneId.systemDefault()
        val today = LocalDate.now(zone)
        val from = today.minusDays(2)
        val out = JSONObject()
        fun dayObj(d: LocalDate): JSONObject {
            val k = d.toString()
            if (!out.has(k)) out.put(k, JSONObject())
            return out.getJSONObject(k)
        }
        if (granted.contains(READ_STEPS)) {
            val ticks = try { JSONArray(p.getString("ticks", "[]")) } catch (e: Exception) { JSONArray() }
            val res = client.aggregateGroupByPeriod(
                AggregateGroupByPeriodRequest(
                    metrics = setOf(StepsRecord.COUNT_TOTAL),
                    timeRangeFilter = TimeRangeFilter.between(from.atStartOfDay(), today.plusDays(1).atStartOfDay()),
                    timeRangeSlicer = Period.ofDays(1)
                )
            )
            for (r in res) {
                val n = r.result[StepsRecord.COUNT_TOTAL] ?: continue
                if (n <= 0) continue
                val d = r.startTime.toLocalDate()
                val o = dayObj(d)
                o.put("st", n)
                for (i in 0 until ticks.length()) {
                    val t = ticks.optJSONObject(i) ?: continue
                    val id = t.optString("id"); val target = t.optLong("target"); val v = t.optInt("val", 1)
                    if (id.isEmpty() || target <= 0 || n < target) continue
                    val h = o.optJSONObject("h") ?: JSONObject().also { o.put("h", it) }
                    h.put(id, v)
                }
            }
        }
        if (granted.contains(READ_SLEEP)) {
            val res = client.readRecords(
                ReadRecordsRequest(
                    SleepSessionRecord::class,
                    timeRangeFilter = TimeRangeFilter.between(from.minusDays(1).atStartOfDay(zone).toInstant(), Instant.now())
                )
            )
            val segs = ArrayList<Seg>()
            for (s in res.records) {
                if (s.stages.isNotEmpty()) {
                    for (g in s.stages) { val n = stageName(g.stage) ?: continue; segs.add(Seg(g.startTime.toEpochMilli(), g.endTime.toEpochMilli(), n)) }
                } else segs.add(Seg(s.startTime.toEpochMilli(), s.endTime.toEpochMilli(), "asleep"))
            }
            val goal = p.getFloat("goal", 7f).toDouble()
            for ((d, n) in nights(segs, zone)) {
                if (d.isBefore(from) || d.isAfter(today)) continue
                val o = dayObj(d)
                o.put("s", hours(n.ms))
                score(n, goal)?.let { o.put("sc", it) }
            }
        }
        if (granted.contains(READ_WEIGHT)) {
            val res = client.readRecords(
                ReadRecordsRequest(
                    WeightRecord::class,
                    timeRangeFilter = TimeRangeFilter.between(from.atStartOfDay(zone).toInstant(), Instant.now())
                )
            )
            val lb = p.getString("unit", "kg") == "lb"
            for (w in res.records.sortedBy { it.time }) {           // the last weigh-in of a day wins, as in the app
                val d = w.time.atZone(zone).toLocalDate()
                val v = w.weight.inKilograms * (if (lb) 2.20462 else 1.0)
                if (v > 0 && v < 1000) dayObj(d).put("w", String.format(Locale.US, "%.1f", v))
            }
        }
        return out
    }

    /**
     * Seals text for the journal's public key (P-256, SPKI, base64): a fresh key pair for each box, ECDH, HKDF-SHA256
     * (empty salt, info "habit-tracker-inbox-v1") and AES-256-GCM. Box = [2-byte length][our public key][12-byte IV][ciphertext],
     * base64. The app opens it in openBox (app.js).
     */
    fun sealBox(pubB64: String, text: String): String {
        val kf = java.security.KeyFactory.getInstance("EC")
        val their = kf.generatePublic(java.security.spec.X509EncodedKeySpec(java.util.Base64.getDecoder().decode(pubB64)))
        val gen = java.security.KeyPairGenerator.getInstance("EC")
        gen.initialize(java.security.spec.ECGenParameterSpec("secp256r1"))
        val mine = gen.generateKeyPair()
        val ka = javax.crypto.KeyAgreement.getInstance("ECDH")
        ka.init(mine.private); ka.doPhase(their, true)
        val secret = ka.generateSecret()
        // HKDF-SHA256 with an empty salt (= 32 zero bytes), one 32-byte block
        val mac = javax.crypto.Mac.getInstance("HmacSHA256")
        mac.init(javax.crypto.spec.SecretKeySpec(ByteArray(32), "HmacSHA256"))
        val prk = mac.doFinal(secret)
        mac.init(javax.crypto.spec.SecretKeySpec(prk, "HmacSHA256"))
        val okm = mac.doFinal("habit-tracker-inbox-v1".toByteArray(Charsets.UTF_8) + byteArrayOf(1))
        val iv = ByteArray(12).also { java.security.SecureRandom().nextBytes(it) }
        val c = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding")
        c.init(javax.crypto.Cipher.ENCRYPT_MODE, javax.crypto.spec.SecretKeySpec(okm, "AES"), javax.crypto.spec.GCMParameterSpec(128, iv))
        val ct = c.doFinal(text.toByteArray(Charsets.UTF_8))
        val epk = mine.public.encoded
        val out = java.io.ByteArrayOutputStream()
        out.write(epk.size shr 8); out.write(epk.size and 0xff); out.write(epk); out.write(iv); out.write(ct)
        return java.util.Base64.getEncoder().encodeToString(out.toByteArray())
    }

    /** Sends the days to the journal. Returns how many days changed. */
    fun post(c: Context, days: JSONObject): Int {
        val p = prefs(c)
        val key = p.getString("key", null) ?: throw IllegalStateException("Background sync is off")
        val base = (p.getString("url", "") ?: "").trimEnd('/')
        val anon = p.getString("anon", "") ?: ""
        // An encrypted journal: seal the days with its public key, so only the person's own devices can read them.
        val pub = p.getString("pub", "") ?: ""
        val fn = if (pub.isNotEmpty()) "bg_sync_box" else "bg_sync"
        val payload = if (pub.isNotEmpty()) JSONObject().put("p_key", key).put("p_box", sealBox(pub, JSONObject().put("days", days).toString()))
                      else JSONObject().put("p_key", key).put("p_days", days)
        val conn = URL("$base/rest/v1/rpc/$fn").openConnection() as HttpURLConnection
        try {
            conn.requestMethod = "POST"
            conn.connectTimeout = 20000
            conn.readTimeout = 30000
            conn.doOutput = true
            conn.setRequestProperty("apikey", anon)
            conn.setRequestProperty("Authorization", "Bearer $anon")
            conn.setRequestProperty("Content-Type", "application/json")
            conn.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
            val code = conn.responseCode
            val body = (if (code < 400) conn.inputStream else conn.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            if (code >= 500) throw IOException("server error $code")
            if (code >= 400) {
                if (body.contains("encrypted journal")) throw IllegalStateException("Your journal is encrypted. Open the app once so background sync can pick up its key.")
                if (body.contains("unknown key")) throw IllegalStateException("This phone's background sync key was removed. Switch background sync off and on again in the app.")
                if (body.contains("bg_sync") && (code == 404 || body.contains("Could not find"))) throw IllegalStateException("The database isn't set up for background sync yet (run supabase/schema.sql).")
                throw IllegalStateException("Server answered $code: ${body.take(160)}")
            }
            return body.trim().toIntOrNull() ?: 0
        } finally {
            conn.disconnect()
        }
    }
}

class BgSyncWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val c = applicationContext
        val p = BgSync.prefs(c)
        if (p.getString("key", null) == null) return Result.success()
        fun done(ok: Boolean, msg: String) {
            p.edit().putLong("lastRun", System.currentTimeMillis()).putBoolean("lastOk", ok).putString("lastResult", msg).apply()
        }
        return try {
            if (HealthConnectClient.getSdkStatus(c) != HealthConnectClient.SDK_AVAILABLE) {
                done(false, "Health Connect isn't available on this phone"); return Result.success()
            }
            val client = HealthConnectClient.getOrCreate(c)
            val granted = client.permissionController.getGrantedPermissions()
            if (!granted.contains(BgSync.BG)) {
                done(false, "Health Connect isn't allowing background access"); return Result.success()
            }
            val days = BgSync.collect(c, client, granted)
            if (days.length() == 0) { done(true, "No new watch data"); return Result.success() }
            val n = BgSync.post(c, days)
            done(true, if (n > 0) "Updated $n day${if (n == 1) "" else "s"}" else "Up to date")
            Result.success()
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e                                            // Android stopped the job; it runs again later
        } catch (e: IOException) {
            done(false, "No connection (${e.message ?: "network"}); will retry")
            Result.retry()
        } catch (e: Exception) {
            done(false, e.message ?: e.toString())
            Result.success()
        }
    }
}
