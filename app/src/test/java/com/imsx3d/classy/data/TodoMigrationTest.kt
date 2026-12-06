package com.imsx3d.classy.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.sql.Connection
import java.sql.DriverManager

/** v11 → v12 待办表迁移契约：纯新增表，不触碰旧数据。 */
class TodoMigrationTest {

    private fun openInMemory(): Connection =
        DriverManager.getConnection("jdbc:sqlite::memory:")

    @Test
    fun migration_creates_todos_table_with_expected_columns() {
        openInMemory().use { conn ->
            MIGRATION_11_12_STATEMENTS.forEach { sql ->
                conn.createStatement().use { it.execute(sql) }
            }
            val columns = mutableMapOf<String, Triple<String, Int, Boolean>>()
            conn.createStatement().use { st ->
                st.executeQuery("PRAGMA table_info(todos)").use { rs ->
                    while (rs.next()) {
                        columns[rs.getString("name")] = Triple(
                            rs.getString("type"),
                            rs.getInt("notnull"),
                            rs.getInt("pk") == 1,
                        )
                    }
                }
            }
            assertEquals("INTEGER", columns["id"]?.first)
            assertEquals(true, columns["id"]?.third)
            assertEquals("TEXT", columns["title"]?.first)
            assertEquals(1, columns["title"]?.second)
            assertEquals("TEXT", columns["note"]?.first)
            assertEquals("INTEGER", columns["dueAt"]?.first)
            assertEquals(0, columns["dueAt"]?.second)
            assertEquals("INTEGER", columns["completed"]?.first)
            assertEquals("INTEGER", columns["createdAt"]?.first)
            assertEquals("INTEGER", columns["updatedAt"]?.first)
        }
    }

    @Test
    fun migration_creates_due_and_completed_indexes() {
        openInMemory().use { conn ->
            MIGRATION_11_12_STATEMENTS.forEach { sql ->
                conn.createStatement().use { it.execute(sql) }
            }
            val indexes = mutableSetOf<String>()
            conn.createStatement().use { st ->
                st.executeQuery("PRAGMA index_list(todos)").use { rs ->
                    while (rs.next()) indexes += rs.getString("name")
                }
            }
            assertTrue("dueAt index must exist", "index_todos_dueAt" in indexes)
            assertTrue("completed index must exist", "index_todos_completed" in indexes)
        }
    }

    @Test
    fun migrated_table_accepts_todo_with_and_without_due_date() {
        openInMemory().use { conn ->
            MIGRATION_11_12_STATEMENTS.forEach { sql ->
                conn.createStatement().use { it.execute(sql) }
            }
            conn.createStatement().use { st ->
                st.executeUpdate(
                    "INSERT INTO todos (title, note, dueAt, completed, createdAt, updatedAt) " +
                        "VALUES ('交作业', '第三章', 1000, 0, 100, 100)"
                )
                st.executeUpdate(
                    "INSERT INTO todos (title, note, dueAt, completed, createdAt, updatedAt) " +
                        "VALUES ('买书', '', NULL, 1, 200, 300)"
                )
                st.executeQuery(
                    "SELECT title, dueAt, completed FROM todos ORDER BY id"
                ).use { rs ->
                    assertTrue(rs.next())
                    assertEquals("交作业", rs.getString("title"))
                    assertEquals(1000L, rs.getLong("dueAt"))
                    assertEquals(0, rs.getInt("completed"))
                    assertTrue(rs.next())
                    assertEquals("买书", rs.getString("title"))
                    rs.getLong("dueAt")
                    assertTrue("dueAt must stay NULL", rs.wasNull())
                    assertEquals(1, rs.getInt("completed"))
                }
            }
        }
    }

    @Test
    fun migration_12_13_adds_course_name_with_empty_default() {
        openInMemory().use { conn ->
            MIGRATION_11_12_STATEMENTS.forEach { sql ->
                conn.createStatement().use { it.execute(sql) }
            }
            conn.createStatement().use { st ->
                st.executeUpdate(
                    "INSERT INTO todos (title, note, dueAt, completed, createdAt, updatedAt) " +
                        "VALUES ('旧待办', '', NULL, 0, 1, 1)"
                )
            }
            MIGRATION_12_13_STATEMENTS.forEach { sql ->
                conn.createStatement().use { it.execute(sql) }
            }
            val columns = mutableMapOf<String, Pair<String, Int>>()
            conn.createStatement().use { st ->
                st.executeQuery("PRAGMA table_info(todos)").use { rs ->
                    while (rs.next()) {
                        columns[rs.getString("name")] = rs.getString("type") to rs.getInt("notnull")
                    }
                }
            }
            assertEquals("TEXT", columns["courseName"]?.first)
            assertEquals(1, columns["courseName"]?.second)
            conn.createStatement().use { st ->
                st.executeQuery("SELECT title, courseName FROM todos ORDER BY id").use { rs ->
                    assertTrue(rs.next())
                    assertEquals("旧待办", rs.getString("title"))
                    assertEquals("", rs.getString("courseName"))
                }
            }
        }
    }

    @Test
    fun migration_is_registered_in_chain() {
        assertTrue(
            "MIGRATION_11_12 must be registered in ALL_MIGRATIONS",
            ALL_MIGRATIONS.any { it.startVersion == 11 && it.endVersion == 12 }
        )
        assertTrue(
            "MIGRATION_12_13 must be registered in ALL_MIGRATIONS",
            ALL_MIGRATIONS.any { it.startVersion == 12 && it.endVersion == 13 }
        )
        assertNotNull(MIGRATION_11_12)
        assertNotNull(MIGRATION_12_13)
        assertNull(
            "待办表不做 destructive migration",
            ALL_MIGRATIONS.firstOrNull { it.endVersion < it.startVersion }
        )
    }
}
