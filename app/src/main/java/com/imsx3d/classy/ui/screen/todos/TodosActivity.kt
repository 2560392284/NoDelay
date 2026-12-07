package com.imsx3d.classy.ui.screen.todos

import android.content.res.Configuration
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.Timer
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.text.style.TextOverflow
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
import com.imsx3d.classy.ui.screen.schedule.ScheduleViewModel
import com.imsx3d.classy.ui.theme.SleepyThemeProvider
import com.imsx3d.classy.ui.theme.noRippleClickable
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
        /** 课程组 ID — 与课程名一起用于改名后仍能定位课程。 */
        const val EXTRA_COURSE_GROUP_ID = "extra_course_group_id"
        const val EXTRA_COURSE_TABLE_ID = "extra_course_table_id"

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
                    prefillCourseGroupId = intent.getStringExtra(EXTRA_COURSE_GROUP_ID).orEmpty(),
                    prefillCourseTableId = intent.getLongExtra(EXTRA_COURSE_TABLE_ID, -1L)
                        .takeIf { it > 0L },
                    startNewTodo = intent.getBooleanExtra(EXTRA_NEW_TODO, false),
                )
            }
        }
    }
}

/** 待办可选课程：课程组在改名字/改时段后仍保持稳定。 */
private data class TodoCourseOption(
    val groupId: String,
    val tableId: Long,
    val name: String,
    val teacher: String = "",
)

private fun todoCourseKey(tableId: Long?, groupId: String): String = "${tableId ?: -1L}:$groupId"

@Composable
internal fun TodosScreen(
    onBack: (() -> Unit)? = null,
    prefillCourse: String = "",
    prefillCourseGroupId: String = "",
    prefillCourseTableId: Long? = null,
    startNewTodo: Boolean = false,
    onStartFocus: ((TodoEntity) -> Unit)? = null,
    viewModel: TodosViewModel = viewModel(),
    scheduleViewModel: ScheduleViewModel = viewModel(),
) {
    val todos by viewModel.todos.collectAsState()
    val scheduleState by scheduleViewModel.state.collectAsState()
    val courseOptions = remember(scheduleState.courses, scheduleState.currentTable?.id) {
        val tableId = scheduleState.currentTable?.id
        scheduleState.courses
            .filter { it.tableId == tableId && it.groupId.isNotBlank() && it.courseName.isNotBlank() }
            .distinctBy { it.groupId }
            .map { TodoCourseOption(it.groupId, it.tableId, it.courseName, it.teacher) }
            .sortedBy { it.name }
    }
    val courseNameByGroup = remember(scheduleState.courses) {
        scheduleState.courses.associate { todoCourseKey(it.tableId, it.groupId) to it.courseName }
    }
    fun resolvedCourseName(todo: TodoEntity): String {
        if (todo.courseGroupId.isBlank()) return todo.courseName
        return courseNameByGroup[todoCourseKey(todo.courseTableId, todo.courseGroupId)]
            ?: todo.courseName
    }
    var showEditor by remember { mutableStateOf(prefillCourse.isNotBlank() || startNewTodo) }
    var editing by remember { mutableStateOf<TodoEntity?>(null) }
    var editorCourse by remember { mutableStateOf(prefillCourse) }
    var editorCourseGroupId by remember { mutableStateOf(prefillCourseGroupId) }
    var editorCourseTableId by remember { mutableStateOf(prefillCourseTableId) }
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
        if (todo == null) {
            editorCourse = ""
            editorCourseGroupId = ""
            editorCourseTableId = null
        } else {
            val matched = courseOptions.firstOrNull {
                it.groupId == todo.courseGroupId && it.tableId == todo.courseTableId
            } ?: courseOptions.firstOrNull {
                todo.courseGroupId.isBlank() && it.name == todo.courseName
            }
            editorCourse = matched?.name ?: resolvedCourseName(todo)
            editorCourseGroupId = matched?.groupId ?: todo.courseGroupId
            editorCourseTableId = matched?.tableId ?: todo.courseTableId
        }
        editorTitle = ""
        showEditor = true
    }

    val listContent: LazyListScope.() -> Unit = {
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
                item { TodoGroup(todayItems, today, viewModel, onStartFocus, { resolvedCourseName(it) }, onEdit = { openEditor(it) }) }
            }
            if (upcomingItems.isNotEmpty()) {
                item { SectionHeader(title = stringResource(R.string.todos_upcoming_section), topSpacing = 12.dp) }
                item { TodoGroup(upcomingItems, today, viewModel, onStartFocus, { resolvedCourseName(it) }, onEdit = { openEditor(it) }) }
            }
            if (undatedItems.isNotEmpty()) {
                item { SectionHeader(title = stringResource(R.string.todos_undated_section), topSpacing = 12.dp) }
                item { TodoGroup(undatedItems, today, viewModel, onStartFocus, { resolvedCourseName(it) }, onEdit = { openEditor(it) }) }
            }
            if (completedItems.isNotEmpty()) {
                item { SectionHeader(title = stringResource(R.string.todos_completed_section), topSpacing = 12.dp) }
                item { TodoGroup(completedItems, today, viewModel, onStartFocus, { resolvedCourseName(it) }, onEdit = { openEditor(it) }) }
            }
        }
        item {
            GlasenseButton(
                text = stringResource(R.string.todos_add),
                onClick = { openEditor(null) },
            )
        }
    }

    if (onBack != null) {
        SettingsScaffold(
            title = stringResource(R.string.todos_title),
            onBack = onBack,
            content = listContent,
        )
    } else {
        TodosTabScaffold(content = listContent)
    }

    if (showEditor) {
        TodoEditorDialog(
            initial = editing,
            initialCourseName = editorCourse,
            initialCourseGroupId = editorCourseGroupId,
            initialCourseTableId = editorCourseTableId,
            initialTitle = editorTitle,
            courseOptions = courseOptions,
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

/** 待办作为底部 tab 时的页面骨架：大标题 + 懒加载列表（Dock 形态补滚动余量）。 */
@Composable
private fun TodosTabScaffold(content: LazyListScope.() -> Unit) {
    val g = com.nevoit.glasense.theme.GlasenseTheme.colors
    val navExtra = com.imsx3d.classy.ui.component.LocalNavExtraBottomPadding.current
    Box(
        modifier = Modifier.fillMaxSize().background(g.pageBackground),
        contentAlignment = Alignment.TopCenter
    ) {
        LazyColumn(
            modifier = Modifier
                .widthIn(max = com.imsx3d.classy.ui.theme.ClassyLayout.readingWidth)
                .fillMaxSize(),
            contentPadding = PaddingValues(
                start = 16.dp,
                end = 16.dp,
                top = 8.dp,
                bottom = com.imsx3d.classy.ui.theme.ClassyLayout.pagePadding + navExtra,
            ),
            verticalArrangement = Arrangement.spacedBy(com.imsx3d.classy.ui.theme.ClassyLayout.sectionSpacing)
        ) {
            item {
                Text(
                    text = stringResource(R.string.todos_title),
                    style = com.nevoit.glasense.theme.GlasenseTheme.type.largeTitleEmphasized,
                    color = g.content,
                    modifier = Modifier.padding(top = 12.dp)
                )
            }
            content()
        }
    }
}

@Composable
private fun TodoGroup(
    items: List<TodoEntity>,
    today: LocalDate,
    viewModel: TodosViewModel,
    onStartFocus: ((TodoEntity) -> Unit)?,
    courseNameFor: (TodoEntity) -> String,
    onEdit: (TodoEntity) -> Unit,
) {
    SettingsGroupCard {
        items.forEachIndexed { index, todo ->
            SettingsGroupRow(
                title = todo.title,
                subtitle = todoSubtitle(todo, today, courseNameFor(todo)),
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
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (onStartFocus != null && !todo.completed) {
                            IconButton(onClick = { onStartFocus(todo) }) {
                                Icon(
                                    imageVector = Icons.Outlined.Timer,
                                    contentDescription = stringResource(R.string.todos_focus_action),
                                    tint = MaterialTheme.colorScheme.primary,
                                    modifier = Modifier.size(20.dp),
                                )
                            }
                        }
                        Icon(
                            imageVector = Icons.Outlined.ChevronRight,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                },
            )
            if (index != items.lastIndex) SettingsRowDivider()
        }
    }
}

@Composable
private fun todoSubtitle(todo: TodoEntity, today: LocalDate, courseName: String = todo.courseName): String {
    val due = TodoDateUtils.dueDate(todo)
    if (todo.completed) {
        // 分组标题已写「已完成」，副标题只留课程、日期与备注，避免重复。
        val dateText = due?.format(DateTimeFormatter.ofPattern("MM-dd", Locale.getDefault())).orEmpty()
        return listOf(courseName, dateText, todo.note)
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
    return listOf(courseName, dueText, todo.note)
        .filter { it.isNotBlank() }
        .joinToString(" · ")
}

@Composable
private fun TodoEditorDialog(
    initial: TodoEntity?,
    initialCourseName: String = "",
    initialCourseGroupId: String = "",
    initialCourseTableId: Long? = null,
    initialTitle: String = "",
    courseOptions: List<TodoCourseOption> = emptyList(),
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
    var courseName by rememberSaveable(editorKey, initialTitle) {
        mutableStateOf(initialCourseName.ifBlank { initial?.courseName.orEmpty() })
    }
    var courseGroupId by rememberSaveable(editorKey, initialTitle) {
        mutableStateOf(initialCourseGroupId.ifBlank { initial?.courseGroupId.orEmpty() })
    }
    var courseTableId by rememberSaveable(editorKey, initialTitle) {
        mutableStateOf(initialCourseTableId ?: initial?.courseTableId)
    }
    var hasDue by rememberSaveable(editorKey, initialTitle) { mutableStateOf(initial?.dueAt != null) }
    var dueDate by rememberSaveable(editorKey, initialTitle) {
        mutableStateOf(initialDue?.toString() ?: LocalDate.now().toString())
    }
    var showCoursePicker by remember { mutableStateOf(false) }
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
                OutlinedButton(
                    onClick = { showCoursePicker = true },
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = if (courseName.isBlank()) {
                            stringResource(R.string.todos_field_course_optional)
                        } else {
                            stringResource(R.string.todos_field_course_value, courseName)
                        },
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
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
                        courseName = courseName.trim(),
                        courseGroupId = courseGroupId.trim(),
                        courseTableId = courseTableId,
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

    if (showCoursePicker) {
        CoursePickerDialog(
            courses = courseOptions,
            selectedGroupId = courseGroupId,
            selectedTableId = courseTableId,
            onSelect = { option ->
                courseName = option?.name.orEmpty()
                courseGroupId = option?.groupId.orEmpty()
                courseTableId = option?.tableId
                showCoursePicker = false
            },
            onDismiss = { showCoursePicker = false },
        )
    }
}

/** 待办关联课程选择器：不关联 + 当前课表的课程组。 */
@Composable
private fun CoursePickerDialog(
    courses: List<TodoCourseOption>,
    selectedGroupId: String,
    selectedTableId: Long?,
    onSelect: (TodoCourseOption?) -> Unit,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.todos_course_picker_title)) },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 360.dp)
                    .verticalScroll(rememberScrollState()),
            ) {
                CoursePickerRow(
                    text = stringResource(R.string.todos_course_none),
                    selected = selectedGroupId.isBlank(),
                    onClick = { onSelect(null) },
                )
                courses.forEach { option ->
                    CoursePickerRow(
                        text = option.name,
                        selected = option.groupId == selectedGroupId && option.tableId == selectedTableId,
                        onClick = { onSelect(option) },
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
private fun CoursePickerRow(text: String, selected: Boolean, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .noRippleClickable(onClick)
            .padding(vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        if (selected) {
            Icon(
                imageVector = Icons.Outlined.Check,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(18.dp),
            )
        }
    }
}
