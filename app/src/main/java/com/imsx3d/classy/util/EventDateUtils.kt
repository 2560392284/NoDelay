package com.imsx3d.classy.util

import java.time.LocalDate
import java.time.temporal.ChronoUnit

/** 倒数日/考试的日期计算，保持纯函数便于单测。 */
object EventDateUtils {

    fun daysUntil(targetDate: String, today: LocalDate = LocalDate.now()): Long? =
        runCatching { ChronoUnit.DAYS.between(today, LocalDate.parse(targetDate)) }.getOrNull()

    fun daysUntil(targetAt: Long, today: LocalDate = LocalDate.now()): Long? =
        runCatching {
            val target = java.time.Instant.ofEpochMilli(targetAt)
                .atZone(java.time.ZoneId.systemDefault())
                .toLocalDate()
            ChronoUnit.DAYS.between(today, target)
        }.getOrNull()
}
