package com.daymark.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent

abstract class BaseDaymarkWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetIds: IntArray
  ) {
    DaymarkWidgetUpdater.updateAllWidgets(context)
  }

  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      DaymarkWidgetUpdater.ACTION_TOGGLE_HABIT -> {
        val habitId = intent.getStringExtra(DaymarkWidgetUpdater.EXTRA_HABIT_ID)
        if (!habitId.isNullOrBlank()) {
          val event = DaymarkWidgetStore.toggleHabitFromWidget(context, habitId)
          DaymarkWidgetUpdater.updateAllWidgets(context)
          if (event != null) {
            DaymarkWidgetsModule.activeModule?.emitHabitToggled(event)
          }
        }
        return
      }
      Intent.ACTION_BOOT_COMPLETED,
      Intent.ACTION_MY_PACKAGE_REPLACED,
      Intent.ACTION_DATE_CHANGED,
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED -> {
        DaymarkWidgetUpdater.updateAllWidgets(context)
      }
    }
    super.onReceive(context, intent)
  }
}

class DaymarkSmallWidgetProvider : BaseDaymarkWidgetProvider()
class DaymarkMediumWidgetProvider : BaseDaymarkWidgetProvider()
class DaymarkLargeWidgetProvider : BaseDaymarkWidgetProvider()
