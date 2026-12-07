package com.imsx3d.classy.data.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query
import com.imsx3d.classy.data.entity.PomodoroSessionEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface PomodoroDao {

    @Insert
    suspend fun insert(entity: PomodoroSessionEntity): Long

    @Query("SELECT * FROM pomodoro_sessions ORDER BY startedAt DESC")
    fun observeAll(): Flow<List<PomodoroSessionEntity>>
}
