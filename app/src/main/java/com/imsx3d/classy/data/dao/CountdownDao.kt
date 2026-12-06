package com.imsx3d.classy.data.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import com.imsx3d.classy.data.entity.CountdownEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface CountdownDao {

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(entity: CountdownEntity): Long

    @Update
    suspend fun update(entity: CountdownEntity)

    @Query("DELETE FROM countdowns WHERE id = :id")
    suspend fun deleteById(id: Long)

    @Query("SELECT * FROM countdowns ORDER BY targetDate ASC, id ASC")
    fun observeAll(): Flow<List<CountdownEntity>>
}
