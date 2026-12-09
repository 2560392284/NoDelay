package com.imsx3d.classy.ui.screen.todos

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.ExpandLess
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.imsx3d.classy.R
import com.imsx3d.classy.data.entity.TodoEntity
import com.imsx3d.classy.ui.component.DatePickerField
import com.imsx3d.classy.ui.theme.SleepyTheme
import com.imsx3d.classy.ui.theme.noRippleClickable
import com.imsx3d.classy.ui.theme.primaryFilledButtonColors
import com.imsx3d.classy.util.TodoDateUtils
import com.imsx3d.classy.util.TodoRepeatRule
import java.time.LocalDate

/** 「每 N 天」在 UI 里的选择标识 — 存储格式为 interval:N。 */
private const val CHOICE_INTERVAL = "interval"

private val REPEAT_CHOICES = listOf(
    TodoRepeatRule.NONE,
    TodoRepeatRule.DAILY,
    TodoRepeatRule.WEEKLY,
    TodoRepeatRule.MONTHLY,
    TodoRepeatRule.WORKDAY,
    CHOICE_INTERVAL,
    TodoRepeatRule.EBBINGHAUS,
)

@Composable
private fun repeatChoiceLabel(choice: String): String = stringResource(
    when (choice) {
        TodoRepeatRule.DAILY -> R.string.todos_repeat_daily
        TodoRepeatRule.WEEKLY -> R.string.todos_repeat_weekly
        TodoRepeatRule.MONTHLY -> R.string.todos_repeat_monthly
        TodoRepeatRule.WORKDAY -> R.string.todos_repeat_workday
        CHOICE_INTERVAL -> R.string.todos_repeat_interval
        TodoRepeatRule.EBBINGHAUS -> R.string.todos_repeat_ebbinghaus
        else -> R.string.todos_repeat_none
    }
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun TodoEditorDialog(
    initial: TodoEntity?,
    initialCourseName: String = "",
    initialCourseGroupId: String = "",
    initialCourseTableId: Long? = null,
    initialTitle: String = "",
    initialQuadrant: Int = TodoQuadrant.NONE,
    courseOptions: List<TodoCourseOption> = emptyList(),
    existingTags: List<String> = emptyList(),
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
    var tag by rememberSaveable(editorKey, initialTitle) { mutableStateOf(initial?.tag.orEmpty()) }
    var quadrant by rememberSaveable(editorKey, initialTitle) {
        mutableIntStateOf(initial?.quadrant ?: initialQuadrant)
    }
    var repeatRule by rememberSaveable(editorKey, initialTitle) {
        mutableStateOf(initial?.repeatRule.orEmpty())
    }
    var repeatInterval by rememberSaveable(editorKey, initialTitle) {
        mutableStateOf(TodoRepeatRule.intervalDays(initial?.repeatRule.orEmpty())?.toString() ?: "2")
    }
    var moreExpanded by rememberSaveable(editorKey) { mutableStateOf(false) }
    var showCoursePicker by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val titleRequired = stringResource(R.string.todos_title_required)
    val invalidDate = stringResource(R.string.todos_invalid_date)
    val invalidInterval = stringResource(R.string.todos_repeat_interval_invalid)

    val selectedRepeatChoice = when {
        repeatRule.isBlank() -> TodoRepeatRule.NONE
        TodoRepeatRule.intervalDays(repeatRule) != null -> CHOICE_INTERVAL
        else -> repeatRule
    }
    // 折叠行摘要：不展开也能看到当前标签、象限与重复设置
    val moreSummary = listOf(
        tag.trim(),
        if (quadrant != TodoQuadrant.NONE) TodoQuadrant.label(quadrant) else "",
        if (repeatRule.isNotBlank()) repeatChoiceLabel(selectedRepeatChoice) else "",
    )
        .filter { it.isNotBlank() }
        .joinToString(" · ")
        .ifBlank { stringResource(R.string.todos_more_summary_none) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false,
        ),
    ) {
        Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.surface) {
            // 状态栏 + imePadding：键盘弹出时把底部按钮顶到键盘上方，避免被遮挡
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
                    .imePadding()
            ) {
                // 全屏页顶部栏：关闭 + 标题，保存固定在底部
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 4.dp, end = 12.dp, top = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    IconButton(onClick = onDismiss) {
                        Icon(
                            imageVector = Icons.Outlined.Close,
                            contentDescription = stringResource(R.string.cancel),
                        )
                    }
                    Text(
                        text = stringResource(
                            if (initial == null) R.string.todos_new else R.string.todos_edit
                        ),
                        style = MaterialTheme.typography.titleLarge,
                        modifier = Modifier.weight(1f),
                    )
                }
            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 8.dp),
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

                // 低频选项折叠：默认只留标题/备注/课程/日期，减少新建待办时的表单压力
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .noRippleClickable { moreExpanded = !moreExpanded }
                        .padding(vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = stringResource(R.string.todos_more_options),
                            style = MaterialTheme.typography.bodyLarge,
                            color = MaterialTheme.colorScheme.onSurface,
                        )
                        Text(
                            text = moreSummary,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    Icon(
                        imageVector = if (moreExpanded) {
                            Icons.Outlined.ExpandLess
                        } else {
                            Icons.Outlined.ExpandMore
                        },
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(20.dp),
                    )
                }

                if (moreExpanded) {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                // 标签 — 单标签，可从已有标签里直接选
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = stringResource(R.string.todos_field_tag),
                        style = MaterialTheme.typography.labelLarge,
                    )
                    OutlinedTextField(
                        value = tag,
                        onValueChange = { tag = it },
                        placeholder = { Text(stringResource(R.string.todos_tag_hint)) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    if (existingTags.isNotEmpty()) {
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            existingTags.forEach { existing ->
                                FilterChip(
                                    selected = tag.trim() == existing,
                                    onClick = { tag = if (tag.trim() == existing) "" else existing },
                                    label = { Text(existing) },
                                )
                            }
                        }
                    }
                }

                // 四象限
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = stringResource(R.string.todos_field_quadrant),
                        style = MaterialTheme.typography.labelLarge,
                    )
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        TodoQuadrant.ALL.forEach { value ->
                            FilterChip(
                                selected = quadrant == value,
                                onClick = { quadrant = value },
                                label = { Text(TodoQuadrant.label(value)) },
                            )
                        }
                    }
                }

                // 重复规则
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = stringResource(R.string.todos_field_repeat),
                        style = MaterialTheme.typography.labelLarge,
                    )
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        REPEAT_CHOICES.forEach { choice ->
                            FilterChip(
                                selected = selectedRepeatChoice == choice,
                                onClick = {
                                    repeatRule = if (choice == CHOICE_INTERVAL) {
                                        TodoRepeatRule.intervalRule(repeatInterval.toIntOrNull() ?: 2)
                                    } else {
                                        choice
                                    }
                                    if (choice != TodoRepeatRule.NONE) hasDue = true
                                },
                                label = { Text(repeatChoiceLabel(choice)) },
                            )
                        }
                    }
                    if (selectedRepeatChoice == CHOICE_INTERVAL) {
                        OutlinedTextField(
                            value = repeatInterval,
                            onValueChange = { input ->
                                repeatInterval = input.filter { it.isDigit() }.take(3)
                                val days = repeatInterval.toIntOrNull()
                                if (days != null && days in 1..365) {
                                    repeatRule = TodoRepeatRule.intervalRule(days)
                                }
                            },
                            label = { Text(stringResource(R.string.todos_repeat_interval_days)) },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                    when (selectedRepeatChoice) {
                        TodoRepeatRule.EBBINGHAUS -> Text(
                            text = stringResource(R.string.todos_repeat_ebbinghaus_hint),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        TodoRepeatRule.WORKDAY -> Text(
                            text = stringResource(R.string.todos_repeat_workday_hint),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        else -> Unit
                    }
                    // 重复待办直接在这里给出「首次日期」，不再隐式联动下方的截止日期开关
                    if (repeatRule.isNotBlank()) {
                        DatePickerField(
                            value = dueDate,
                            onValueChange = { dueDate = it },
                            label = stringResource(R.string.todos_first_due),
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                }
                }
                }

                if (repeatRule.isBlank()) {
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
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Button(
                        onClick = onDismiss,
                        modifier = Modifier.weight(1f),
                        shape = SleepyTheme.shapes.medium,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MaterialTheme.colorScheme.secondaryContainer,
                            contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                        ),
                    ) {
                        Text(stringResource(R.string.cancel))
                    }
                    Button(
                        onClick = {
                        if (title.isBlank()) {
                            error = titleRequired
                            return@Button
                        }
                        val intervalDays = repeatInterval.toIntOrNull()
                        if (selectedRepeatChoice == CHOICE_INTERVAL &&
                            (intervalDays == null || intervalDays !in 1..365)
                        ) {
                            error = invalidInterval
                            return@Button
                        }
                        val dueAt = if (repeatRule.isNotBlank() || hasDue) {
                            val parsed = runCatching { LocalDate.parse(dueDate) }.getOrNull()
                            if (parsed == null) {
                                error = invalidDate
                                return@Button
                            }
                            TodoDateUtils.startOfDayMillis(parsed)
                        } else null
                        val finalRule = when {
                            selectedRepeatChoice == CHOICE_INTERVAL ->
                                TodoRepeatRule.intervalRule(intervalDays ?: 2)
                            else -> repeatRule
                        }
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
                                repeatRule = finalRule,
                                repeatSeriesId = if (finalRule.isBlank()) {
                                    ""
                                } else {
                                    initial?.repeatSeriesId.orEmpty()
                                },
                                repeatStage = if (initial?.repeatRule == finalRule) {
                                    initial?.repeatStage ?: 0
                                } else {
                                    0
                                },
                                quadrant = quadrant,
                                tag = tag.trim(),
                            )
                        )
                        },
                        modifier = Modifier.weight(1f),
                        colors = primaryFilledButtonColors(),
                        shape = SleepyTheme.shapes.medium,
                    ) {
                        Text(stringResource(R.string.save))
                    }
                }
            }
        }
    }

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
