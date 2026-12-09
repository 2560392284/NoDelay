package com.imsx3d.classy.data.repository

import android.content.Context
import androidx.room.withTransaction
import com.imsx3d.classy.data.AppDatabase
import com.imsx3d.classy.data.entity.TodoEntity
import com.imsx3d.classy.util.AppPrefs
import com.imsx3d.classy.util.HolidayManager
import com.imsx3d.classy.util.HolidayRangeOps
import com.imsx3d.classy.util.TodoDateUtils
import com.imsx3d.classy.util.TodoRepeatRule
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.withContext
import java.time.LocalDate
import java.util.UUID

class TodosRepository(
    private val db: AppDatabase,
    private val context: Context,
) {

    private val todoDao = db.todoDao()

    val todos: Flow<List<TodoEntity>> = todoDao.observeAll()

    suspend fun save(entity: TodoEntity): Long {
        return if (entity.id == 0L) todoDao.insert(entity)
        else {
            todoDao.update(entity)
            entity.id
        }
    }

    /**
     * 勾选完成/取消完成。
     *
     * 从未完成变为完成、且带重复规则时, 按规则自动生成下一条实例;
     * 同系列同阶段已有记录时不再重复生成(防重复点击与并发)。
     * 取消完成只同步状态, 不生成系列 ID, 也不创建下一条。
     */
    suspend fun setCompleted(entity: TodoEntity, completed: Boolean) = withContext(Dispatchers.IO) {
        // 取消完成或对已完成项重复触发: 只更新状态, 避免给未完成的待办写入新生成的系列 ID
        if (!completed || entity.completed) {
            todoDao.update(
                entity.copy(
                    completed = completed,
                    updatedAt = System.currentTimeMillis(),
                )
            )
            return@withContext
        }
        // 滑动/勾选可能在一次手势里回调多次: 事务内更新并在重复回调时命中去重
        db.withTransaction {
            val now = System.currentTimeMillis()
            // 用待办 id 生成稳定的系列 ID — 并发重复回调会得到同一个值, 不会各自生成 UUID 绕过防重
            val seriesId = entity.repeatSeriesId.ifBlank {
                if (TodoRepeatRule.isRepeating(entity.repeatRule)) {
                    if (entity.id == 0L) UUID.randomUUID().toString() else "series-${entity.id}"
                } else {
                    ""
                }
            }
            todoDao.update(
                entity.copy(
                    completed = true,
                    repeatSeriesId = seriesId,
                    updatedAt = now,
                )
            )
            if (!TodoRepeatRule.isRepeating(entity.repeatRule)) return@withTransaction
            val stage = entity.repeatStage
            if (!TodoRepeatRule.hasNextStage(entity.repeatRule, stage)) return@withTransaction
            if (todoDao.countSeriesStage(seriesId, stage + 1) > 0) return@withTransaction

            val planned = TodoDateUtils.dueDate(entity) ?: LocalDate.now()
            val today = LocalDate.now()
            val followUp = AppPrefs.isTodoRepeatFollowUp(context)
            val (holidays, workdays) = holidaySets(
                TodoRepeatRule.holidayYears(planned, today, followUp)
            )
            val next = TodoRepeatRule.nextDate(
                rule = entity.repeatRule,
                stage = stage,
                plannedDate = planned,
                today = today,
                followUpFromToday = followUp,
                holidays = holidays,
                workdays = workdays,
            ) ?: return@withTransaction

            todoDao.insert(
                entity.copy(
                    id = 0L,
                    dueAt = TodoDateUtils.startOfDayMillis(next),
                    completed = false,
                    createdAt = now,
                    updatedAt = now,
                    repeatSeriesId = seriesId,
                    repeatStage = stage + 1,
                )
            )
        }
    }

    suspend fun delete(id: Long) = todoDao.deleteById(id)

    /** 法定工作日判定所需的数据 — 本地缓存优先, 缺失时用内置离线数据, 不触发网络请求。 */
    private fun holidaySets(years: IntRange): Pair<Set<LocalDate>, Set<LocalDate>> {
        val entries = years.flatMap { HolidayManager.localYearEntries(context, it) }
        val merged = HolidayRangeOps.mergeSegments(entries, AppPrefs.getHolidayRanges(context))
        return HolidayRangeOps.toSets(merged.active)
    }
}
