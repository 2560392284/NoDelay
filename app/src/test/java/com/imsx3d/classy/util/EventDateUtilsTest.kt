package com.imsx3d.classy.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.LocalDate

class EventDateUtilsTest {

    private val today = LocalDate.of(2026, 12, 6)

    @Test
    fun daysUntilIsoDate() {
        assertEquals(0L, EventDateUtils.daysUntil("2026-12-06", today))
        assertEquals(1L, EventDateUtils.daysUntil("2026-12-07", today))
        assertEquals(-2L, EventDateUtils.daysUntil("2026-12-04", today))
    }

    @Test
    fun invalidIsoDateReturnsNull() {
        assertNull(EventDateUtils.daysUntil("not-a-date", today))
    }
}
