package expo.modules.paisanotifications

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.text.TextUtils

class PaisaNotificationsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PaisaNotifications")

    Function("isPermissionGranted") {
      val ctx = appContext.reactContext ?: return@Function false
      val pkg = ctx.packageName
      val flat = Settings.Secure.getString(ctx.contentResolver, "enabled_notification_listeners")
      return@Function flat != null && flat.split(":").any { android.content.ComponentName.unflattenFromString(it)?.className == PaisaNotificationListener::class.java.name && android.content.ComponentName.unflattenFromString(it)?.packageName == pkg }
    }

    Function("openNotificationSettings") {
      val ctx = appContext.reactContext ?: return@Function
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      ctx.startActivity(intent)
    }

    Function("getPendingTransactions") {
      val ctx = appContext.reactContext ?: return@Function "[]"
      return@Function PendingQueue.readAll(ctx)
    }

    Function("acknowledge") { ids: List<String> ->
      val ctx = appContext.reactContext ?: return@Function
      PendingQueue.acknowledge(ctx, ids)
    }

    Events("onTransactionDetected")
    OnStartObserving { PendingQueue.onAdded = { sendEvent("onTransactionDetected", emptyMap<String, Any>()) } }
    OnStopObserving { PendingQueue.onAdded = null }
  }
}
