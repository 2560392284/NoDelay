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
    fun migration_13_14_creates_pomodoro_sessions_table() {
        openInMemory().use { conn ->
            MIGRATION_13_14_STATEMENTS.forEach { sql ->
                conn.createStatement().use { it.execute(sql) }
            }
            val columns = mutableMapOf<String, Pair<String, Int>>()
            conn.createStatement().use { st ->
                st.executeQuery("PRAGMA table_info(pomodoro_sessions)").use { rs ->
                    while (rs.next()) {
                        columns[rs.getString("name")] = rs.getString("type") to rs.getInt("notnull")
                    }
                }
            }
            assertEquals("INTEGER", columns["id"]?.first)
            assertEquals("INTEGER", columns["todoId"]?.first)
            assertEquals(0, columns["todoId"]?.second)
            assertEquals("TEXT", columns["todoTitle"]?.first)
            assertEquals(1, columns["todoTitle"]?.second)
            assertEquals("INTEGER", columns["courseId"]?.first)
            assertEquals(0, columns["courseId"]?.second)
            assertEquals("TEXT", columns["courseName"]?.first)
            assertEquals("TEXT", columns["mode"]?.first)
            assertEquals("INTEGER", columns["plannedMinutes"]?.first)
            assertEquals("INTEGER", columns["actualMinutes"]?.first)
            assertEquals("INTEGER", columns["completed"]?.first)
            assertEquals("INTEGER", columns["interrupted"]?.first)
            assertEquals("INTEGER", columns["startedAt"]?.first)
            assertEquals("INTEGER", columns["endedAt"]?.first)

            val indexes = mutableSetOf<String>()
            conn.createStatement().use { st ->
                st.executeQuery("PRAGMA index_list(pomodoro_sessions)").use { rs ->
                    while (rs.next()) indexes += rs.getString("name")
                }
            }
            assertTrue("startedAt index must exist", "index_pomodoro_sessions_startedAt" in indexes)
            assertTrue("todoId index must exist", "index_pomodoro_sessions_todoId" in indexes)
            assertTrue("courseId index must exist", "index_pomodoro_sessions_courseId" in indexes)
        }
    }

    @Test
    fun migrated_pomodoro_sessions_accept_linked_and_unlinked_rows() {
        openInMemory().use { conn ->
            MIGRATION_13_14_STATEMENTS.forEach { sql ->
                conn.createStatement().use { it.execute(sql) }
            }
            conn.createStatement().use { st ->
                st.executeUpdate(
                    "INSERT INTO pomodoro_sessions (todoId, todoTitle, courseId, courseName, mode, " +
                        "plannedMinutes, actualMinutes, completed, interrupted, startedAt, endedAt) " +
                        "VALUES (1, '交作业', 2, '高等数学', 'focus', 25, 25, 1, 0, 1000, 2500)"
                )
                st.executeUpdate(
                    "INSERT INTO pomodoro_sessions (todoId, todoTitle, courseId, courseName, mode, " +
                        "plannedMinutes, actualMinutes, completed, interrupted, startedAt, endedAt) " +
                        "VALUES (NULL, '', NULL, '', 'shortBreak', 5, 3, 0, 1, 2000, 3800)"
                )
                st.executeQuery(
                    "SELECT todoId, courseName, mode, completed, interrupted FROM pomodoro_sessions ORDER BY id"
                ).use { rs ->
                    assertTrue(rs.next())
                    assertEquals(1L, rs.getLong("todoId"))
                    assertEquals("高等数学", rs.getString("courseName"))
                    assertEquals("focus", rs.getString("mode"))
                    assertEquals(1, rs.getInt("completed"))
                    assertEquals(0, rs.getInt("interrupted"))
                    assertTrue(rs.next())
                    rs.getLong("todoId")
                    assertTrue("todoId must stay NULL", rs.wasNull())
                    assertEquals("", rs.getString("courseName"))
                    assertEquals("shortBreak", rs.getString("mode"))
                    assertEquals(0, rs.getInt("completed"))
                    assertEquals(1, rs.getInt("interrupted"))
                }
            }
        }
    }

    @Test
    fun migration_14_15_adds_course_group_and_backfills_from_default_table() {
        openInMemory().use { conn ->
            conn.createStatement().use { st ->
                st.execute(
                    "CREATE TABLE time_tables (id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, isDefault INTEGER NOT NULL)"
                )
                st.execute(
                    "CREATE TABLE courses (id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, groupId TEXT NOT NULL, tableId INTEGER NOT NULL, courseName TEXT NOT NULL)"
                )
                st.execute(
                    "CREATE TABLE todos (id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, title TEXT NOT NULL, note TEXT NOT NULL, dueAt INTEGER, completed INTEGER NOT NULL, createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL, courseName TEXT NOT NULL DEFAULT '')"
                )
                st.execute(
                    "CREATE TABLE pomodoro_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, todoId INTEGER, todoTitle TEXT NOT NULL, courseId INTEGER, courseName TEXT NOT NULL, mode TEXT NOT NULL, plannedMinutes INTEGER NOT NULL, actualMinutes INTEGER NOT NULL, completed INTEGER NOT NULL, interrupted INTEGER NOT NULL, startedAt INTEGER NOT NULL, endedAt INTEGER)"
                )
                st.executeUpdate("INSERT INTO time_tables (id, isDefault) VALUES (1, 1)")
                st.executeUpdate(
                    "INSERT INTO courses (groupId, tableId, courseName) VALUES ('g1', 1, '高数')"
                )
                st.executeUpdate(
                    "INSERT INTO todos (title, note, completed, createdAt, updatedAt, courseName) " +
                        "VALUES ('作业', '', 0, 1, 1, '高数')"
                )
                st.executeUpdate(
                    "INSERT INTO todos (title, note, completed, createdAt, updatedAt, courseName) " +
                        "VALUES ('杂事', '', 0, 2, 2, '')"
                )
            }
            MIGRATION_14_15_STATEMENTS.forEach { sql ->
                conn.createStatement().use { it.execute(sql) }
            }

            val todoColumns = mutableMapOf<String, String>()
            conn.createStatement().use { st ->
                st.executeQuery("PRAGMA table_info(todos)").use { rs ->
                    while (rs.next()) todoColumns[rs.getString("name")] = rs.getString("type")
                }
            }
            assertEquals("TEXT", todoColumns["courseGroupId"])
            assertEquals("INTEGER", todoColumns["courseTableId"])

            val sessionColumns = mutableMapOf<String, String>()
            conn.createStatement().use { st ->
                st.executeQuery("PRAGMA table_info(pomodoro_sessions)").use { rs ->
                    while (rs.next()) sessionColumns[rs.getString("name")] = rs.getString("type")
                }
            }
            assertEquals("TEXT", sessionColumns["courseGroupId"])

            conn.createStatement().use { st ->
                st.executeQuery(
                    "SELECT title, courseName, courseGroupId, courseTableId FROM todos ORDER BY id"
                ).use { rs ->
                    assertTrue(rs.next())
                    assertEquals("作业", rs.getString("title"))
                    assertEquals("g1", rs.getString("courseGroupId"))
                    assertEquals(1L, rs.getLong("courseTableId"))
                    assertTrue(rs.next())
                    assertEquals("杂事", rs.getString("title"))
                    assertEquals("", rs.getString("courseGroupId"))
                    rs.getLong("courseTableId")
                    assertTrue("无课程待办的 courseTableId 必须保持 NULL", rs.wasNull())
                }
            }
        }
    }

    @Test
    fun migration_16_17_adds_repeat_quadrant_and_tag_columns_with_defaults() {
        openInMemory().use { conn ->
            MIGRATION_11_12_STATEMENTS.forEach { sql ->
                conn.createStatement().use { it.execute(sql) }
            }
            conn.createStatement().use { st ->
                st.executeUpdate(
                    "INSERT INTO todos (title, note, dueAt, completed, createdAt, updatedAt) " +
                        "VALUES ('旧待办', '', 1000, 0, 1, 1)"
                )
            }
            MIGRATION_16_17_STATEMENTS.forEach { sql ->
                conn.createStatement().use { it.execute(sql) }
            }
            val columns = mutableMapOf<String, Pair<String, Int>>()
            conn.createStatement().use { st ->
                st.executeQuery("PRAGMA table_info(todos)").use { rs ->
                    while (rs.next()) {
                        columns[rs.getString("name")] =
                            rs.getString("type") to rs.getInt("notnull")
                    }
                }
            }
            assertEquals("TEXT", columns["repeatRule"]?.first)
            assertEquals(1, columns["repeatRule"]?.second)
            assertEquals("TEXT", columns["repeatSeriesId"]?.first)
            assertEquals("INTEGER", columns["repeatStage"]?.first)
            assertEquals("INTEGER", columns["quadrant"]?.first)
            assertEquals("TEXT", columns["tag"]?.first)

            conn.createStatement().use { st ->
                st.executeQuery(
                    "SELECT title, repeatRule, repeatSeriesId, repeatStage, quadrant, tag FROM todos"
                ).use { rs ->
                    assertTrue(rs.next())
                    assertEquals("旧待办", rs.getString("title"))
                    assertEquals("", rs.getString("repeatRule"))
                    assertEquals("", rs.getString("repeatSeriesId"))
                    assertEquals(0, rs.getInt("repeatStage"))
                    assertEquals(0, rs.getInt("quadrant"))
                    assertEquals("", rs.getString("tag"))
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
        assertTrue(
            "MIGRATION_13_14 must be registered in ALL_MIGRATIONS",
            ALL_MIGRATIONS.any { it.startVersion == 13 && it.endVersion == 14 }
        )
        assertTrue(
            "MIGRATION_14_15 must be registered in ALL_MIGRATIONS",
            ALL_MIGRATIONS.any { it.startVersion == 14 && it.endVersion == 15 }
        )
        assertTrue(
            "MIGRATION_15_16 must be registered in ALL_MIGRATIONS",
            ALL_MIGRATIONS.any { it.startVersion == 15 && it.endVersion == 16 }
        )
        assertTrue(
            "MIGRATION_16_17 must be registered in ALL_MIGRATIONS",
            ALL_MIGRATIONS.any { it.startVersion == 16 && it.endVersion == 17 }
        )
        assertNotNull(MIGRATION_11_12)
        assertNotNull(MIGRATION_12_13)
        assertNotNull(MIGRATION_13_14)
        assertNotNull(MIGRATION_14_15)
        assertNotNull(MIGRATION_15_16)
        assertNotNull(MIGRATION_16_17)
        assertNull(
            "待办表不做 destructive migration",
            ALL_MIGRATIONS.firstOrNull { it.endVersion < it.startVersion }
        )
    }
}
