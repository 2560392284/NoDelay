package com.imsx3d.classy.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.time.LocalDate

/**
 * 内置离线节假日数据契约 — 保证待办「法定工作日」在没有网络缓存时也能跳过节假日。
 * 数据文件为 assets/holidays/cn_<year>.json，单测直接读源文件校验。
 */
class HolidayBuiltInDataTest {

    private fun load(year: Int): List<HolidayEntry> {
        val candidates = listOf(
            File("src/main/assets/holidays/cn_$year.json"),
            File("app/src/main/assets/holidays/cn_$year.json"),
        )
        val file = candidates.firstOrNull { it.exists() }
            ?: throw AssertionError("内置节假日资源缺失: cn_$year.json")
        return HolidayManager.parseEntries(file.readText(Charsets.UTF_8))
    }

    @Test
    fun built_in_data_covers_2025_to_2027() {
        (2025..2027).forEach { year ->
            val entries = load(year)
            assertTrue("$year 内置数据不能为空", entries.isNotEmpty())
            assertTrue(
                "$year 必须包含法定节假日",
                entries.any { it.type == HolidayManager.TYPE_PUBLIC_HOLIDAY }
            )
            assertTrue(
                "$year 必须包含调休补班日",
                entries.any { it.type == HolidayManager.TYPE_TRANSFER_WORKDAY }
            )
        }
    }

    @Test
    fun built_in_data_marks_spring_festival_and_makeup_day() {
        val entries = load(2026)
        assertEquals(
            HolidayManager.TYPE_PUBLIC_HOLIDAY,
            entries.first { it.date == LocalDate.of(2026, 2, 17) }.type,
        )
        assertEquals(
            HolidayManager.TYPE_TRANSFER_WORKDAY,
            entries.first { it.date == LocalDate.of(2026, 2, 14) }.type,
        )
    }

    @Test
    fun workday_rule_uses_built_in_data_without_network_cache() {
        val (holidays, workdays) = HolidayRangeOps.toSets(
            HolidayRangeOps.aggregateSegments(load(2026))
        )
        val fridayBeforeFestival = LocalDate.of(2026, 2, 13)
        // 2-14 是春节补班日，优先于周末判断
        assertEquals(
            LocalDate.of(2026, 2, 14),
            TodoRepeatRule.nextDate(
                TodoRepeatRule.WORKDAY, 0, fridayBeforeFestival, fridayBeforeFestival,
                followUpFromToday = false, holidays = holidays, workdays = workdays,
            ),
        )
        // 没有补班数据时，跳过 2-15 至 2-23 的春节假期，落在 2-24
        assertEquals(
            LocalDate.of(2026, 2, 24),
            TodoRepeatRule.nextDate(
                TodoRepeatRule.WORKDAY, 0, fridayBeforeFestival, fridayBeforeFestival,
                followUpFromToday = false, holidays = holidays, workdays = emptySet(),
            ),
        )
    }
}
