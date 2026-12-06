package com.imsx3d.classy.ui.screen.events

import android.content.res.Configuration
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.imsx3d.classy.R
import com.imsx3d.classy.data.entity.CountdownEntity
import com.imsx3d.classy.data.entity.ExamEntity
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
import com.imsx3d.classy.util.EventDateUtils
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/** 倒数日与考试安排的本地管理页。 */
class EventsActivity : ComponentActivity() {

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
                AppPrefs.isDarkMode(this@EventsActivity, systemDark)
            }
            val themeKey by AppPrefs.themeKeyFlow(this@EventsActivity)
                .collectAsState(initial = AppPrefs.getThemeKey(this@EventsActivity))
            SleepyThemeProvider(darkTheme = dark, themeKey = themeKey) {
                EventsScreen(onBack = { finish() })
            }
        }
    }
}

@Composable
private fun EventsScreen(
    onBack: () -> Unit,
    viewModel: EventsViewModel = viewModel(),
) {
    val countdowns by viewModel.countdowns.collectAsState()
    val exams by viewModel.exams.collectAsState()
    var showCountdownEditor by remember { mutableStateOf(false) }
    var showExamEditor by remember { mutableStateOf(false) }
    var editingCountdown by remember { mutableStateOf<CountdownEntity?>(null) }
    var editingExam by remember { mutableStateOf<ExamEntity?>(null) }

    SettingsScaffold(
        title = stringResource(R.string.events_title),
        onBack = onBack,
    ) {
        item {
            SectionHeader(
                title = stringResource(R.string.events_countdown_section),
                topSpacing = 0.dp,
            )
        }
        item {
            SettingsGroupCard {
                if (countdowns.isEmpty()) {
                    SettingsGroupRow(
                        title = stringResource(R.string.events_empty_countdown),
                        subtitle = stringResource(R.string.events_empty_countdown_hint),
                    )
                } else {
                    countdowns.forEachIndexed { index, item ->
                        SettingsGroupRow(
                            title = item.title,
                            subtitle = countdownSubtitle(item),
                            onClick = {
                                editingCountdown = item
                                showCountdownEditor = true
                            },
                            trailing = {
                                Icon(
                                    imageVector = Icons.Outlined.ChevronRight,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            },
                        )
                        if (index != countdowns.lastIndex) SettingsRowDivider()
                    }
                }
            }
        }
        item {
            GlasenseButton(
                text = stringResource(R.string.events_add_countdown),
                onClick = {
                    editingCountdown = null
                    showCountdownEditor = true
                },
            )
        }

        item {
            SectionHeader(
                title = stringResource(R.string.events_exam_section),
                topSpacing = 12.dp,
            )
        }
        item {
            SettingsGroupCard {
                if (exams.isEmpty()) {
                    SettingsGroupRow(
                        title = stringResource(R.string.events_empty_exam),
                        subtitle = stringResource(R.string.events_empty_exam_hint),
                    )
                } else {
                    exams.forEachIndexed { index, item ->
                        SettingsGroupRow(
                            title = item.title,
                            subtitle = examSubtitle(item),
                            onClick = {
                                editingExam = item
                                showExamEditor = true
                            },
                            trailing = {
                                Icon(
                                    imageVector = Icons.Outlined.ChevronRight,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            },
                        )
                        if (index != exams.lastIndex) SettingsRowDivider()
                    }
                }
            }
        }
        item {
            GlasenseButton(
                text = stringResource(R.string.events_add_exam),
                onClick = {
                    editingExam = null
                    showExamEditor = true
                },
            )
        }
    }

    if (showCountdownEditor) {
        CountdownEditorDialog(
            initial = editingCountdown,
            onDismiss = { showCountdownEditor = false },
            onSave = {
                viewModel.saveCountdown(it)
                showCountdownEditor = false
            },
            onDelete = {
                viewModel.deleteCountdown(it.id)
                showCountdownEditor = false
            },
        )
    }

    if (showExamEditor) {
        ExamEditorDialog(
            initial = editingExam,
            onDismiss = { showExamEditor = false },
            onSave = {
                viewModel.saveExam(it)
                showExamEditor = false
            },
            onDelete = {
                viewModel.deleteExam(it.id)
                showExamEditor = false
            },
        )
    }
}

@Composable
private fun countdownSubtitle(item: CountdownEntity): String {
    val days = EventDateUtils.daysUntil(item.targetDate)
    val dayText = dayLabel(days)
    return buildString {
        append(item.targetDate)
        if (dayText.isNotBlank()) append(" · ").append(dayText)
        if (item.note.isNotBlank()) append(" · ").append(item.note)
    }
}

@Composable
private fun examSubtitle(item: ExamEntity): String {
    val formatter = remember { DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm", Locale.getDefault()) }
    val dateText = Instant.ofEpochMilli(item.examAt)
        .atZone(ZoneId.systemDefault())
        .format(formatter)
    val dayText = dayLabel(EventDateUtils.daysUntil(item.examAt))
    return buildString {
        append(dateText)
        if (dayText.isNotBlank()) append(" · ").append(dayText)
        val extras = listOfNotNull(
            item.location.takeIf { it.isNotBlank() },
            item.seat.takeIf { it.isNotBlank() }?.let { stringResource(R.string.events_seat_prefix, it) },
        )
        if (extras.isNotEmpty()) append(" · ").append(extras.joinToString(" · "))
    }
}

@Composable
private fun dayLabel(days: Long?): String = when {
    days == null -> ""
    days < 0 -> stringResource(R.string.events_days_past, -days)
    days == 0L -> stringResource(R.string.events_today)
    days == 1L -> stringResource(R.string.events_tomorrow)
    else -> stringResource(R.string.events_days_left, days)
}

@Composable
private fun CountdownEditorDialog(
    initial: CountdownEntity?,
    onDismiss: () -> Unit,
    onSave: (CountdownEntity) -> Unit,
    onDelete: (CountdownEntity) -> Unit,
) {
    var title by rememberSaveable(initial?.id ?: 0L) { mutableStateOf(initial?.title.orEmpty()) }
    var date by rememberSaveable(initial?.id ?: 0L) {
        mutableStateOf(initial?.targetDate ?: LocalDate.now().toString())
    }
    var note by rememberSaveable(initial?.id ?: 0L) { mutableStateOf(initial?.note.orEmpty()) }
    var error by remember { mutableStateOf<String?>(null) }
    val titleRequired = stringResource(R.string.events_title_required)
    val invalidDate = stringResource(R.string.events_invalid_date)

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                stringResource(
                    if (initial == null) R.string.events_new_countdown
                    else R.string.events_edit_countdown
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
                    label = { Text(stringResource(R.string.events_field_title)) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                DatePickerField(
                    value = date,
                    onValueChange = { date = it },
                    label = stringResource(R.string.events_field_date),
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = note,
                    onValueChange = { note = it },
                    label = { Text(stringResource(R.string.events_field_note)) },
                    modifier = Modifier.fillMaxWidth(),
                )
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
                if (runCatching { LocalDate.parse(date) }.isFailure) {
                    error = invalidDate
                    return@TextButton
                }
                val now = System.currentTimeMillis()
                onSave(
                    CountdownEntity(
                        id = initial?.id ?: 0L,
                        title = title.trim(),
                        targetDate = date,
                        note = note.trim(),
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

@Composable
private fun ExamEditorDialog(
    initial: ExamEntity?,
    onDismiss: () -> Unit,
    onSave: (ExamEntity) -> Unit,
    onDelete: (ExamEntity) -> Unit,
) {
    val initialDateTime = initial?.let {
        Instant.ofEpochMilli(it.examAt).atZone(ZoneId.systemDefault()).toLocalDateTime()
    }
    var title by rememberSaveable(initial?.id ?: 0L) { mutableStateOf(initial?.title.orEmpty()) }
    var date by rememberSaveable(initial?.id ?: 0L) {
        mutableStateOf(initialDateTime?.toLocalDate()?.toString() ?: LocalDate.now().toString())
    }
    var time by rememberSaveable(initial?.id ?: 0L) {
        mutableStateOf(initialDateTime?.toLocalTime()?.format(DateTimeFormatter.ofPattern("HH:mm")) ?: "09:00")
    }
    var location by rememberSaveable(initial?.id ?: 0L) { mutableStateOf(initial?.location.orEmpty()) }
    var seat by rememberSaveable(initial?.id ?: 0L) { mutableStateOf(initial?.seat.orEmpty()) }
    var note by rememberSaveable(initial?.id ?: 0L) { mutableStateOf(initial?.note.orEmpty()) }
    var error by remember { mutableStateOf<String?>(null) }
    val titleRequired = stringResource(R.string.events_title_required)
    val invalidDate = stringResource(R.string.events_invalid_date)
    val invalidTime = stringResource(R.string.events_invalid_time)

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                stringResource(
                    if (initial == null) R.string.events_new_exam
                    else R.string.events_edit_exam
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
                    label = { Text(stringResource(R.string.events_field_title)) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                DatePickerField(
                    value = date,
                    onValueChange = { date = it },
                    label = stringResource(R.string.events_field_date),
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = time,
                    onValueChange = { time = it },
                    label = { Text(stringResource(R.string.events_field_time)) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = location,
                    onValueChange = { location = it },
                    label = { Text(stringResource(R.string.events_field_location)) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = seat,
                    onValueChange = { seat = it },
                    label = { Text(stringResource(R.string.events_field_seat)) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = note,
                    onValueChange = { note = it },
                    label = { Text(stringResource(R.string.events_field_note)) },
                    modifier = Modifier.fillMaxWidth(),
                )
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
                val parsedDate = runCatching { LocalDate.parse(date) }.getOrNull()
                if (parsedDate == null) {
                    error = invalidDate
                    return@TextButton
                }
                val parsedTime = runCatching {
                    LocalTime.parse(time, DateTimeFormatter.ofPattern("H:mm"))
                }.getOrNull()
                if (parsedTime == null) {
                    error = invalidTime
                    return@TextButton
                }
                val examAt = LocalDateTime.of(parsedDate, parsedTime)
                    .atZone(ZoneId.systemDefault())
                    .toInstant()
                    .toEpochMilli()
                val now = System.currentTimeMillis()
                onSave(
                    ExamEntity(
                        id = initial?.id ?: 0L,
                        title = title.trim(),
                        examAt = examAt,
                        location = location.trim(),
                        seat = seat.trim(),
                        note = note.trim(),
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
