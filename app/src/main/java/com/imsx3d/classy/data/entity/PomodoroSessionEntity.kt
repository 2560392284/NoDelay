package com.imsx3d.classy.data.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

/**
 * 番茄钟会话记录 — 每次专注/休息结束（完成或放弃）落一行。
 *
 * 关联字段全部可空：可以只关联待办、只关联课程、或完全不关联。
 * 同时保存标题/课程名快照，原待办或课程被删除后历史仍可读。
 */
@Entity(
    tableName = "pomodoro_sessions",
    indices = [Index("startedAt"), Index("todoId"), Index("courseId")],
)
data class PomodoroSessionEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    @ColumnInfo(name = "todoId") val todoId: Long? = null,
    @ColumnInfo(name = "todoTitle") val todoTitle: String = "",
    @ColumnInfo(name = "courseId") val courseId: Long? = null,
    /** 课程组 ID — 课程改名后仍能关联同一门课。 */
    @ColumnInfo(name = "courseGroupId") val courseGroupId: String = "",
    @ColumnInfo(name = "courseName") val courseName: String = "",
    /** focus / shortBreak / longBreak */
    @ColumnInfo(name = "mode") val mode: String,
    @ColumnInfo(name = "plannedMinutes") val plannedMinutes: Int,
    @ColumnInfo(name = "actualMinutes") val actualMinutes: Int,
    @ColumnInfo(name = "completed") val completed: Boolean,
    @ColumnInfo(name = "interrupted") val interrupted: Boolean = false,
    @ColumnInfo(name = "startedAt") val startedAt: Long,
    @ColumnInfo(name = "endedAt") val endedAt: Long? = null,
) {
    companion object {
        const val MODE_FOCUS = "focus"
        const val MODE_SHORT_BREAK = "shortBreak"
        const val MODE_LONG_BREAK = "longBreak"
    }
}
