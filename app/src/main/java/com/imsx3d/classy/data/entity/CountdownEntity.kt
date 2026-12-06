package com.imsx3d.classy.data.entity

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

/** 倒数日 — 考试、假期、纪念日等只需要日期的倒计时。 */
@Entity(
    tableName = "countdowns",
    indices = [Index("targetDate")],
)
data class CountdownEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    @ColumnInfo(name = "title") val title: String,
    /** ISO 日期，例如 2026-12-20 */
    @ColumnInfo(name = "targetDate") val targetDate: String,
    @ColumnInfo(name = "note") val note: String = "",
    @ColumnInfo(name = "createdAt") val createdAt: Long,
    @ColumnInfo(name = "updatedAt") val updatedAt: Long,
)
