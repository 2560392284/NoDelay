package com.imsx3d.classy.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.sql.DriverManager

/** v10→v11 的 SQL 与 sqlite-jdbc 共用同一份，避免迁移语句与测试漂移。 */
class EventMigrationTest {

    @Test
    fun migration_10_11_creates_countdown_and_exam_tables() {
        DriverManager.getConnection("jdbc:sqlite::memory:").use { conn ->
            conn.createStatement().use { st ->
                MIGRATION_10_11_STATEMENTS.forEach { st.execute(it) }
            }

            val tables = mutableSetOf<String>()
            conn.createStatement().use { st ->
                st.executeQuery("SELECT name FROM sqlite_master WHERE type = 'table'").use { rows ->
                    while (rows.next()) tables += rows.getString(1)
                }
            }
            assertTrue("countdowns table must exist", "countdowns" in tables)
            assertTrue("exams table must exist", "exams" in tables)

            val countdownColumns = columnsOf(conn, "countdowns")
            assertEquals(
                setOf("id", "title", "targetDate", "note", "createdAt", "updatedAt"),
                countdownColumns,
            )

            val examColumns = columnsOf(conn, "exams")
            assertEquals(
                setOf("id", "title", "examAt", "location", "seat", "note", "createdAt", "updatedAt"),
                examColumns,
            )
        }
    }

    private fun columnsOf(conn: java.sql.Connection, table: String): Set<String> {
        val columns = mutableSetOf<String>()
        conn.createStatement().use { st ->
            st.executeQuery("PRAGMA table_info($table)").use { rows ->
                while (rows.next()) columns += rows.getString("name")
            }
        }
        return columns
    }
}
