package com.imsx3d.classy.ui.screen.events

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.imsx3d.classy.SleepyApp
import com.imsx3d.classy.data.entity.CountdownEntity
import com.imsx3d.classy.data.entity.ExamEntity
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class EventsViewModel : ViewModel() {

    private val repository = SleepyApp.get().eventsRepository

    val countdowns = repository.countdowns.stateIn(
        viewModelScope,
        SharingStarted.WhileSubscribed(5_000),
        emptyList(),
    )

    val exams = repository.exams.stateIn(
        viewModelScope,
        SharingStarted.WhileSubscribed(5_000),
        emptyList(),
    )

    fun saveCountdown(entity: CountdownEntity) {
        viewModelScope.launch { repository.saveCountdown(entity) }
    }

    fun deleteCountdown(id: Long) {
        viewModelScope.launch { repository.deleteCountdown(id) }
    }

    fun saveExam(entity: ExamEntity) {
        viewModelScope.launch { repository.saveExam(entity) }
    }

    fun deleteExam(id: Long) {
        viewModelScope.launch { repository.deleteExam(id) }
    }
}
