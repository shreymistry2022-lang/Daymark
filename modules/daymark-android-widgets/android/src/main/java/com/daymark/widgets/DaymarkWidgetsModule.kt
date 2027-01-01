package com.daymark.widgets

import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

class DaymarkWidgetsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("React context not available")

  init {
    activeModule = this
  }

  override fun definition() = ModuleDefinition {
    Name("DaymarkAndroidWidgets")

    Events("onWidgetHabitToggled")

    Function("syncSnapshot") { snapshotJson: String ->
      DaymarkWidgetStore.saveSnapshotFromApp(context, snapshotJson)
      DaymarkWidgetUpdater.updateAllWidgets(context)
    }

    Function("consumePendingToggles") {
      DaymarkWidgetStore.consumePendingToggles(context)
    }

    OnDestroy {
      if (activeModule === this@DaymarkWidgetsModule) {
        activeModule = null
      }
    }
  }

  fun emitHabitToggled(event: JSONObject) {
    runCatching {
      sendEvent(
        "onWidgetHabitToggled",
        mapOf(
          "habitId" to event.optString("habitId"),
          "dateStr" to event.optString("dateStr"),
          "completed" to event.optBoolean("completed"),
          "timestamp" to event.optLong("timestamp")
        )
      )
    }
  }

  companion object {
    @Volatile
    var activeModule: DaymarkWidgetsModule? = null
  }
}
