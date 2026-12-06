package com.imsx3d.classy.util

import com.imsx3d.classy.data.entity.TodoEntity
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/** 待办日期分组与逾期判断，纯函数便于单测。 */
object TodoDateUtils {

    fun dueDate(todo: TodoEntity): LocalDate? =
        todo.dueAt?.let {
            Instant.ofEpochMilli(it).atZone(ZoneId.systemDefault()).toLocalDate()
        }

    fun isOverdue(todo: TodoEntity, today: LocalDate = LocalDate.now()): Boolean {
        if (todo.completed) return false
        val due = dueDate(todo) ?: return false
        return due.isBefore(today)
    }

    fun isToday(todo: TodoEntity, today: LocalDate = LocalDate.now()): Boolean =
        !todo.completed && dueDate(todo) == today

    fun isUpcoming(todo: TodoEntity, today: LocalDate = LocalDate.now()): Boolean {
        if (todo.completed) return false
        val due = dueDate(todo) ?: return false
        return due.isAfter(today)
    }

    fun isUndated(todo: TodoEntity): Boolean = !todo.completed && todo.dueAt == null

    fun startOfDayMillis(date: LocalDate): Long =
        date.atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()

    /** 今天到期 + 已逾期的未完成待办，供今日页与提醒共用。 */
    fun pendingForReminder(todos: List<TodoEntity>, today: LocalDate = LocalDate.now()): List<TodoEntity> =
        todos.filter { isToday(it, today) || isOverdue(it, today) }
}
