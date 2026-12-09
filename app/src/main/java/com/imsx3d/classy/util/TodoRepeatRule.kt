package com.imsx3d.classy.util

import java.time.DayOfWeek
import java.time.LocalDate

/**
 * 待办重复规则 — 纯函数便于单测。
 *
 * 存储为 [com.imsx3d.classy.data.entity.TodoEntity.repeatRule] 的字符串:
 *   ""              仅一次
 *   daily           每天
 *   weekly          每周
 *   monthly         每月
 *   workday         法定工作日(跳过周末与法定节假日, 调休补班日算工作日)
 *   interval:N      每 N 天
 *   ebbinghaus      艾宾浩斯复习(1/2/4/7/15/30 天, 共 6 次复习)
 */
object TodoRepeatRule {

    const val NONE = ""
    const val DAILY = "daily"
    const val WEEKLY = "weekly"
    const val MONTHLY = "monthly"
    const val WORKDAY = "workday"
    const val EBBINGHAUS = "ebbinghaus"
    private const val INTERVAL_PREFIX = "interval:"

    /** 艾宾浩斯各次复习相对上一次的间隔天数 */
    val EBBINGHAUS_DAYS = listOf(1, 2, 4, 7, 15, 30)

    fun intervalRule(days: Int): String = "$INTERVAL_PREFIX${days.coerceIn(1, 365)}"

    fun intervalDays(rule: String): Int? =
        rule.removePrefix(INTERVAL_PREFIX)
            .takeIf { rule.startsWith(INTERVAL_PREFIX) }
            ?.toIntOrNull()
            ?.takeIf { it in 1..365 }

    fun isRepeating(rule: String): Boolean = rule.isNotBlank()

    fun isEbbinghaus(rule: String): Boolean = rule == EBBINGHAUS

    /** 艾宾浩斯当前阶段之后是否还有复习 */
    fun hasNextStage(rule: String, currentStage: Int): Boolean =
        !isEbbinghaus(rule) || currentStage < EBBINGHAUS_DAYS.size

    /** 某天是否法定工作日: 补班日优先, 其余按「非周末且非法定节假日」判断 */
    fun isWorkday(
        date: LocalDate,
        holidays: Set<LocalDate> = emptySet(),
        workdays: Set<LocalDate> = emptySet(),
    ): Boolean {
        if (date in workdays) return true
        if (date.dayOfWeek == DayOfWeek.SATURDAY || date.dayOfWeek == DayOfWeek.SUNDAY) return false
        return date !in holidays
    }

    /**
     * 计算当前实例完成后的下一次日期; null = 系列结束(仅一次或艾宾浩斯已复习完)。
     *
     * [plannedDate] 当前实例的计划日期, [today] 完成当天。
     * [followUpFromToday] true 时以 max(计划日, 今天) 为基数顺延(避免连环逾期);
     * false 时严格按计划日推进。
     */
    fun nextDate(
        rule: String,
        stage: Int,
        plannedDate: LocalDate,
        today: LocalDate,
        followUpFromToday: Boolean,
        holidays: Set<LocalDate> = emptySet(),
        workdays: Set<LocalDate> = emptySet(),
    ): LocalDate? {
        val base = if (followUpFromToday) maxOf(plannedDate, today) else plannedDate
        return when {
            rule == DAILY -> base.plusDays(1)
            rule == WEEKLY -> base.plusWeeks(1)
            rule == MONTHLY -> base.plusMonths(1)
            rule == EBBINGHAUS ->
                EBBINGHAUS_DAYS.getOrNull(stage)?.let { base.plusDays(it.toLong()) }
            intervalDays(rule) != null -> base.plusDays(intervalDays(rule)!!.toLong())
            rule == WORKDAY -> nextWorkday(base, holidays, workdays)
            else -> null
        }
    }

    /**
     * 法定工作日计算需要加载的年份窗口：计划年一直覆盖到实际计算基数年之后一年。
     *
     * 顺延模式下基数取计划日与完成日的较晚者，待办逾期多年时基数年份会远晚于计划年；
     * 窗口必须跟着基数走，否则目标年份的法定节假日会被当成工作日。
     */
    fun holidayYears(
        plannedDate: LocalDate,
        today: LocalDate,
        followUpFromToday: Boolean,
    ): IntRange {
        val base = if (followUpFromToday) maxOf(plannedDate, today) else plannedDate
        return plannedDate.year..(base.year + 1)
    }

    private fun nextWorkday(
        base: LocalDate,
        holidays: Set<LocalDate>,
        workdays: Set<LocalDate>,
    ): LocalDate {
        var cursor = base.plusDays(1)
        // 连续长假也不会超过一年, 兜底防死循环
        repeat(366) {
            if (isWorkday(cursor, holidays, workdays)) return cursor
            cursor = cursor.plusDays(1)
        }
        return cursor
    }
}
