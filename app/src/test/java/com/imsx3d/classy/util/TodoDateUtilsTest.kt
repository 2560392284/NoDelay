package com.imsx3d.classy.util

import com.imsx3d.classy.data.entity.TodoEntity
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

/** 待办分组的纯函数契约：今天 / 逾期 / 接下来 / 无日期。 */
class TodoDateUtilsTest {

    private val today: LocalDate = LocalDate.of(2026, 12, 6)

    private fun todo(
        due: LocalDate?,
        completed: Boolean = false,
    ) = TodoEntity(
        title = "测试待办",
        dueAt = due?.let { TodoDateUtils.startOfDayMillis(it) },
        completed = completed,
        createdAt = 0L,
        updatedAt = 0L,
    )

    @Test
    fun due_date_round_trips_through_start_of_day_millis() {
        assertEquals(today, TodoDateUtils.dueDate(todo(today)))
        assertNull(TodoDateUtils.dueDate(todo(null)))
    }

    @Test
    fun today_todo_is_today_and_not_upcoming_or_overdue() {
        val item = todo(today)
        assertTrue(TodoDateUtils.isToday(item, today))
        assertFalse(TodoDateUtils.isUpcoming(item, today))
        assertFalse(TodoDateUtils.isOverdue(item, today))
        assertFalse(TodoDateUtils.isUndated(item))
    }

    @Test
    fun past_due_open_todo_is_overdue_with_elapsed_days() {
        val item = todo(today.minusDays(3))
        assertTrue(TodoDateUtils.isOverdue(item, today))
        assertFalse(TodoDateUtils.isToday(item, today))
        assertFalse(TodoDateUtils.isUpcoming(item, today))
        assertEquals(3L, java.time.temporal.ChronoUnit.DAYS.between(
            TodoDateUtils.dueDate(item), today
        ))
    }

    @Test
    fun future_due_todo_is_upcoming() {
        val item = todo(today.plusDays(5))
        assertTrue(TodoDateUtils.isUpcoming(item, today))
        assertFalse(TodoDateUtils.isToday(item, today))
        assertFalse(TodoDateUtils.isOverdue(item, today))
    }

    @Test
    fun undated_open_todo_only_counts_as_undated() {
        val item = todo(null)
        assertTrue(TodoDateUtils.isUndated(item))
        assertFalse(TodoDateUtils.isOverdue(item, today))
        assertFalse(TodoDateUtils.isToday(item, today))
        assertFalse(TodoDateUtils.isUpcoming(item, today))
    }

    @Test
    fun completed_todo_never_lands_in_any_open_group() {
        listOf(today.minusDays(2), today, today.plusDays(2), null).forEach { due ->
            val item = todo(due, completed = true)
            assertFalse(TodoDateUtils.isOverdue(item, today))
            assertFalse(TodoDateUtils.isToday(item, today))
            assertFalse(TodoDateUtils.isUpcoming(item, today))
            assertFalse(TodoDateUtils.isUndated(item))
        }
    }

    @Test
    fun pending_for_reminder_keeps_only_today_and_overdue_open_items() {
        val overdue = todo(today.minusDays(1))
        val todayItem = todo(today)
        val upcoming = todo(today.plusDays(2))
        val undated = todo(null)
        val doneToday = todo(today, completed = true)
        val result = TodoDateUtils.pendingForReminder(
            listOf(overdue, todayItem, upcoming, undated, doneToday),
            today,
        )
        assertEquals(listOf(overdue, todayItem), result)
    }
}
