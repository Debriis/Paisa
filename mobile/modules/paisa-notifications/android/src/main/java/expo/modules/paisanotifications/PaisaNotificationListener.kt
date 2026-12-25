package expo.modules.paisanotifications

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

import org.json.JSONObject
import java.util.regex.Pattern

class PaisaNotificationListener : NotificationListenerService() {

  private val amountRegex = Pattern.compile("(?:Rs\\.?|INR|₹)\\s*([0-9][0-9,]*\\.?[0-9]{0,2})", Pattern.CASE_INSENSITIVE)
  private val supportedPackages = setOf(
    "com.google.android.apps.nbu.paisa.user", // Google Pay
    "net.one97.paytm",
    "com.phonepe.app",
    "com.sbi.SBAnywhere",
    "com.csam.icici.bank.imobile",
    "com.axis.mobile"
  )

  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    if (sbn == null) return
    val pkg = sbn.packageName ?: return
    if (!supportedPackages.contains(pkg)) return

    val extras = sbn.notification?.extras ?: return
    val title = extras.getString("android.title") ?: ""
    val text = extras.getCharSequence("android.text")?.toString() ?: ""
    val bigText = extras.getCharSequence("android.bigText")?.toString() ?: ""
    val combined = "$title $text $bigText"

    val matcher = amountRegex.matcher(combined)
    if (!matcher.find()) return
    val amountStr = matcher.group(1)?.replace(",", "") ?: return
    val amount = amountStr.toDoubleOrNull() ?: return

    // direction heuristic
    val lower = combined.lowercase()
    val isCredit = lower.contains("received") || lower.contains("credited") || lower.contains("deposited")
    if (Regex("""\b(failed|pending|declined|request|offer|cashback offer)\b""").containsMatchIn(lower)) return
    if (!isCredit && !Regex("""\b(paid|sent|debited|spent|transferred)\b""").containsMatchIn(lower)) return
    val direction = if (isCredit) "income" else "expense"

    // merchant heuristic: try to extract after "to"/"at"/"from"
    var merchant = pkg
    val toRegex = Pattern.compile("(?:to|at|from)\\s+([A-Za-z0-9 &.'-]{3,40})", Pattern.CASE_INSENSITIVE)
    val m = toRegex.matcher(combined)
    if (m.find()) merchant = m.group(1)?.trim() ?: merchant

    val refRegex = Pattern.compile("(?:ref|utr|rrn)[:\\s]*([A-Za-z0-9]+)", Pattern.CASE_INSENSITIVE)
    val rm = refRegex.matcher(combined)
    val ref = if (rm.find()) rm.group(1) else null

    val item = JSONObject()
    item.put("id", sbn.key + ":" + sbn.postTime)
    item.put("amount", amountStr)
    item.put("direction", direction)
    item.put("merchant", merchant)
    item.put("reference", ref)
    item.put("sourcePackage", pkg)
    item.put("detectedAt", sbn.postTime)
    item.put("status", "DETECTED")

    PendingQueue.add(applicationContext, item)

  }
}
