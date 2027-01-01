package com.daymark.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.view.View
import android.widget.RemoteViews
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import kotlin.math.roundToInt

object DaymarkWidgetUpdater {
  const val ACTION_TOGGLE_HABIT = "com.daymark.widgets.ACTION_TOGGLE_HABIT"
  const val EXTRA_HABIT_ID = "extra_habit_id"

  fun updateAllWidgets(context: Context) {
    val appContext = context.applicationContext
    val manager = AppWidgetManager.getInstance(appContext)
    val state = DaymarkWidgetStore.loadSnapshot(appContext)

    val smallIds = manager.getAppWidgetIds(ComponentName(appContext, DaymarkSmallWidgetProvider::class.java))
    smallIds.forEach { id ->
      manager.updateAppWidget(id, DaymarkWidgetRenderer.renderSmall(appContext, state))
    }

    val mediumIds = manager.getAppWidgetIds(ComponentName(appContext, DaymarkMediumWidgetProvider::class.java))
    mediumIds.forEach { id ->
      manager.updateAppWidget(id, DaymarkWidgetRenderer.renderMedium(appContext, state))
    }

    val largeIds = manager.getAppWidgetIds(ComponentName(appContext, DaymarkLargeWidgetProvider::class.java))
    largeIds.forEach { id ->
      manager.updateAppWidget(id, DaymarkWidgetRenderer.renderLarge(appContext, state))
    }
  }
}

object DaymarkWidgetRenderer {
  private fun immutableFlags(): Int {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    } else {
      PendingIntent.FLAG_UPDATE_CURRENT
    }
  }

  private fun openAppIntent(context: Context, requestCode: Int = 100): PendingIntent {
    val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?: Intent(Intent.ACTION_MAIN).apply { setPackage(context.packageName) }
    launchIntent.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
    return PendingIntent.getActivity(context, requestCode, launchIntent, immutableFlags())
  }

  private fun openHabitIntent(context: Context, habitId: String): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("daymark://habit/$habitId")).apply {
      setPackage(context.packageName)
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    return PendingIntent.getActivity(context, ("open_$habitId").hashCode(), intent, immutableFlags())
  }

  private fun toggleHabitIntent(
    context: Context,
    providerClass: Class<*>,
    habitId: String
  ): PendingIntent {
    val intent = Intent(context, providerClass).apply {
      action = DaymarkWidgetUpdater.ACTION_TOGGLE_HABIT
      putExtra(DaymarkWidgetUpdater.EXTRA_HABIT_ID, habitId)
    }
    val reqCode = ("${providerClass.simpleName}_$habitId").hashCode()
    return PendingIntent.getBroadcast(context, reqCode, intent, immutableFlags())
  }

  private fun safeParseColor(hex: String, fallback: Int): Int {
    return runCatching { Color.parseColor(hex) }.getOrDefault(fallback)
  }

  private fun createCircularProgressBitmap(percent: Int, sizePx: Int = 148): Bitmap {
    val bitmap = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val stroke = sizePx * 0.11f
    val pad = stroke / 2f + 4f
    val rect = RectF(pad, pad, sizePx - pad, sizePx - pad)

    val trackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeWidth = stroke
      color = Color.parseColor("#232531")
      strokeCap = Paint.Cap.ROUND
    }
    canvas.drawArc(rect, 0f, 360f, false, trackPaint)

    val progressPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeWidth = stroke
      color = if (percent >= 100) Color.parseColor("#10B981") else Color.parseColor("#7C83FF")
      strokeCap = Paint.Cap.ROUND
    }
    val sweep = (percent.coerceIn(0, 100) / 100f) * 360f
    if (sweep > 0f) {
      canvas.drawArc(rect, -90f, sweep, false, progressPaint)
    }

    val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.parseColor("#F8F9FA")
      textSize = sizePx * 0.24f
      textAlign = Paint.Align.CENTER
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    val fm = textPaint.fontMetrics
    val textY = sizePx / 2f - (fm.ascent + fm.descent) / 2f
    canvas.drawText("$percent%", sizePx / 2f, textY, textPaint)

    return bitmap
  }

  private fun greetingText(): String {
    val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
    return when {
      hour < 12 -> "Good morning"
      hour < 17 -> "Good afternoon"
      else -> "Good evening"
    }
  }

  fun renderSmall(context: Context, state: WidgetSnapshotState): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.daymark_widget_small)
    val percent = if (state.totalCount > 0) {
      ((state.completedCount.toFloat() / state.totalCount.toFloat()) * 100f).roundToInt()
    } else {
      0
    }

    views.setImageViewBitmap(
      R.id.small_progress_ring,
      createCircularProgressBitmap(percent, 144)
    )
    views.setTextViewText(
      R.id.small_count_text,
      if (state.totalCount == 0) "0 habits" else "${state.completedCount}/${state.totalCount} done"
    )
    views.setTextViewText(
      R.id.small_subtitle_text,
      when {
        state.totalCount == 0 -> "Tap to add"
        state.completedCount >= state.totalCount -> "All complete!"
        else -> "${state.totalCount - state.completedCount} remaining"
      }
    )
    views.setOnClickPendingIntent(R.id.small_widget_root, openAppIntent(context, 101))
    return views
  }

  fun renderMedium(context: Context, state: WidgetSnapshotState): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.daymark_widget_medium)
    views.setTextViewText(
      R.id.medium_badge_text,
      if (state.totalCount == 0) "0/0" else "${state.completedCount}/${state.totalCount}"
    )
    views.setOnClickPendingIntent(R.id.medium_header, openAppIntent(context, 201))

    val rowIds = intArrayOf(R.id.med_row_0, R.id.med_row_1, R.id.med_row_2, R.id.med_row_3)
    val nameIds = intArrayOf(R.id.med_name_0, R.id.med_name_1, R.id.med_name_2, R.id.med_name_3)
    val checkIds = intArrayOf(R.id.med_check_0, R.id.med_check_1, R.id.med_check_2, R.id.med_check_3)
    val dotIds = intArrayOf(R.id.med_dot_0, R.id.med_dot_1, R.id.med_dot_2, R.id.med_dot_3)

    if (state.habits.isEmpty()) {
      views.setViewVisibility(R.id.medium_empty_text, View.VISIBLE)
      views.setOnClickPendingIntent(R.id.medium_empty_text, openAppIntent(context, 202))
      rowIds.forEach { views.setViewVisibility(it, View.GONE) }
      return views
    }

    views.setViewVisibility(R.id.medium_empty_text, View.GONE)
    val visibleHabits = state.habits.take(4)

    for (i in rowIds.indices) {
      if (i >= visibleHabits.size) {
        views.setViewVisibility(rowIds[i], View.GONE)
        continue
      }
      val habit = visibleHabits[i]
      views.setViewVisibility(rowIds[i], View.VISIBLE)
      views.setTextViewText(nameIds[i], habit.name)
      views.setTextColor(
        nameIds[i],
        if (habit.completed) Color.parseColor("#8E95A5") else Color.parseColor("#F8F9FA")
      )
      views.setInt(
        dotIds[i],
        "setBackgroundColor",
        safeParseColor(habit.color, Color.parseColor("#7C83FF"))
      )
      views.setImageViewResource(
        checkIds[i],
        if (habit.completed) R.drawable.daymark_checkbox_checked else R.drawable.daymark_checkbox_unchecked
      )
      views.setOnClickPendingIntent(
        checkIds[i],
        toggleHabitIntent(context, DaymarkMediumWidgetProvider::class.java, habit.id)
      )
      views.setOnClickPendingIntent(nameIds[i], openHabitIntent(context, habit.id))
    }

    return views
  }

  fun renderLarge(context: Context, state: WidgetSnapshotState): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.daymark_widget_large)
    val dateLabel = SimpleDateFormat("EEE, MMM d", Locale.getDefault()).format(Date())
    val percent = if (state.totalCount > 0) {
      ((state.completedCount.toFloat() / state.totalCount.toFloat()) * 100f).roundToInt()
    } else {
      0
    }
    val remaining = (state.totalCount - state.completedCount).coerceAtLeast(0)

    views.setTextViewText(R.id.large_greeting_text, greetingText())
    views.setTextViewText(R.id.large_date_text, dateLabel)
    views.setTextViewText(
      R.id.large_summary_text,
      if (state.totalCount == 0) {
        "No habits scheduled today"
      } else {
        "${state.completedCount} of ${state.totalCount} done · $remaining left"
      }
    )
    views.setImageViewBitmap(
      R.id.large_progress_ring,
      createCircularProgressBitmap(percent, 132)
    )
    views.setOnClickPendingIntent(R.id.large_header, openAppIntent(context, 301))

    val rowIds = intArrayOf(
      R.id.lrg_row_0, R.id.lrg_row_1, R.id.lrg_row_2,
      R.id.lrg_row_3, R.id.lrg_row_4, R.id.lrg_row_5
    )
    val nameIds = intArrayOf(
      R.id.lrg_name_0, R.id.lrg_name_1, R.id.lrg_name_2,
      R.id.lrg_name_3, R.id.lrg_name_4, R.id.lrg_name_5
    )
    val checkIds = intArrayOf(
      R.id.lrg_check_0, R.id.lrg_check_1, R.id.lrg_check_2,
      R.id.lrg_check_3, R.id.lrg_check_4, R.id.lrg_check_5
    )
    val dotIds = intArrayOf(
      R.id.lrg_dot_0, R.id.lrg_dot_1, R.id.lrg_dot_2,
      R.id.lrg_dot_3, R.id.lrg_dot_4, R.id.lrg_dot_5
    )

    if (state.habits.isEmpty()) {
      views.setViewVisibility(R.id.large_empty_text, View.VISIBLE)
      views.setOnClickPendingIntent(R.id.large_empty_text, openAppIntent(context, 302))
      rowIds.forEach { views.setViewVisibility(it, View.GONE) }
      return views
    }

    views.setViewVisibility(R.id.large_empty_text, View.GONE)
    val visibleHabits = state.habits.take(6)

    for (i in rowIds.indices) {
      if (i >= visibleHabits.size) {
        views.setViewVisibility(rowIds[i], View.GONE)
        continue
      }
      val habit = visibleHabits[i]
      views.setViewVisibility(rowIds[i], View.VISIBLE)
      views.setTextViewText(nameIds[i], habit.name)
      views.setTextColor(
        nameIds[i],
        if (habit.completed) Color.parseColor("#8E95A5") else Color.parseColor("#F8F9FA")
      )
      views.setInt(
        dotIds[i],
        "setBackgroundColor",
        safeParseColor(habit.color, Color.parseColor("#7C83FF"))
      )
      views.setImageViewResource(
        checkIds[i],
        if (habit.completed) R.drawable.daymark_checkbox_checked else R.drawable.daymark_checkbox_unchecked
      )
      views.setOnClickPendingIntent(
        checkIds[i],
        toggleHabitIntent(context, DaymarkLargeWidgetProvider::class.java, habit.id)
      )
      views.setOnClickPendingIntent(nameIds[i], openHabitIntent(context, habit.id))
    }

    return views
  }
}
