package com.imsx3d.classy.data.repository

import com.imsx3d.classy.data.AppDatabase
import com.imsx3d.classy.data.entity.PomodoroSessionEntity
import kotlinx.coroutines.flow.Flow

class PomodoroRepository(db: AppDatabase) {

    private val dao = db.pomodoroDao()

    val sessions: Flow<List<PomodoroSessionEntity>> = dao.observeAll()

    suspend fun record(entity: PomodoroSessionEntity): Long = dao.insert(entity)
}
