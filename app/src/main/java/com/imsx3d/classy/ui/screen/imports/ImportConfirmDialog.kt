package com.imsx3d.classy.ui.screen.imports

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.imsx3d.classy.R
import com.imsx3d.classy.data.entity.SmartPeriodConfig
import com.imsx3d.classy.ui.component.DatePickerField
import com.imsx3d.classy.ui.component.DiscardChangesDialog
import com.imsx3d.classy.ui.component.DialogActionButtons
import com.imsx3d.classy.ui.component.ImportReviewPage
import com.imsx3d.classy.ui.component.ImportRoutineField
import com.imsx3d.classy.ui.component.PeriodTableOption
import com.imsx3d.classy.ui.component.resolveAutoPeriodConfig
import com.imsx3d.classy.ui.theme.SleepyTheme
import com.imsx3d.classy.util.TimeTableUtils

@Composable
internal fun ImportConfirmDialog(
    busy: Boolean,
    submitError: String?,
    startDate: String,
    tableName: String,
    timeJson: String,
    showTableName: Boolean,
    onTableNameChange: (String) -> Unit,
    onStartDateChange: (String) -> Unit,
    onTimeJsonChange: (String) -> Unit,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit,
    // v1.0.56 T6: 第三 Tab「作息表」— 绑定现有作息表直接用; null=未绑定(用解析出的节次)
    periodTableOptions: List<PeriodTableOption> = emptyList(),
    selectedPeriodTableId: Long? = null,
    onSelectPeriodTable: (Long?) -> Unit = {},
    // id -> timeJson, 绑表时确认校验/落库以表 timeJson 为真源 (用户反馈 2026-09-20 误报修复)
    periodTableTimeJsonById: Map<Long, String> = emptyMap()
) {
    val colors = MaterialTheme.colorScheme
    val context = LocalContext.current
    val fieldColors = SleepyTheme.fieldColors()
    val startDateRequiredMessage = stringResource(R.string.import_start_date_required)
    val startDateFormatMessage = stringResource(R.string.start_date_format)
    val slotTimeRequiredFormat = stringResource(R.string.slot_time_required)
    val slotTimeInvalidFormat = stringResource(R.string.slot_time_invalid)
    var rows by remember(timeJson) {
        mutableStateOf(TimeTableUtils.parseTimeSlotRows(timeJson))
    }
    // issue#28 P2: 自动模式状态必须真实持有并回传 — 旧代码没传 smartConfig/
    // onSmartConfigChange, 落到默认 no-op, "添加课间"点了没有任何反应。
    // issue#23 T5: 初值 = 共享推断从导入解析出的行播种(45 分钟主时长 + 混合时长组
    // 一并识别, 与 EditTableScreen/PeriodTableEditScreen 同规); 行不可推断
    // (缺时间/畸形/断号) → 最简默认兜底, TimeSlotEditor 保持手动模式 + 既有校验。
    var smartConfig by remember {
        mutableStateOf(
            resolveAutoPeriodConfig(rows.toList(), null)
                ?: SmartPeriodConfig(
                    totalPeriods = rows.size.coerceAtLeast(1),
                    startTime = rows.firstOrNull()?.start?.takeIf { it.isNotBlank() } ?: "08:00"
                )
        )
    }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    val baseline = rememberSaveable {
        listOf(tableName, startDate, timeJson, selectedPeriodTableId.toString())
    }
    var showDiscard by rememberSaveable { mutableStateOf(false) }
    val back: () -> Unit = {
        if (!busy) {
            if (baseline != listOf(tableName, startDate, timeJson, selectedPeriodTableId.toString())) showDiscard = true
            else onDismiss()
        }
    }
    ImportReviewPage(
        onDismissRequest = back,
        busy = busy,
        title = { Text(stringResource(R.string.import_confirm_title), color = colors.onSurface) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    text = stringResource(R.string.import_confirm_body),
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.onSurfaceVariant
                )
                if (showTableName) {
                    TextField(
                        value = tableName,
                        enabled = !busy,
                        onValueChange = onTableNameChange,
                        label = { Text(stringResource(R.string.import_table_name)) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = SleepyTheme.fieldShape,
                        colors = fieldColors
                    )
                }
                DatePickerField(
                    value = startDate,
                    enabled = !busy,
                    onValueChange = { errorMsg = null; onStartDateChange(it) },
                    label = stringResource(R.string.import_week_start),
                    modifier = Modifier.fillMaxWidth(),
                    // 只在日期错误时标红; 节次错误标到节次区(2026-09-20 反馈: 节次错也标日期框误导)
                    isError = errorMsg != null && (startDate.isBlank() ||
                        !Regex("""^\d{4}-\d{2}-\d{2}$""").matches(startDate))
                )
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        ,
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ImportRoutineField(
                        rows = rows,
                        enabled = !busy,
                        onRowsChange = { newRows ->
                            errorMsg = null
                            rows = newRows
                            onTimeJsonChange(TimeTableUtils.buildTimeJsonFromRows(newRows))
                        },
                        smartConfig = smartConfig,
                        onSmartConfigChange = { smartConfig = it },
                        // v1.0.56 T6: 第三 Tab「作息表」
                        periodTableOptions = periodTableOptions,
                        selectedPeriodTableId = selectedPeriodTableId,
                        onSelectPeriodTable = { errorMsg = null; onSelectPeriodTable(it) }
                    )
                }
            }
        },
        confirmButton = {
            DialogActionButtons(
                    confirmEnabled = !busy,
                    dismissEnabled = !busy,
                    confirmText = stringResource(R.string.import_confirm),
                    onConfirm = {
                        if (busy) return@DialogActionButtons
                        if (startDate.isBlank()) {
                            errorMsg = startDateRequiredMessage
                            return@DialogActionButtons
                        }
                        val dateRegex = Regex("""^\d{4}-\d{2}-\d{2}$""")
                        if (!dateRegex.matches(startDate)) {
                            errorMsg = startDateFormatMessage
                            return@DialogActionButtons
                        }
                        // v1.0.56 T6 修正: 绑了作息表(id>0)时以表的 timeJson 为真源;
                        // 旧代码无条件校验手动 rows, 解析源没回节次时间 → 误报「第 X 节时间不能为空」(用户反馈 2026-09-20)
                        val effectiveRows = TimeTableUtils.effectiveRowsForConfirm(
                            manualRows = rows,
                            bindId = selectedPeriodTableId,
                            tables = periodTableTimeJsonById.map { it.key to it.value }
                        )
                        val emptyRows = effectiveRows.filter { it.start.isBlank() || it.end.isBlank() }
                        if (emptyRows.isNotEmpty()) {
                            errorMsg = slotTimeRequiredFormat.format(emptyRows.first().node)
                            return@DialogActionButtons
                        }
                        val timeRegex = Regex("""^\d{2}:\d{2}$""")
                        val invalidRows = effectiveRows.filter {
                            !timeRegex.matches(it.start) || !timeRegex.matches(it.end) ||
                            it.start >= it.end
                        }
                        if (invalidRows.isNotEmpty()) {
                            errorMsg = slotTimeInvalidFormat.format(invalidRows.first().node)
                            return@DialogActionButtons
                        }
                        errorMsg = null
                        onTimeJsonChange(TimeTableUtils.buildTimeJsonFromRows(effectiveRows))
                        onConfirm()
                    },
                    dismissText = stringResource(R.string.back),
                    onDismiss = back
                )
},
error = errorMsg ?: submitError
    )
    if (showDiscard) DiscardChangesDialog(
        onKeepEditing = { showDiscard = false },
        onDiscard = { showDiscard = false; onDismiss() }
    )
}
