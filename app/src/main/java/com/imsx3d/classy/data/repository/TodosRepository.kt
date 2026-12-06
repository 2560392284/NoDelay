package com.imsx3d.classy.data.repository

import com.imsx3d.classy.data.AppDatabase
import com.imsx3d.classy.data.entity.TodoEntity
import kotlinx.coroutines.flow.Flow

class TodosRepository(private val db: AppDatabase) {

    private val todoDao = db.todoDao()

    val todos: Flow<List<TodoEntity>> = todoDao.observeAll()

    suspend fun save(entity: TodoEntity): Long {
        return if (entity.id == 0L) todoDao.insert(entity)
        else {
            todoDao.update(entity)
            entity.id
        }
    }

    suspend fun delete(id: Long) = todoDao.deleteById(id)
}
