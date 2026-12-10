package com.imsx3d.classy.ui.screen.todos

import android.content.res.Configuration
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.ExpandLess
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Timer
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SwipeToDismissBox
import androidx.compose.material3.SwipeToDismissBoxValue
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberSwipeToDismissBoxState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLocale
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.imsx3d.classy.R
import com.imsx3d.classy.data.entity.TodoEntity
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
internal data class TodoCourseOption(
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
    var editorQuadrant by remember { mutableStateOf(TodoQuadrant.NONE) }
    var viewModeName by rememberSaveable { mutableStateOf(TodoViewMode.LIST.name) }
    val viewMode = TodoViewMode.entries.firstOrNull { it.name == viewModeName } ?: TodoViewMode.LIST
    var completedExpanded by rememberSaveable { mutableStateOf(false) }
    var tagFilter by rememberSaveable { mutableStateOf("") }
    var searchOpen by rememberSaveable { mutableStateOf(false) }
    var searchQuery by rememberSaveable { mutableStateOf("") }
    var deleteTarget by remember { mutableStateOf<TodoEntity?>(null) }
    val existingTags = remember(todos) {
        todos.map { it.tag.trim() }.filter { it.isNotBlank() }.distinct().sorted()
    }
    // 标签被删光或改名后筛选行会消失，这里同步重置筛选条件，避免列表被旧标签锁死
    LaunchedEffect(tagFilter, existingTags) {
        if (tagFilter.isNotBlank() && tagFilter !in existingTags) tagFilter = ""
    }
    val today = LocalDate.now()
    val query = searchQuery.trim()
    // isToday() 对已完成项恒为 false，这里直接比较截止日期，统计「今天到期且已完成」
    val todayCompletedCount = todos.count { it.completed && TodoDateUtils.dueDate(it) == today }

    // 标签与搜索只作用于列表视图；四象限始终展示全部，避免切视图后内容忽多忽少
    val visibleTodos = todos
        .filter { tagFilter.isBlank() || it.tag.trim() == tagFilter }
        .filter {
            query.isBlank() ||
                it.title.contains(query, ignoreCase = true) ||
                it.note.contains(query, ignoreCase = true) ||
                it.tag.contains(query, ignoreCase = true) ||
                resolvedCourseName(it).contains(query, ignoreCase = true)
        }
    val todayItems = visibleTodos.filter {
        TodoDateUtils.isToday(it, today) || TodoDateUtils.isOverdue(it, today)
    }
    val upcomingItems = visibleTodos.filter { TodoDateUtils.isUpcoming(it, today) }
    val undatedItems = visibleTodos.filter { TodoDateUtils.isUndated(it) }
    val completedItems = visibleTodos.filter { it.completed }

    fun openEditor(todo: TodoEntity?, quadrant: Int = TodoQuadrant.NONE) {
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
        editorQuadrant = todo?.quadrant ?: quadrant
        showEditor = true
    }

    val listContent: LazyListScope.() -> Unit = {
        if (todayCompletedCount > 0) {
            item {
                Text(
                    text = stringResource(R.string.todos_today_completed, todayCompletedCount),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        item {
            TodoViewModeChips(
                mode = viewMode,
                onModeChange = { viewModeName = it.name },
                // 搜索框只在列表视图提供，四象限下不显示入口，避免点了没有反应
                onSearchClick = if (viewMode == TodoViewMode.LIST) {
                    { searchOpen = true }
                } else {
                    null
                },
            )
        }
        if (searchOpen && viewMode == TodoViewMode.LIST) {
            item {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = { Text(stringResource(R.string.todos_search_hint)) },
                    leadingIcon = {
                        Icon(Icons.Outlined.Search, contentDescription = null)
                    },
                    trailingIcon = {
                        IconButton(onClick = { searchQuery = ""; searchOpen = false }) {
                            Icon(
                                imageVector = Icons.Outlined.Close,
                                contentDescription = stringResource(R.string.cancel),
                            )
                        }
                    },
                    singleLine = true,
                )
            }
        }
        if (viewMode == TodoViewMode.LIST && existingTags.isNotEmpty()) {
            item { TodoTagFilterRow(existingTags, tagFilter) { tagFilter = it } }
        }
        when (viewMode) {
            TodoViewMode.QUADRANT -> item {
                TodoQuadrantContent(
                    todos = todos,
                    today = today,
                    onToggle = viewModel::setCompleted,
                    onEdit = { openEditor(it) },
                    onAddInQuadrant = { openEditor(null, it) },
                    courseNameFor = { resolvedCourseName(it) },
                    modifier = Modifier.fillParentMaxHeight(0.78f),
                )
            }
            TodoViewMode.LIST -> {
                if (visibleTodos.isEmpty()) {
                    item {
                        SettingsGroupCard {
                            SettingsGroupRow(
                                title = when {
                                    todos.isEmpty() -> stringResource(R.string.todos_empty)
                                    query.isNotBlank() -> stringResource(R.string.todos_search_empty)
                                    else -> stringResource(R.string.todos_filter_empty)
                                },
                                subtitle = when {
                                    todos.isEmpty() -> stringResource(R.string.todos_empty_hint)
                                    query.isNotBlank() -> stringResource(R.string.todos_search_empty_hint)
                                    else -> stringResource(R.string.todos_filter_empty_hint)
                                },
                            )
                        }
                    }
                } else {
                    if (todayItems.isNotEmpty()) {
                        item { SectionHeader(title = stringResource(R.string.todos_today_section), topSpacing = 0.dp) }
                        item { TodoGroup(todayItems, today, viewModel, onStartFocus, { resolvedCourseName(it) }, onEdit = { openEditor(it) }, onSwipeDelete = { deleteTarget = it }) }
                    }
                    if (upcomingItems.isNotEmpty()) {
                        item { SectionHeader(title = stringResource(R.string.todos_upcoming_section), topSpacing = 12.dp) }
                        item { TodoGroup(upcomingItems, today, viewModel, onStartFocus, { resolvedCourseName(it) }, onEdit = { openEditor(it) }, onSwipeDelete = { deleteTarget = it }) }
                    }
                    if (undatedItems.isNotEmpty()) {
                        item { SectionHeader(title = stringResource(R.string.todos_undated_section), topSpacing = 12.dp) }
                        item { TodoGroup(undatedItems, today, viewModel, onStartFocus, { resolvedCourseName(it) }, onEdit = { openEditor(it) }, onSwipeDelete = { deleteTarget = it }) }
                    }
                    if (completedItems.isNotEmpty()) {
                        item {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 48.dp)
                                    .noRippleClickable { completedExpanded = !completedExpanded }
                                    .padding(top = 12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = stringResource(
                                        R.string.todos_completed_count,
                                        completedItems.size,
                                    ),
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.weight(1f),
                                )
                                Icon(
                                    imageVector = if (completedExpanded) {
                                        Icons.Outlined.ExpandLess
                                    } else {
                                        Icons.Outlined.ExpandMore
                                    },
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(20.dp),
                                )
                            }
                        }
                        if (completedExpanded) {
                            item { TodoGroup(completedItems, today, viewModel, onStartFocus, { resolvedCourseName(it) }, onEdit = { openEditor(it) }, onSwipeDelete = { deleteTarget = it }) }
                        }
                    }
                }
            }
        }
        // 四象限每格自带「+」，不再需要底部全局添加按钮
        if (viewMode != TodoViewMode.QUADRANT) {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 48.dp)
                        .noRippleClickable { openEditor(null) },
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Add,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(18.dp),
                    )
                    Text(
                        text = stringResource(R.string.todos_add),
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.padding(start = 6.dp),
                    )
                }
            }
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
            initialQuadrant = editorQuadrant,
            courseOptions = courseOptions,
            existingTags = existingTags,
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

    deleteTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            title = { Text(stringResource(R.string.todos_delete_title)) },
            text = { Text(stringResource(R.string.todos_delete_message, target.title)) },
            confirmButton = {
                TextButton(onClick = {
                    viewModel.delete(target.id)
                    deleteTarget = null
                }) {
                    Text(
                        text = stringResource(R.string.delete),
                        color = MaterialTheme.colorScheme.error,
                    )
                }
            },
            dismissButton = {
                TextButton(onClick = { deleteTarget = null }) {
                    Text(stringResource(R.string.cancel))
                }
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
    onSwipeDelete: (TodoEntity) -> Unit,
) {
    SettingsGroupCard {
        items.forEachIndexed { index, todo ->
            // 每行按 id 建立独立组合：删除后同一位置的新行不会继承上一行的滑动状态与闭包
            key(todo.id) {
            // 右滑切换完成、左滑删除；滑出后回弹，避免误触造成不可逆操作
            val dismissState = rememberSwipeToDismissBoxState(
                confirmValueChange = { value ->
                    when (value) {
                        SwipeToDismissBoxValue.StartToEnd -> {
                            viewModel.setCompleted(todo, !todo.completed)
                            false
                        }
                        SwipeToDismissBoxValue.EndToStart -> {
                            onSwipeDelete(todo)
                            false
                        }
                        else -> false
                    }
                },
            )
            SwipeToDismissBox(
                state = dismissState,
                enableDismissFromStartToEnd = true,
                enableDismissFromEndToStart = true,
                backgroundContent = {
                    Row(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(MaterialTheme.colorScheme.surfaceContainer)
                            .padding(horizontal = 20.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Check,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(20.dp),
                        )
                        Icon(
                            imageVector = Icons.Outlined.Delete,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.error,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                },
            ) {
            // 内容层必须有背景，否则滑动背景图标会透过行内容显示
            Box(modifier = Modifier.background(MaterialTheme.colorScheme.surfaceContainer)) {
            SettingsGroupRow(
                title = todo.title,
                subtitle = todoSubtitle(todo, today, courseNameFor(todo)),
                // 已完成：标题删除线 + 变淡，完成状态一眼可辨
                titleColor = if (todo.completed) {
                    MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.65f)
                } else {
                    MaterialTheme.colorScheme.onSurface
                },
                titleDecoration = if (todo.completed) {
                    androidx.compose.ui.text.style.TextDecoration.LineThrough
                } else {
                    null
                },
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
                            tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.45f),
                            modifier = Modifier.size(16.dp),
                        )
                    }
                },
            )
            }
            }
            }
            if (index != items.lastIndex) SettingsRowDivider()
        }
    }
}

@Composable
private fun todoSubtitle(todo: TodoEntity, today: LocalDate, courseName: String = todo.courseName): String {
    val due = TodoDateUtils.dueDate(todo)
    // 标签用小号「#标签」前缀呈现，扫列表时即可分辨
    val tagPrefix = if (todo.tag.isNotBlank()) "#${todo.tag.trim()}" else ""
    if (todo.completed) {
        // 分组标题已写「已完成」，副标题只留标签、课程、日期与备注，避免重复。
        val dateText = due?.format(DateTimeFormatter.ofPattern("MM-dd", LocalLocale.current.platformLocale)).orEmpty()
        return listOf(tagPrefix, courseName, dateText, todo.note)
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
            due.format(DateTimeFormatter.ofPattern("MM-dd", LocalLocale.current.platformLocale)),
            ChronoUnit.DAYS.between(today, due),
        )
    }
    return listOf(tagPrefix, courseName, dueText, todo.note)
        .filter { it.isNotBlank() }
        .joinToString(" · ")
}

