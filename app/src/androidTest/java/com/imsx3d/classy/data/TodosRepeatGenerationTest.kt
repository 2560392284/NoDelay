package com.imsx3d.classy.data

import androidx.room.Room
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.imsx3d.classy.data.entity.TodoEntity
import com.imsx3d.classy.data.repository.TodosRepository
import com.imsx3d.classy.util.TodoDateUtils
import com.imsx3d.classy.util.TodoRepeatRule
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.time.LocalDate

/** 重复待办完成时的生成与防重 — 内存数据库，覆盖重复回调与取消完成。 */
@RunWith(AndroidJUnit4::class)
class TodosRepeatGenerationTest {

    private lateinit var db: AppDatabase
    private lateinit var repo: TodosRepository
    private val context get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Before
    fun setup() {
        db = Room.inMemoryDatabaseBuilder(context, AppDatabase::class.java).build()
        repo = TodosRepository(db, context)
    }

    @After
    fun cleanup() {
        db.close()
    }

    private fun dailyTodo() = TodoEntity(
        title = "每日任务",
        dueAt = TodoDateUtils.startOfDayMillis(LocalDate.now()),
        createdAt = 1L,
        updatedAt = 1L,
        repeatRule = TodoRepeatRule.DAILY,
    )

    @Test
    fun duplicate_completion_of_repeating_todo_creates_one_next_instance() = runBlocking {
        val id = repo.save(dailyTodo())
        val stale = dailyTodo().copy(id = id)
        // 一次滑动手势可能多次回调，第二次仍携带未完成的旧实体
        repo.setCompleted(stale, true)
        repo.setCompleted(stale, true)

        val all = repo.todos.first()
        val root = all.first { it.id == id }
        val children = all.filter { it.repeatStage == 1 }
        assertEquals(1, children.size)
        assertTrue(root.completed)
        assertTrue(root.repeatSeriesId.isNotBlank())
        assertEquals(root.repeatSeriesId, children.single().repeatSeriesId)
        assertFalse(children.single().completed)
    }

    @Test
    fun cancelling_completion_does_not_assign_series_id() = runBlocking {
        val id = repo.save(dailyTodo())
        val stale = dailyTodo().copy(id = id)
        // 取消完成不应生成系列 ID，也不应创建下一条
        repo.setCompleted(stale, false)

        val all = repo.todos.first()
        val root = all.first { it.id == id }
        assertFalse(root.completed)
        assertEquals("", root.repeatSeriesId)
        assertTrue(all.none { it.repeatStage == 1 })
    }
}
