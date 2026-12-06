package com.imsx3d.classy.data.repository

import com.imsx3d.classy.data.AppDatabase
import com.imsx3d.classy.data.entity.CountdownEntity
import com.imsx3d.classy.data.entity.ExamEntity
import kotlinx.coroutines.flow.Flow

/** 倒数日与考试安排的本地仓库。 */
class EventsRepository(private val db: AppDatabase) {

    private val countdownDao = db.countdownDao()
    private val examDao = db.examDao()

    val countdowns: Flow<List<CountdownEntity>> = countdownDao.observeAll()
    val exams: Flow<List<ExamEntity>> = examDao.observeAll()

    suspend fun saveCountdown(entity: CountdownEntity): Long {
        return if (entity.id == 0L) countdownDao.insert(entity)
        else {
            countdownDao.update(entity)
            entity.id
        }
    }

    suspend fun deleteCountdown(id: Long) = countdownDao.deleteById(id)

    suspend fun saveExam(entity: ExamEntity): Long {
        return if (entity.id == 0L) examDao.insert(entity)
        else {
            examDao.update(entity)
            entity.id
        }
    }

    suspend fun deleteExam(id: Long) = examDao.deleteById(id)
}
