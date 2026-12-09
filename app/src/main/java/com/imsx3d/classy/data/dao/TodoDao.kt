package com.imsx3d.classy.data.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import com.imsx3d.classy.data.entity.TodoEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface TodoDao {

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(entity: TodoEntity): Long

    @Update
    suspend fun update(entity: TodoEntity)

    @Query("DELETE FROM todos WHERE id = :id")
    suspend fun deleteById(id: Long)

    @Query("SELECT * FROM todos ORDER BY completed ASC, dueAt ASC, createdAt DESC")
    fun observeAll(): Flow<List<TodoEntity>>

    /** 同系列同阶段的实例数 — 重复待办生成下一条前用来防重。 */
    @Query("SELECT COUNT(*) FROM todos WHERE repeatSeriesId = :seriesId AND repeatStage = :stage")
    suspend fun countSeriesStage(seriesId: String, stage: Int): Int
}
