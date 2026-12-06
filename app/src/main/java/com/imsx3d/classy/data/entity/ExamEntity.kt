package com.imsx3d.classy.data.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

/** 考试安排 — 带具体时间、地点和座位。 */
@Entity(
    tableName = "exams",
    indices = [Index("examAt")],
)
data class ExamEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    @ColumnInfo(name = "title") val title: String,
    /** epoch millis */
    @ColumnInfo(name = "examAt") val examAt: Long,
    @ColumnInfo(name = "location") val location: String = "",
    @ColumnInfo(name = "seat") val seat: String = "",
    @ColumnInfo(name = "note") val note: String = "",
    @ColumnInfo(name = "createdAt") val createdAt: Long,
    @ColumnInfo(name = "updatedAt") val updatedAt: Long,
)
