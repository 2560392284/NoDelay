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
    @ColumnInfo(name = "dueAt") val dueAt: Long? = null,
    @ColumnInfo(name = "completed") val completed: Boolean = false,
    @ColumnInfo(name = "createdAt") val createdAt: Long,
    @ColumnInfo(name = "updatedAt") val updatedAt: Long,
)
