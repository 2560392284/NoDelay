package com.imsx3d.classy.ui.screen.focus

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.imsx3d.classy.R
import com.imsx3d.classy.SleepyApp
import com.imsx3d.classy.data.entity.CourseEntity
import com.imsx3d.classy.data.entity.PomodoroSessionEntity
import com.imsx3d.classy.data.entity.TodoEntity
import com.imsx3d.classy.ui.theme.ClassyLayout
import com.nevoit.glasense.theme.GlasenseTheme
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale

/** 番茄钟三种模式：专注 / 短休 / 长休。时长沿用旧 Web 版的 25 / 5 / 15 分钟。 */
enum class FocusMode(val labelRes: Int, val minutes: Int, val storageKey: String) {
    Focus(R.string.focus_mode_focus, 25, PomodoroSessionEntity.MODE_FOCUS),
    ShortBreak(R.string.focus_mode_short, 5, PomodoroSessionEntity.MODE_SHORT_BREAK),
    LongBreak(R.string.focus_mode_long, 15, PomodoroSessionEntity.MODE_LONG_BREAK),
}

enum class FocusStatus { Idle, Running, Paused, Finished }

/**
 * 本次番茄钟关联对象：只关联待办、只关联课程、或都不关联。
 * 保存标题快照，待办/课程之后被删除也不影响正在进行的这一轮。
 */
data class FocusTarget(
    val todoId: Long? = null,
    val todoTitle: String = "",
    val courseId: Long? = null,
    val courseGroupId: String = "",
    val courseName: String = "",
) {
    val isTodo: Boolean get() = todoId != null
}

data class FocusUiState(
    val mode: FocusMode = FocusMode.Focus,
    val status: FocusStatus = FocusStatus.Idle,
    val totalSec: Int = FocusMode.Focus.minutes * 60,
    val remainingSec: Int = FocusMode.Focus.minutes * 60,
    val target: FocusTarget? = null,
)

data class PomodoroTodayStats(val completedCount: Int = 0, val minutes: Int = 0)

/**
 * Activity 级 ViewModel：计时在 viewModelScope 里走，切到别的 tab 也不会停。
 * 剩余时间按结束时间戳反推，屏幕关闭/后台再回来不会因为少 tick 而漂移。
 * 每轮结束（完成或放弃）写一条 pomodoro_sessions，关联本次选中的待办/课程。
 */
class FocusViewModel : ViewModel() {
    private val repository = SleepyApp.get().pomodoroRepository
    private val _state = MutableStateFlow(FocusUiState())
    val state: StateFlow<FocusUiState> = _state.asStateFlow()
    private var endsAtMillis = 0L
    private var sessionStartedAtMillis = 0L
    private var ticker: Job? = null

    /** 今日专注统计来自会话表；今日没有数据时显示 0 次 / 0 分钟。 */
    val todayStats: StateFlow<PomodoroTodayStats> = repository.sessions
        .map { sessions ->
            val zone = ZoneId.systemDefault()
            val start = LocalDate.now(zone).atStartOfDay(zone).toInstant().toEpochMilli()
            val end = start + 24L * 60L * 60L * 1000L
            val today = sessions.filter {
                it.mode == PomodoroSessionEntity.MODE_FOCUS &&
                    it.completed &&
                    it.startedAt >= start && it.startedAt < end
            }
            PomodoroTodayStats(
                completedCount = today.size,
                minutes = today.sumOf { it.actualMinutes },
            )
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), PomodoroTodayStats())

    /** 只在运行时起 ticker，待机/暂停不空转，省电。 */
    private fun ensureTicker() {
        if (ticker?.isActive == true) return
        ticker = viewModelScope.launch {
            while (isActive && _state.value.status == FocusStatus.Running) {
                delay(200L)
                tick()
            }
        }
    }

    private fun tick() {
        val current = _state.value
        if (current.status != FocusStatus.Running) return
        val remaining = ((endsAtMillis - System.currentTimeMillis() + 999L) / 1000L)
            .toInt()
            .coerceIn(0, current.totalSec)
        if (remaining <= 0) {
            _state.value = current.copy(status = FocusStatus.Finished, remainingSec = 0)
            recordSession(completed = true, interrupted = false)
        } else if (remaining != current.remainingSec) {
            _state.value = current.copy(remainingSec = remaining)
        }
    }

    private fun recordSession(completed: Boolean, interrupted: Boolean) {
        val current = _state.value
        val startedAt = sessionStartedAtMillis
        if (startedAt <= 0L) return
        sessionStartedAtMillis = 0L
        val elapsedSeconds = (current.totalSec - current.remainingSec).coerceAtLeast(0)
        val actualMinutes = if (completed) {
            current.mode.minutes
        } else {
            ((elapsedSeconds + 59) / 60).coerceAtLeast(0)
        }
        val target = current.target
        viewModelScope.launch {
            repository.record(
                PomodoroSessionEntity(
                    todoId = target?.todoId,
                    todoTitle = target?.todoTitle.orEmpty(),
                    courseId = target?.courseId,
                    courseGroupId = target?.courseGroupId.orEmpty(),
                    courseName = target?.courseName.orEmpty(),
                    mode = current.mode.storageKey,
                    plannedMinutes = current.mode.minutes,
                    actualMinutes = actualMinutes,
                    completed = completed,
                    interrupted = interrupted,
                    startedAt = startedAt,
                    endedAt = System.currentTimeMillis(),
                )
            )
        }
    }

    fun selectMode(mode: FocusMode) {
        val current = _state.value
        if (current.status == FocusStatus.Running || current.status == FocusStatus.Paused) return
        val total = mode.minutes * 60
        _state.value = current.copy(
            mode = mode,
            status = FocusStatus.Idle,
            totalSec = total,
            remainingSec = total,
        )
    }

    /** 选择本次要关联的待办/课程；计时进行中不允许更换。 */
    fun setTarget(target: FocusTarget?) {
        val current = _state.value
        if (current.status == FocusStatus.Running || current.status == FocusStatus.Paused) return
        _state.value = current.copy(target = target)
    }

    /** 开始 / 继续 / 完成后再来一轮。 */
    fun startOrResume() {
        val current = _state.value
        if (current.status == FocusStatus.Running) return
        val total = current.mode.minutes * 60
        val remaining = when (current.status) {
            FocusStatus.Finished -> total
            FocusStatus.Idle -> total
            else -> current.remainingSec.coerceAtLeast(1)
        }
        // 继续暂停的一轮时保留原开始时间，只有新开一轮才重置会话起点。
        if (current.status != FocusStatus.Paused) {
            sessionStartedAtMillis = System.currentTimeMillis()
        }
        endsAtMillis = System.currentTimeMillis() + remaining * 1000L
        _state.value = current.copy(
            status = FocusStatus.Running,
            totalSec = total,
            remainingSec = remaining,
        )
        ensureTicker()
    }

    fun pause() {
        if (_state.value.status != FocusStatus.Running) return
        tick()
        val latest = _state.value
        if (latest.status == FocusStatus.Running) {
            _state.value = latest.copy(status = FocusStatus.Paused)
        }
    }

    /** 放弃当前一轮，回到该模式的待机状态；运行中放弃会记一条中断会话。 */
    fun reset() {
        val current = _state.value
        if (current.status == FocusStatus.Running || current.status == FocusStatus.Paused) {
            recordSession(completed = false, interrupted = true)
        }
        val total = current.mode.minutes * 60
        _state.value = current.copy(
            status = FocusStatus.Idle,
            totalSec = total,
            remainingSec = total,
        )
    }
}

@Composable
fun FocusScreen(
    todos: List<TodoEntity> = emptyList(),
    courses: List<CourseEntity> = emptyList(),
    viewModel: FocusViewModel = viewModel(),
) {
    val state by viewModel.state.collectAsState()
    val todayStats by viewModel.todayStats.collectAsState()
    val g = GlasenseTheme.colors
    val navExtra = com.imsx3d.classy.ui.component.LocalNavExtraBottomPadding.current
    val isRunning = state.status == FocusStatus.Running
    val isPaused = state.status == FocusStatus.Paused
    val modeLocked = isRunning || isPaused
    val pendingTodos = todos.filter { !it.completed }
    val courseOptions = courses.filter { it.courseName.isNotBlank() }.distinctBy { it.courseName }
    var showTargetPicker by rememberSaveable { mutableStateOf(false) }

    Box(
        modifier = Modifier.fillMaxSize().background(g.pageBackground),
        contentAlignment = Alignment.TopCenter
    ) {
        LazyColumn(
            modifier = Modifier
                .widthIn(max = ClassyLayout.readingWidth)
                .fillMaxSize(),
            contentPadding = PaddingValues(
                start = 16.dp,
                end = 16.dp,
                top = 8.dp,
                bottom = ClassyLayout.pagePadding + navExtra,
            ),
            verticalArrangement = Arrangement.spacedBy(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            item {
                Column(Modifier.fillMaxWidth().padding(top = 12.dp)) {
                    Text(
                        text = stringResource(R.string.focus_title),
                        style = GlasenseTheme.type.largeTitleEmphasized,
                        color = g.content,
                    )
                    Text(
                        text = stringResource(R.string.focus_subtitle),
                        style = MaterialTheme.typography.bodyMedium,
                        color = g.contentVariant,
                        modifier = Modifier.padding(top = 4.dp),
                    )
                }
            }

            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    FocusMode.entries.forEach { mode ->
                        val selected = state.mode == mode
                        Surface(
                            onClick = { viewModel.selectMode(mode) },
                            enabled = !modeLocked,
                            shape = RoundedCornerShape(percent = 50),
                            color = if (selected) {
                                MaterialTheme.colorScheme.primary
                            } else {
                                MaterialTheme.colorScheme.surfaceContainer
                            },
                            contentColor = if (selected) {
                                MaterialTheme.colorScheme.onPrimary
                            } else {
                                MaterialTheme.colorScheme.onSurfaceVariant
                            },
                            modifier = Modifier
                                .weight(1f)
                                .height(40.dp)
                                .alpha(if (modeLocked) 0.5f else 1f),
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Text(
                                    text = stringResource(
                                        R.string.focus_mode_chip,
                                        stringResource(mode.labelRes),
                                        mode.minutes,
                                    ),
                                    style = MaterialTheme.typography.labelLarge,
                                    maxLines = 1,
                                )
                            }
                        }
                    }
                }
            }

            item {
                FocusTargetCard(
                    target = state.target,
                    enabled = !modeLocked,
                    onClick = { showTargetPicker = true },
                )
            }

            item {
                TimerRing(state = state)
            }

            item {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = when (state.status) {
                            FocusStatus.Idle -> stringResource(R.string.focus_status_idle)
                            FocusStatus.Running -> stringResource(
                                if (state.mode == FocusMode.Focus) R.string.focus_status_running
                                else R.string.focus_status_break
                            )
                            FocusStatus.Paused -> stringResource(R.string.focus_status_paused)
                            FocusStatus.Finished -> stringResource(R.string.focus_status_finished)
                        },
                        style = MaterialTheme.typography.bodyMedium,
                        color = g.contentVariant,
                    )
                    if (state.status == FocusStatus.Finished) {
                        Text(
                            text = stringResource(
                                if (state.mode == FocusMode.Focus) R.string.focus_finished_focus
                                else R.string.focus_finished_break
                            ),
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.padding(top = 4.dp),
                        )
                    }
                }
            }

            item {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (isRunning || isPaused) {
                        OutlinedButton(onClick = { viewModel.reset() }) {
                            Text(stringResource(R.string.focus_abandon))
                        }
                    }
                    Button(
                        onClick = {
                            when (state.status) {
                                FocusStatus.Running -> viewModel.pause()
                                else -> viewModel.startOrResume()
                            }
                        }
                    ) {
                        Text(
                            stringResource(
                                when (state.status) {
                                    FocusStatus.Idle -> R.string.focus_start
                                    FocusStatus.Running -> R.string.focus_pause
                                    FocusStatus.Paused -> R.string.focus_resume
                                    FocusStatus.Finished -> R.string.focus_start_again
                                }
                            )
                        )
                    }
                }
            }

            item {
                Text(
                    text = stringResource(
                        R.string.focus_today_stats,
                        todayStats.completedCount,
                        todayStats.minutes,
                    ),
                    style = MaterialTheme.typography.bodySmall,
                    color = g.contentVariant,
                )
            }
        }
    }

    if (showTargetPicker) {
        FocusTargetPicker(
            todos = pendingTodos,
            courses = courseOptions,
            current = state.target,
            onSelectTodo = { todo ->
                val course = courseOptions.firstOrNull {
                    it.groupId == todo.courseGroupId && it.tableId == todo.courseTableId
                } ?: courseOptions.firstOrNull { it.courseName == todo.courseName }
                viewModel.setTarget(
                    FocusTarget(
                        todoId = todo.id,
                        todoTitle = todo.title,
                        courseId = course?.id,
                        courseGroupId = course?.groupId ?: todo.courseGroupId,
                        courseName = course?.courseName ?: todo.courseName,
                    )
                )
                showTargetPicker = false
            },
            onSelectCourse = { course ->
                viewModel.setTarget(
                    FocusTarget(
                        courseId = course.id,
                        courseGroupId = course.groupId,
                        courseName = course.courseName,
                    )
                )
                showTargetPicker = false
            },
            onClear = {
                viewModel.setTarget(null)
                showTargetPicker = false
            },
            onDismiss = { showTargetPicker = false },
        )
    }
}

@Composable
private fun FocusTargetCard(
    target: FocusTarget?,
    enabled: Boolean,
    onClick: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    Surface(
        onClick = onClick,
        enabled = enabled,
        shape = RoundedCornerShape(14.dp),
        color = colors.surfaceContainer,
        modifier = Modifier.fillMaxWidth().alpha(if (enabled) 1f else 0.6f),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Column(Modifier.weight(1f)) {
                Text(
                    text = when {
                        target?.isTodo == true -> stringResource(
                            R.string.focus_target_todo_prefix,
                            target.todoTitle,
                        )
                        target != null -> stringResource(
                            R.string.focus_target_course_prefix,
                            target.courseName,
                        )
                        else -> stringResource(R.string.focus_target_none)
                    },
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                if (target?.isTodo == true && target.courseName.isNotBlank()) {
                    Text(
                        text = target.courseName,
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            Text(
                text = stringResource(
                    if (target == null) R.string.focus_target_add else R.string.focus_target_change
                ),
                style = MaterialTheme.typography.labelLarge,
                color = colors.primary,
            )
        }
    }
}

@Composable
private fun FocusTargetPicker(
    todos: List<TodoEntity>,
    courses: List<CourseEntity>,
    current: FocusTarget?,
    onSelectTodo: (TodoEntity) -> Unit,
    onSelectCourse: (CourseEntity) -> Unit,
    onClear: () -> Unit,
    onDismiss: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.focus_target_picker_title)) },
        text = {
            Column(Modifier.heightIn(max = 420.dp).verticalScroll(rememberScrollState())) {
                PickerRow(
                    text = stringResource(R.string.focus_target_clear),
                    subtitle = null,
                    selected = current == null,
                    onClick = onClear,
                )
                if (todos.isNotEmpty()) {
                    Text(
                        text = stringResource(R.string.focus_target_todos_section),
                        style = MaterialTheme.typography.labelMedium,
                        color = colors.onSurfaceVariant,
                        modifier = Modifier.padding(top = 12.dp, bottom = 4.dp),
                    )
                    todos.forEach { todo ->
                        PickerRow(
                            text = todo.title,
                            subtitle = todo.courseName.takeIf { it.isNotBlank() },
                            selected = current?.todoId == todo.id,
                            onClick = { onSelectTodo(todo) },
                        )
                    }
                }
                if (courses.isNotEmpty()) {
                    Text(
                        text = stringResource(R.string.focus_target_courses_section),
                        style = MaterialTheme.typography.labelMedium,
                        color = colors.onSurfaceVariant,
                        modifier = Modifier.padding(top = 12.dp, bottom = 4.dp),
                    )
                    courses.forEach { course ->
                        PickerRow(
                            text = course.courseName,
                            subtitle = course.teacher.takeIf { it.isNotBlank() },
                            selected = current?.todoId == null && current?.courseId == course.id,
                            onClick = { onSelectCourse(course) },
                        )
                    }
                }
                if (todos.isEmpty() && courses.isEmpty()) {
                    Text(
                        text = stringResource(R.string.focus_target_empty),
                        style = MaterialTheme.typography.bodyMedium,
                        color = colors.onSurfaceVariant,
                        modifier = Modifier.padding(vertical = 12.dp),
                    )
                }
            }
        },
        confirmButton = {},
        dismissButton = {
            TextButton(onClick = onDismiss) { Text(stringResource(R.string.cancel)) }
        },
    )
}

@Composable
private fun PickerRow(
    text: String,
    subtitle: String?,
    selected: Boolean,
    onClick: () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(
                text = text,
                style = MaterialTheme.typography.bodyMedium,
                color = colors.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (!subtitle.isNullOrBlank()) {
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        if (selected) {
            Icon(
                imageVector = Icons.Outlined.Check,
                contentDescription = null,
                tint = colors.primary,
                modifier = Modifier.size(18.dp),
            )
        }
    }
}

/** 剩余时间圆环：待机满环，随时间收缩；中间是倒计时与当前模式。 */
@Composable
private fun TimerRing(state: FocusUiState) {
    val colors = MaterialTheme.colorScheme
    val ringColor = when (state.mode) {
        FocusMode.Focus -> colors.primary
        FocusMode.ShortBreak -> colors.tertiary
        FocusMode.LongBreak -> colors.secondary
    }
    val progress = if (state.totalSec > 0) {
        state.remainingSec.toFloat() / state.totalSec
    } else 1f
    val minutes = state.remainingSec / 60
    val seconds = state.remainingSec % 60
    val timeText = String.format(Locale.ROOT, "%02d:%02d", minutes, seconds)

    Box(modifier = Modifier.size(240.dp), contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize()) {
            val strokeWidth = 8.dp.toPx()
            val inset = strokeWidth / 2f
            val arcSize = Size(size.width - strokeWidth, size.height - strokeWidth)
            drawArc(
                color = colors.surfaceContainerHighest,
                startAngle = 0f,
                sweepAngle = 360f,
                useCenter = false,
                topLeft = Offset(inset, inset),
                size = arcSize,
                style = Stroke(width = strokeWidth, cap = StrokeCap.Round),
            )
            if (progress > 0.001f) {
                drawArc(
                    color = ringColor,
                    startAngle = -90f,
                    sweepAngle = 360f * progress,
                    useCenter = false,
                    topLeft = Offset(inset, inset),
                    size = arcSize,
                    style = Stroke(width = strokeWidth, cap = StrokeCap.Round),
                )
            }
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                text = timeText,
                style = MaterialTheme.typography.displayMedium.copy(
                    fontWeight = FontWeight.Light,
                    fontFeatureSettings = "tnum",
                ),
                color = ringColor,
            )
            Text(
                text = stringResource(state.mode.labelRes),
                style = MaterialTheme.typography.labelMedium,
                color = colors.onSurfaceVariant,
                modifier = Modifier.padding(top = 4.dp),
            )
        }
    }
}
