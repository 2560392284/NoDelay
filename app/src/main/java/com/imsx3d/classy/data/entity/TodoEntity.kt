package com.imsx3d.classy.data.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

/** 本地待办 — dueAt 为可空；有截止日期时存当地当天 00:00 的 epoch millis。 */
@Entity(
    tableName = "todos",
    indices = [Index("dueAt"), Index("completed")],
)
data class TodoEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    @ColumnInfo(name = "title") val title: String,
    @ColumnInfo(name = "note") val note: String = "",
    /** 从课程详情创建时记录课程名；普通待办为空。 */
    @ColumnInfo(name = "courseName") val courseName: String = "",
    /** 课程组 ID — 课程改名后仍能找回对应课程；旧待办可能为空。 */
    @ColumnInfo(name = "courseGroupId") val courseGroupId: String = "",
    /** 课程所在课表 ID，与 courseGroupId 一起定位课程组。 */
    @ColumnInfo(name = "courseTableId") val courseTableId: Long? = null,
    @ColumnInfo(name = "dueAt") val dueAt: Long? = null,
    @ColumnInfo(name = "completed") val completed: Boolean = false,
    @ColumnInfo(name = "createdAt") val createdAt: Long,
    @ColumnInfo(name = "updatedAt") val updatedAt: Long,
    /** 重复规则，空串 = 仅一次；取值见 [com.imsx3d.classy.util.TodoRepeatRule]。 */
    @ColumnInfo(name = "repeatRule") val repeatRule: String = "",
    /** 重复系列 ID — 同一条重复待办的所有实例共用；仅一次为空。 */
    @ColumnInfo(name = "repeatSeriesId") val repeatSeriesId: String = "",
    /** 重复阶段：艾宾浩斯第几次复习（0 = 首次任务）。 */
    @ColumnInfo(name = "repeatStage") val repeatStage: Int = 0,
    /** 四象限：0 未分类 / 1 重要且紧急 / 2 重要不紧急 / 3 紧急不重要 / 4 都不紧急。 */
    @ColumnInfo(name = "quadrant") val quadrant: Int = 0,
    /** 单标签，空串 = 未打标签。 */
    @ColumnInfo(name = "tag") val tag: String = "",
)
