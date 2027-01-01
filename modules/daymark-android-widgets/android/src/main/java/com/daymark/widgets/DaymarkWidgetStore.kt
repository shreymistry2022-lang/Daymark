package com.daymark.widgets

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class WidgetHabitItem(
  val id: String,
  val name: String,
  val color: String,
  val completed: Boolean
)

data class WidgetSnapshotState(
  val dateStr: String,
  val completedCount: Int,
  val totalCount: Int,
  val habits: List<WidgetHabitItem>
)

object DaymarkWidgetStore {
  private const val PREFS_NAME = "daymark_native_widgets_v1"
  private const val KEY_SNAPSHOT = "snapshot_json"
  private const val KEY_PENDING_TOGGLES = "pending_toggles_json"
  private const val KEY_LAST_TAP_ID = "last_tap_id"
  private const val KEY_LAST_TAP_MS = "last_tap_ms"
  private const val DEBOUNCE_MS = 280L

  fun todayDateString(): String {
    return SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
  }

  private fun prefs(context: Context) =
    context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  @Synchronized
  fun saveSnapshotFromApp(context: Context, snapshotJson: String) {
    val incoming = runCatching { JSONObject(snapshotJson) }.getOrNull() ?: return
    val incomingDate = incoming.optString("dateStr", todayDateString())

    // Preserve any unconsumed pending widget toggles for the same date
    val pending = readPendingArray(context)
    val habitsArr = incoming.optJSONArray("habits") ?: JSONArray()
    if (pending.length() > 0) {
      val overrideMap = mutableMapOf<String, Boolean>()
      for (i in 0 until pending.length()) {
        val item = pending.optJSONObject(i) ?: continue
        if (item.optString("dateStr") == incomingDate) {
          overrideMap[item.optString("habitId")] = item.optBoolean("completed")
        }
      }
      if (overrideMap.isNotEmpty()) {
        var doneCount = 0
        for (i in 0 until habitsArr.length()) {
          val h = habitsArr.optJSONObject(i) ?: continue
          val id = h.optString("id")
          if (overrideMap.containsKey(id)) {
            h.put("completed", overrideMap[id] == true)
          }
          if (h.optBoolean("completed")) doneCount++
        }
        incoming.put("completedCount", doneCount)
      }
    }

    prefs(context).edit().putString(KEY_SNAPSHOT, incoming.toString()).apply()
  }

  @Synchronized
  fun loadSnapshot(context: Context): WidgetSnapshotState {
    val today = todayDateString()
    val raw = prefs(context).getString(KEY_SNAPSHOT, null)
    if (raw.isNullOrBlank()) {
      return WidgetSnapshotState(today, 0, 0, emptyList())
    }

    val obj = runCatching { JSONObject(raw) }.getOrNull()
      ?: return WidgetSnapshotState(today, 0, 0, emptyList())

    val storedDate = obj.optString("dateStr", today)
    val dateChanged = storedDate != today
    val arr = obj.optJSONArray("habits") ?: JSONArray()
    val items = mutableListOf<WidgetHabitItem>()
    var doneCount = 0

    for (i in 0 until arr.length()) {
      val h = arr.optJSONObject(i) ?: continue
      val completed = if (dateChanged) false else h.optBoolean("completed", false)
      if (completed) doneCount++
      items.add(
        WidgetHabitItem(
          id = h.optString("id"),
          name = h.optString("name", "Habit"),
          color = h.optString("color", "#7C83FF"),
          completed = completed
        )
      )
    }

    // If the date rolled over at midnight while offline, persist the reset for today
    if (dateChanged && items.isNotEmpty()) {
      val resetArr = JSONArray()
      items.forEach { item ->
        resetArr.put(JSONObject().apply {
          put("id", item.id)
          put("name", item.name)
          put("color", item.color)
          put("completed", false)
        })
      }
      val resetObj = JSONObject().apply {
        put("dateStr", today)
        put("completedCount", 0)
        put("totalCount", items.size)
        put("habits", resetArr)
      }
      prefs(context).edit().putString(KEY_SNAPSHOT, resetObj.toString()).apply()
    }

    return WidgetSnapshotState(
      dateStr = today,
      completedCount = doneCount,
      totalCount = items.size,
      habits = items
    )
  }

  @Synchronized
  fun toggleHabitFromWidget(context: Context, habitId: String): JSONObject? {
    if (habitId.isBlank()) return null
    val p = prefs(context)
    val now = System.currentTimeMillis()
    val lastId = p.getString(KEY_LAST_TAP_ID, null)
    val lastMs = p.getLong(KEY_LAST_TAP_MS, 0L)
    if (lastId == habitId && now - lastMs < DEBOUNCE_MS) {
      return null
    }
    p.edit().putString(KEY_LAST_TAP_ID, habitId).putLong(KEY_LAST_TAP_MS, now).apply()

    val current = loadSnapshot(context)
    var found = false
    var newCompleted = false
    var doneCount = 0
    val updatedArr = JSONArray()

    current.habits.forEach { item ->
      val nextDone = if (item.id == habitId) {
        found = true
        newCompleted = !item.completed
        newCompleted
      } else {
        item.completed
      }
      if (nextDone) doneCount++
      updatedArr.put(JSONObject().apply {
        put("id", item.id)
        put("name", item.name)
        put("color", item.color)
        put("completed", nextDone)
      })
    }

    if (!found) return null

    val updatedSnapshot = JSONObject().apply {
      put("dateStr", current.dateStr)
      put("completedCount", doneCount)
      put("totalCount", current.habits.size)
      put("habits", updatedArr)
    }

    val toggleEvent = JSONObject().apply {
      put("habitId", habitId)
      put("dateStr", current.dateStr)
      put("completed", newCompleted)
      put("timestamp", now)
    }

    // Deduplicate pending toggles for same habitId+dateStr (keep latest state)
    val existingPending = readPendingArray(context)
    val filteredPending = JSONArray()
    for (i in 0 until existingPending.length()) {
      val entry = existingPending.optJSONObject(i) ?: continue
      if (entry.optString("habitId") == habitId && entry.optString("dateStr") == current.dateStr) {
        continue
      }
      filteredPending.put(entry)
    }
    filteredPending.put(toggleEvent)

    p.edit()
      .putString(KEY_SNAPSHOT, updatedSnapshot.toString())
      .putString(KEY_PENDING_TOGGLES, filteredPending.toString())
      .apply()

    return toggleEvent
  }

  @Synchronized
  fun consumePendingToggles(context: Context): String {
    val raw = prefs(context).getString(KEY_PENDING_TOGGLES, "[]") ?: "[]"
    prefs(context).edit().remove(KEY_PENDING_TOGGLES).apply()
    return raw
  }

  private fun readPendingArray(context: Context): JSONArray {
    val raw = prefs(context).getString(KEY_PENDING_TOGGLES, null) ?: return JSONArray()
    return runCatching { JSONArray(raw) }.getOrElse { JSONArray() }
  }
}
