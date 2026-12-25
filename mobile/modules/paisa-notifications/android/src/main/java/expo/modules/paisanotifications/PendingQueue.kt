package expo.modules.paisanotifications

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

object PendingQueue {
  private const val PREF = "paisa_pending_tx"
  private const val KEY = "queue"

  var onAdded: (() -> Unit)? = null

  @Synchronized fun add(ctx: Context, item: JSONObject) {
    val prefs = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE)
    val arr = JSONArray(prefs.getString(KEY, "[]"))
    if ((0 until arr.length()).any { arr.getJSONObject(it).optString("id") == item.getString("id") }) return
    arr.put(item)
    prefs.edit().putString(KEY, arr.toString()).commit()
    onAdded?.invoke()
  }

  @Synchronized fun readAll(ctx: Context): String {
    val prefs = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE)
    return prefs.getString(KEY, "[]") ?: "[]"
  }

  @Synchronized fun acknowledge(ctx: Context, ids: List<String>) {
    val arr = JSONArray(readAll(ctx))
    val keep = JSONArray()
    for (i in 0 until arr.length()) {
      val item = arr.getJSONObject(i)
      val id = item.optString("id", item.optString("sourcePackage") + ":" + item.optLong("detectedAt"))
      if (id !in ids) keep.put(item)
    }
    ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString(KEY,keep.toString()).commit()
  }
}
