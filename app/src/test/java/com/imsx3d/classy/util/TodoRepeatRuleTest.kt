package com.imsx3d.classy.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

/** 重复待办日期计算的纯函数契约。 */
class TodoRepeatRuleTest {

    private val planned: LocalDate = LocalDate.of(2026, 12, 7) // 周一
    private val today: LocalDate = LocalDate.of(2026, 12, 9) // 周三

    @Test
    fun once_has_no_next_date() {
        assertNull(
            TodoRepeatRule.nextDate(
                rule = TodoRepeatRule.NONE,
                stage = 0,
                plannedDate = planned,
                today = today,
                followUpFromToday = true,
            )
        )
    }

    @Test
    fun daily_strict_keeps_planning_rhythm() {
        assertEquals(
            planned.plusDays(1),
            TodoRepeatRule.nextDate(
                TodoRepeatRule.DAILY, 0, planned, today, followUpFromToday = false
            )
        )
    }

    @Test
    fun daily_follow_up_continues_from_completion_day() {
        assertEquals(
            today.plusDays(1),
            TodoRepeatRule.nextDate(
                TodoRepeatRule.DAILY, 0, planned, today, followUpFromToday = true
            )
        )
    }

    @Test
    fun early_completion_keeps_the_planned_date() {
        val earlyToday = planned.minusDays(2)
        assertEquals(
            planned.plusDays(1),
            TodoRepeatRule.nextDate(
                TodoRepeatRule.DAILY, 0, planned, earlyToday, followUpFromToday = true
            )
        )
    }

    @Test
    fun weekly_and_monthly_advance_by_calendar_unit() {
        assertEquals(
            planned.plusWeeks(1),
            TodoRepeatRule.nextDate(
                TodoRepeatRule.WEEKLY, 0, planned, today, followUpFromToday = false
            )
        )
        assertEquals(
            planned.plusMonths(1),
            TodoRepeatRule.nextDate(
                TodoRepeatRule.MONTHLY, 0, planned, today, followUpFromToday = false
            )
        )
    }

    @Test
    fun interval_rule_round_trips_days() {
        val rule = TodoRepeatRule.intervalRule(3)
        assertEquals(3, TodoRepeatRule.intervalDays(rule))
        assertEquals(
            planned.plusDays(3),
            TodoRepeatRule.nextDate(rule, 0, planned, today, followUpFromToday = false)
        )
        assertNull(TodoRepeatRule.intervalDays(TodoRepeatRule.DAILY))
        assertNull(TodoRepeatRule.intervalDays("interval:abc"))
        assertEquals(1, TodoRepeatRule.intervalDays(TodoRepeatRule.intervalRule(0)))
    }

    @Test
    fun holiday_year_window_follows_the_actual_base_year() {
        // 顺延：计划 2025，2027 年才完成，窗口必须覆盖到 2028
        val plannedLongAgo = LocalDate.of(2025, 12, 31)
        val completedLater = LocalDate.of(2027, 3, 15)
        assertEquals(
            2025..2028,
            TodoRepeatRule.holidayYears(plannedLongAgo, completedLater, followUpFromToday = true)
        )
        // 严格：始终按计划日推进，不需要跟随完成年
        assertEquals(
            2025..2026,
            TodoRepeatRule.holidayYears(plannedLongAgo, completedLater, followUpFromToday = false)
        )
        // 提前完成：基数仍是计划日，窗口不扩大
        assertEquals(
            2026..2027,
            TodoRepeatRule.holidayYears(planned, planned.minusDays(2), followUpFromToday = true)
        )
    }

    @Test
    fun workday_skips_weekend() {
        val friday = LocalDate.of(2026, 12, 11)
        assertEquals(
            LocalDate.of(2026, 12, 14),
            TodoRepeatRule.nextDate(
                TodoRepeatRule.WORKDAY, 0, friday, friday, followUpFromToday = false
            )
        )
    }

    @Test
    fun workday_skips_holiday_and_honours_makeup_day() {
        val friday = LocalDate.of(2026, 12, 11)
        val holidayMonday = LocalDate.of(2026, 12, 14)
        assertEquals(
            LocalDate.of(2026, 12, 15),
            TodoRepeatRule.nextDate(
                TodoRepeatRule.WORKDAY, 0, friday, friday,
                followUpFromToday = false,
                holidays = setOf(holidayMonday),
            )
        )
        val saturday = LocalDate.of(2026, 12, 12)
        assertEquals(
            saturday,
            TodoRepeatRule.nextDate(
                TodoRepeatRule.WORKDAY, 0, friday, friday,
                followUpFromToday = false,
                workdays = setOf(saturday),
            )
        )
    }

    @Test
    fun ebbinghaus_follows_the_interval_sequence_then_finishes() {
        val base = LocalDate.of(2026, 12, 1)
        val expected = listOf(1L, 2L, 4L, 7L, 15L, 30L)
        var stage = 0
        var date = base
        expected.forEach { gap ->
            date = TodoRepeatRule.nextDate(
                TodoRepeatRule.EBBINGHAUS, stage, date, date, followUpFromToday = false
            )!!
            assertEquals(base.plusDays(expected.take(stage + 1).sum()), date)
            stage += 1
        }
        assertEquals(6, stage)
        assertNull(
            TodoRepeatRule.nextDate(
                TodoRepeatRule.EBBINGHAUS, 6, date, date, followUpFromToday = false
            )
        )
        assertFalse(TodoRepeatRule.hasNextStage(TodoRepeatRule.EBBINGHAUS, 6))
        assertTrue(TodoRepeatRule.hasNextStage(TodoRepeatRule.EBBINGHAUS, 5))
    }

    @Test
    fun workday_recognises_makeup_saturday_as_workday() {
        val saturday = LocalDate.of(2026, 12, 12)
        assertFalse(TodoRepeatRule.isWorkday(saturday))
        assertTrue(TodoRepeatRule.isWorkday(saturday, workdays = setOf(saturday)))
        assertFalse(
            TodoRepeatRule.isWorkday(
                planned, holidays = setOf(planned)
            )
        )
    }
}
