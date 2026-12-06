package com.imsx3d.classy.ui.screen.todos

import android.content.res.Configuration
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.imsx3d.classy.R
import com.imsx3d.classy.data.entity.TodoEntity
import com.imsx3d.classy.ui.component.DatePickerField
import com.imsx3d.classy.ui.component.GlasenseButton
import com.imsx3d.classy.ui.component.SectionHeader
import com.imsx3d.classy.ui.component.SettingsGroupCard
import com.imsx3d.classy.ui.component.SettingsGroupRow
import com.imsx3d.classy.ui.component.SettingsRowDivider
import com.imsx3d.classy.ui.component.SettingsScaffold
import com.imsx3d.classy.ui.nav.TaskActivityTransitions
import com.imsx3d.classy.ui.theme.SleepyThemeProvider
import com.imsx3d.classy.util.AppPrefs
import com.imsx3d.classy.util.TodoDateUtils
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

/** 本地待办管理页。 */
class TodosActivity : ComponentActivity() {

    companion object {
        /** 从课程详情进入时携带课程名，自动打开新建弹窗并预填。 */
        const val EXTRA_COURSE_NAME = "extra_course_name"

        /** 长按快捷方式「新建待办」进入时直接打开新建弹窗。 */
        const val EXTRA_NEW_TODO = "extra_new_todo"
    }

    private val uiNightModeState =
        androidx.compose.runtime.mutableStateOf(Configuration.UI_MODE_NIGHT_UNDEFINED)

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        uiNightModeState.value = newConfig.uiMode and Configuration.UI_MODE_NIGHT_MASK
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        TaskActivityTransitions.install(this)
        uiNightModeState.value =
            resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        enableEdgeToEdge()
        setContent {
            val systemDark = uiNightModeState.value == Configuration.UI_MODE_NIGHT_YES
            val dark = remember(systemDark) {
                AppPrefs.isDarkMode(this@TodosActivity, systemDark)
            }
            val themeKey by AppPrefs.themeKeyFlow(this@TodosActivity)
                .collectAsState(initial = AppPrefs.getThemeKey(this@TodosActivity))
            SleepyThemeProvider(darkTheme = dark, themeKey = themeKey) {
                TodosScreen(
                    onBack = { finish() },
                    prefillCourse = intent.getStringExtra(EXTRA_COURSE_NAME).orEmpty(),
                    startNewTodo = intent.getBooleanExtra(EXTRA_NEW_TODO, false),
                )
            }
        }
    }
}

@Composable
private fun TodosScreen(
    onBack: () -> Unit,
    prefillCourse: String = "",
    startNewTodo: Boolean = false,
    viewModel: TodosViewModel = viewModel(),
) {
    val todos by viewModel.todos.collectAsState()
    var showEditor by remember { mutableStateOf(prefillCourse.isNotBlank() || startNewTodo) }
    var editing by remember { mutableStateOf<TodoEntity?>(null) }
    var editorCourse by remember { mutableStateOf(prefillCourse) }
    var editorTitle by remember {
        mutableStateOf(if (prefillCourse.isBlank()) "" else "$prefillCourse 作业")
    }
    val today = LocalDate.now()

    val todayItems = todos.filter {
        TodoDateUtils.isToday(it, today) || TodoDateUtils.isOverdue(it, today)
    }
    val upcomingItems = todos.filter { TodoDateUtils.isUpcoming(it, today) }
    val undatedItems = todos.filter { TodoDateUtils.isUndated(it) }
    val completedItems = todos.filter { it.completed }

    fun openEditor(todo: TodoEntity?) {
        editing = todo
        editorCourse = todo?.courseName.orEmpty()
        editorTitle = ""
        showEditor = true
    }

    SettingsScaffold(
        title = stringResource(R.string.todos_title),
        onBack = onBack,
    ) {
        if (todos.isEmpty()) {
            item {
                SettingsGroupCard {
                    SettingsGroupRow(
                        title = stringResource(R.string.todos_empty),
                        subtitle = stringResource(R.string.todos_empty_hint),
                    )
                }
            }
        } else {
            if (todayItems.isNotEmpty()) {
                item { SectionHeader(title = stringResource(R.string.todos_today_section), topSpacing = 0.dp) }
                item { TodoGroup(todayItems, today, viewModel, onEdit = { openEditor(it) }) }
            }
            if (upcomingItems.isNotEmpty()) {
                item { SectionHeader(title = stringResource(R.string.todos_upcoming_section), topSpacing = 12.dp) }
                item { TodoGroup(upcomingItems, today, viewModel, onEdit = { openEditor(it) }) }
            }
            if (undatedItems.isNotEmpty()) {
                item { SectionHeader(title = stringResource(R.string.todos_undated_section), topSpacing = 12.dp) }
                item { TodoGroup(undatedItems, today, viewModel, onEdit = { openEditor(it) }) }
            }
            if (completedItems.isNotEmpty()) {
                item { SectionHeader(title = stringResource(R.string.todos_completed_section), topSpacing = 12.dp) }
                item { TodoGroup(completedItems, today, viewModel, onEdit = { openEditor(it) }) }
            }
        }
        item {
            GlasenseButton(
                text = stringResource(R.string.todos_add),
                onClick = { openEditor(null) },
            )
        }
    }

    if (showEditor) {
        TodoEditorDialog(
            initial = editing,
            initialCourseName = editorCourse,
            initialTitle = editorTitle,
            onDismiss = { showEditor = false },
            onSave = {
                viewModel.save(it)
                showEditor = false
            },
            onDelete = {
                viewModel.delete(it.id)
                showEditor = false
            },
        )
    }
}

@Composable
private fun TodoGroup(
    items: List<TodoEntity>,
    today: LocalDate,
    viewModel: TodosViewModel,
    onEdit: (TodoEntity) -> Unit,
) {
    SettingsGroupCard {
        items.forEachIndexed { index, todo ->
            SettingsGroupRow(
                title = todo.title,
                subtitle = todoSubtitle(todo, today),
                subtitleColor = if (TodoDateUtils.isOverdue(todo, today)) {
                    MaterialTheme.colorScheme.error
                } else {
                    MaterialTheme.colorScheme.onSurfaceVariant
                },
                onClick = { onEdit(todo) },
                leading = {
                    Checkbox(
                        checked = todo.completed,
                        onCheckedChange = { viewModel.setCompleted(todo, it) },
                    )
                },
                trailing = {
                    Icon(
                        imageVector = Icons.Outlined.ChevronRight,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                },
            )
            if (index != items.lastIndex) SettingsRowDivider()
        }
    }
}

@Composable
private fun todoSubtitle(todo: TodoEntity, today: LocalDate): String {
    val due = TodoDateUtils.dueDate(todo)
    if (todo.completed) {
        // 分组标题已写「已完成」，副标题只留课程、日期与备注，避免重复。
        val dateText = due?.format(DateTimeFormatter.ofPattern("MM-dd", Locale.getDefault())).orEmpty()
        return listOf(todo.courseName, dateText, todo.note)
            .filter { it.isNotBlank() }
            .joinToString(" · ")
    }
    val dueText = when {
        due == null -> stringResource(R.string.todos_no_due)
        due.isBefore(today) -> stringResource(
            R.string.todos_overdue,
            ChronoUnit.DAYS.between(due, today),
        )
        due == today -> stringResource(R.string.todos_today)
        else -> stringResource(
            R.string.todos_due_date,
            due.format(DateTimeFormatter.ofPattern("MM-dd", Locale.getDefault())),
            ChronoUnit.DAYS.between(today, due),
        )
    }
    return listOf(todo.courseName, dueText, todo.note)
        .filter { it.isNotBlank() }
        .joinToString(" · ")
}

@Composable
private fun TodoEditorDialog(
    initial: TodoEntity?,
    initialCourseName: String = "",
    initialTitle: String = "",
    onDismiss: () -> Unit,
    onSave: (TodoEntity) -> Unit,
    onDelete: (TodoEntity) -> Unit,
) {
    val initialDue = initial?.let { TodoDateUtils.dueDate(it) }
    val editorKey = initial?.id ?: 0L
    var title by rememberSaveable(editorKey, initialTitle) {
        mutableStateOf(initial?.title ?: initialTitle)
    }
    var note by rememberSaveable(editorKey, initialTitle) { mutableStateOf(initial?.note.orEmpty()) }
    var hasDue by rememberSaveable(editorKey, initialTitle) { mutableStateOf(initial?.dueAt != null) }
    var dueDate by rememberSaveable(editorKey, initialTitle) {
        mutableStateOf(initialDue?.toString() ?: LocalDate.now().toString())
    }
    var error by remember { mutableStateOf<String?>(null) }
    val titleRequired = stringResource(R.string.todos_title_required)
    val invalidDate = stringResource(R.string.todos_invalid_date)

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                stringResource(
                    if (initial == null) R.string.todos_new else R.string.todos_edit
                )
            )
        },
        text = {
            Column(
                modifier = Modifier.fillMaxWidth().verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text(stringResource(R.string.todos_field_title)) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = note,
                    onValueChange = { note = it },
                    label = { Text(stringResource(R.string.todos_field_note)) },
                    modifier = Modifier.fillMaxWidth(),
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = stringResource(R.string.todos_set_due),
                        style = MaterialTheme.typography.bodyLarge,
                        modifier = Modifier.weight(1f),
                    )
                    Switch(checked = hasDue, onCheckedChange = { hasDue = it })
                }
                if (hasDue) {
                    DatePickerField(
                        value = dueDate,
                        onValueChange = { dueDate = it },
                        label = stringResource(R.string.todos_field_due),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                error?.let {
                    Text(it, color = MaterialTheme.colorScheme.error)
                }
                if (initial != null) {
                    TextButton(onClick = { onDelete(initial) }) {
                        Text(
                            text = stringResource(R.string.delete),
                            color = MaterialTheme.colorScheme.error,
                        )
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = {
                if (title.isBlank()) {
                    error = titleRequired
                    return@TextButton
                }
                val dueAt = if (hasDue) {
                    val parsed = runCatching { LocalDate.parse(dueDate) }.getOrNull()
                    if (parsed == null) {
                        error = invalidDate
                        return@TextButton
                    }
                    TodoDateUtils.startOfDayMillis(parsed)
                } else null
                val now = System.currentTimeMillis()
                onSave(
                    TodoEntity(
                        id = initial?.id ?: 0L,
                        title = title.trim(),
                        note = note.trim(),
                        courseName = initial?.courseName ?: initialCourseName,
                        dueAt = dueAt,
                        completed = initial?.completed ?: false,
                        createdAt = initial?.createdAt ?: now,
                        updatedAt = now,
                    )
                )
            }) {
                Text(stringResource(R.string.save))
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(stringResource(R.string.cancel))
            }
        },
    )
}
