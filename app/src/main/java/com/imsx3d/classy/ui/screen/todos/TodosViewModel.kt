package com.imsx3d.classy.ui.screen.todos

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.imsx3d.classy.SleepyApp
import com.imsx3d.classy.data.entity.TodoEntity
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class TodosViewModel : ViewModel() {

    private val repository = SleepyApp.get().todosRepository

    val todos = repository.todos.stateIn(
        viewModelScope,
        SharingStarted.WhileSubscribed(5_000),
        emptyList(),
    )

    fun save(entity: TodoEntity) {
        viewModelScope.launch { repository.save(entity) }
    }

    fun setCompleted(entity: TodoEntity, completed: Boolean) {
        viewModelScope.launch {
            repository.save(
                entity.copy(
                    completed = completed,
                    updatedAt = System.currentTimeMillis(),
                )
            )
        }
    }

    fun delete(id: Long) {
        viewModelScope.launch { repository.delete(id) }
    }
}
