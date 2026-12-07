package com.imsx3d.classy.ui.screen.edit

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.CornerBasedShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.imsx3d.classy.R
import com.imsx3d.classy.data.entity.CourseColorMode
import com.imsx3d.classy.ui.component.GlasenseIconButton
import com.imsx3d.classy.ui.component.SegmentedSwitcher
import com.imsx3d.classy.ui.component.TimePickerField
import com.imsx3d.classy.ui.component.sleepyExpandEnter
import com.imsx3d.classy.ui.component.sleepyExpandExit
import com.imsx3d.classy.ui.component.sleepyIndicatorSpec
import com.imsx3d.classy.ui.theme.SleepyTheme
import com.imsx3d.classy.ui.theme.noRippleClickable
import com.imsx3d.classy.util.DateUtils
import com.imsx3d.classy.util.TimeTableUtils
import com.imsx3d.classy.ui.theme.primaryFilledButtonColors

@Composable
internal fun MeetingBlockEditor(
    title: String,
    block: MeetingBlockDraft,
    groupSourceColorHex: String,
    canRemove: Boolean,
    issues: List<String>,
    fieldShape: CornerBasedShape,
    fieldColors: androidx.compose.material3.TextFieldColors,
    maxStd: Int,
    timeJson: String,
    candidates: List<TimeTableUtils.EdgeCandidate>,
    onRemove: () -> Unit,
    onPickEdge: () -> Unit,
    onEditSlot: (node: Int, start: String, end: String) -> Unit,
    onDeselectEdge: (releasedNode: Int) -> Unit
) {
    val colors = MaterialTheme.colorScheme
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(SleepyTheme.shapes.large)
            // 错误态: errorContainer 色块底替代 error 描边 (2026-08-25 色块统一)
            // issue#9 延伸: NumberField 被夹紧时 block.clamped=true 也走 errorContainer,
            // 提示用户"输入超界被改值"
            .background(if (issues.isNotEmpty() || block.clamped) colors.errorContainer else colors.surfaceContainerHigh)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // issue#9 延伸: 用户输了超出 maxStd 的数字时显示提示, 并提供去课表管理的快捷入口
        if (block.clamped) {
            Text(
                text = stringResource(
                    R.string.slot_step_clamped_hint,
                    block.startNode,
                    block.startNode + block.step - 1,
                    maxStd
                ),
                style = MaterialTheme.typography.labelSmall,
                color = colors.onErrorContainer
            )
        }
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Top
        ) {
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.labelLarge,
                    color = colors.onSurface
                )
                MeetingBlockSummary(block = block, timeJson = timeJson)
            }
            if (canRemove) {
                GlasenseIconButton(
                    icon = Icons.Outlined.Close,
                    contentDescription = stringResource(R.string.delete_slot),
                    onClick = onRemove,
                    tint = colors.onSurfaceVariant)
            }
        }

        MultiDayPicker(selectedDays = block.days.toSet(), onToggleDay = { day ->
            if (day in block.days) block.days.remove(day) else block.days.add(day)
        })

        // 标准卡: startNode/step, 1..maxStd — 普通课程主路径, 不被"非常规"折叠栏干扰
        if (!block.isIrregularNode) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                NumberField(
                    label = stringResource(R.string.start_node),
                    value = block.startNode,
                    min = 1,
                    max = maxStd,
                    modifier = Modifier.weight(1f),
                    shape = fieldShape,
                    colors = fieldColors,
                    onClamp = { block.clamped = true }
                ) { v ->
                    block.startNode = v
                    val stepCap = (maxStd - block.startNode + 1).coerceAtLeast(1)
                    if (block.step > stepCap) block.step = stepCap
                }
                NumberField(
                    label = stringResource(R.string.step_count),
                    value = block.step,
                    min = 1,
                    max = (maxStd - block.startNode + 1).coerceAtLeast(1),
                    modifier = Modifier.weight(1f),
                    shape = fieldShape,
                    colors = fieldColors,
                    onClamp = { block.clamped = true }
                ) { v -> block.step = v }
            }
        }

        // issue#23 逐卡: 非常规节次 / 非常规时间 — 收进同一折叠栏 (用户反馈 2026-09-09:
        // 平铺的"非常规"字样让用户误以为表单不能添加正常课程)
        IrregularOptionsSection(
            block = block,
            fieldShape = fieldShape,
            fieldColors = fieldColors,
            timeJson = timeJson,
            candidates = candidates,
            onPickEdge = onPickEdge,
            onEditSlot = onEditSlot,
            onDeselectEdge = onDeselectEdge
        )

        // 周次 — 每时段独立
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            NumberField(
                label = stringResource(R.string.slot_week_range) + " " + stringResource(R.string.start_week),
                value = block.startWeek,
                min = 1,
                max = 30,
                modifier = Modifier.weight(1f),
                shape = fieldShape,
                colors = fieldColors
            ) { block.startWeek = it }
            NumberField(
                label = stringResource(R.string.slot_week_range) + " " + stringResource(R.string.end_week),
                value = block.endWeek,
                min = 1,
                max = 30,
                modifier = Modifier.weight(1f),
                shape = fieldShape,
                colors = fieldColors
            ) { block.endWeek = it }
        }
        // 单双周 + 按周次 — 4 态 SegmentedSwitcher
        // 0=每周 1=单周 2=双周 3=按周次列实际指定的周（导入 type=3 单次实验课时出现）
        SegmentedSwitcher(
            options = listOf(
                0 to stringResource(R.string.week_every),
                1 to stringResource(R.string.week_odd),
                2 to stringResource(R.string.week_even),
                3 to stringResource(R.string.week_custom)
            ),
            selected = block.weekType,
            onSelect = { block.weekType = it },
            modifier = Modifier.fillMaxWidth()
        )

        // issue#22: 老师/地点/备注下沉到每时段独立编辑 — 同名同周次不同地点时不再相互覆盖
        TextField(
            value = block.teacherState,
            onValueChange = { block.teacherState = it },
            label = { Text(stringResource(R.string.course_teacher)) },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
            shape = fieldShape,
            colors = fieldColors
        )
        TextField(
            value = block.roomState,
            onValueChange = { block.roomState = it },
            label = { Text(stringResource(R.string.course_room)) },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
            shape = fieldShape,
            colors = fieldColors
        )
        TextField(
            value = block.noteState,
            onValueChange = { block.noteState = it },
            label = { Text(stringResource(R.string.course_note)) },
            modifier = Modifier.fillMaxWidth(),
            minLines = 2,
            maxLines = 4,
            shape = fieldShape,
            colors = fieldColors
        )

        // 颜色 — 三态(GROUP 跟组 / AUTO 自动 / CUSTOM 自定义); 改组色入口在
        // 基础信息卡组色节, 逐卡 OFF 态仅显示组色
        ColorSection(
            block = block,
            groupSourceColorHex = groupSourceColorHex
        )

        if (issues.isNotEmpty()) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                issues.forEach { issue ->
                    Text(
                        text = issue,
                        style = MaterialTheme.typography.labelSmall,
                        color = colors.error
                    )
                }
            }
        }
    }
}

/**
 * 卡头采用两行可扫读摘要：
 * 1. 上课日 + 周次范围 + 周次类型；
 * 2. 节次/自定时间 + 已填写的老师和地点。
 *
 * 摘要直接读取 [MeetingBlockDraft] 的 Compose 状态，因此用户修改下面任一字段时会立即更新。
 */
@Composable
internal fun MeetingBlockSummary(block: MeetingBlockDraft, timeJson: String) {
    val colors = MaterialTheme.colorScheme
    val context = LocalContext.current

    val daysText = if (block.days.isEmpty()) {
        stringResource(R.string.select_at_least_one_day)
    } else {
        block.days.sorted().joinToString(" / ") { DateUtils.localizedDay(it, context) }
    }
    val weekRangeText = if (block.startWeek == block.endWeek) {
        stringResource(R.string.slot_summary_week_single, block.startWeek)
    } else {
        stringResource(R.string.slot_summary_week_range, block.startWeek, block.endWeek)
    }
    val weekTypeText = when (block.weekType) {
        1 -> stringResource(R.string.week_odd)
        2 -> stringResource(R.string.week_even)
        3 -> stringResource(R.string.week_custom)
        else -> stringResource(R.string.week_every)
    }
    val calendarSummary = listOf(daysText, weekRangeText, weekTypeText).joinToString(" · ")

    val effectiveRange = block.effectiveRange(timeJson)
    val timingSummary = when {
        block.isIrregularTime -> stringResource(
            R.string.slot_summary_time_range,
            block.startTime.ifBlank { "--:--" },
            block.endTime.ifBlank { "--:--" }
        )
        block.isIrregularNode -> {
            val nodeText = stringResource(R.string.edge_node_label, block.selectedEdgeNode)
            if (effectiveRange == null) {
                nodeText
            } else {
                "$nodeText · " + stringResource(
                    R.string.slot_summary_time_range,
                    effectiveRange.first,
                    effectiveRange.second
                )
            }
        }
        block.step <= 1 -> stringResource(R.string.slot_summary_period_single, block.startNode)
        else -> stringResource(
            R.string.slot_summary_period_range,
            block.startNode,
            block.startNode + block.step - 1,
            block.step
        )
    }
    val teacherSummary = if (block.teacherState.isBlank()) {
        null
    } else {
        stringResource(R.string.slot_summary_teacher, block.teacherState.trim())
    }
    val roomSummary = if (block.roomState.isBlank()) {
        null
    } else {
        stringResource(R.string.slot_summary_room, block.roomState.trim())
    }
    val detailSummary = listOfNotNull(timingSummary, teacherSummary, roomSummary).joinToString(" · ")

    Text(
        text = calendarSummary,
        style = MaterialTheme.typography.labelSmall,
        color = colors.onSurfaceVariant,
        maxLines = 2,
        overflow = TextOverflow.Ellipsis
    )
    Text(
        text = detailSummary,
        style = MaterialTheme.typography.bodySmall,
        color = colors.onSurfaceVariant,
        maxLines = 2,
        overflow = TextOverflow.Ellipsis
    )
}

/** 非常规选项折叠栏 (用户反馈 2026-09-09): 「非常规节次」「非常规时间」两个开关
 *  绑到一起收进可展开区块, 默认折叠 — 普通课程用户不再被平铺的"非常规"字样干扰。
 *  展开模式沿用仓库既有写法 (EditTableScreen 节次时间表 / SettingsCards.SettingsCard):
 *  ExpandMore chevron 随展开旋转 180f + AnimatedVisibility 高度/淡入动画。
 *  编辑已启用任一非常规项的卡时自动展开 (irregularOptionsExpanded 由构造参数派生),
 *  收起但已启用选项时栏头露出摘要, 用户能看见"这里有东西开着"。 */
@Composable
internal fun IrregularOptionsSection(
    block: MeetingBlockDraft,
    fieldShape: CornerBasedShape,
    fieldColors: androidx.compose.material3.TextFieldColors,
    timeJson: String,
    candidates: List<TimeTableUtils.EdgeCandidate>,
    onPickEdge: () -> Unit,
    onEditSlot: (node: Int, start: String, end: String) -> Unit,
    onDeselectEdge: (releasedNode: Int) -> Unit
) {
    val colors = MaterialTheme.colorScheme
    val arrowRotation by animateFloatAsState(
        targetValue = if (block.irregularOptionsExpanded) 180f else 0f,
        animationSpec = sleepyIndicatorSpec(),
        label = "irregular-options-arrow"
    )
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(SleepyTheme.shapes.medium)
            .background(colors.surfaceContainerHighest)
    ) {
        // 栏头: 标题 + 摘要 + chevron, 整行可点
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .noRippleClickable { block.irregularOptionsExpanded = !block.irregularOptionsExpanded }
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(
                    text = stringResource(R.string.irregular_options_section),
                    style = MaterialTheme.typography.labelLarge,
                    color = colors.onSurface
                )
                Text(
                    text = if (block.irregularOptionsExpanded) {
                        stringResource(R.string.irregular_options_section_sub)
                    } else {
                        irregularOptionsSummary(
                            isIrregularNode = block.isIrregularNode,
                            isIrregularTime = block.isIrregularTime,
                            startTime = block.startTime,
                            endTime = block.endTime,
                            nodeSwitchLabel = stringResource(R.string.irregular_node_switch),
                            edgeNodeLabel = if (block.selectedEdgeNode != 0) {
                                stringResource(R.string.edge_node_label, block.selectedEdgeNode)
                            } else {
                                ""
                            },
                            timeSwitchLabel = stringResource(R.string.irregular_time_switch)
                        ).ifBlank { stringResource(R.string.irregular_options_section_sub) }
                    },
                    style = MaterialTheme.typography.labelSmall,
                    color = colors.onSurfaceVariant,
                    maxLines = 2
                )
            }
            Icon(
                Icons.Outlined.ExpandMore,
                contentDescription = null,
                tint = colors.onSurfaceVariant,
                modifier = Modifier
                    .size(20.dp)
                    .rotate(arrowRotation)
            )
        }
        AnimatedVisibility(
            visible = block.irregularOptionsExpanded,
            enter = sleepyExpandEnter(),
            exit = sleepyExpandExit()
        ) {
            Column(
                modifier = Modifier.padding(start = 12.dp, end = 12.dp, bottom = 12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // issue#23 逐卡: 开关一 — 非常规节次 (§4 逐卡开关设计, 行为原样保留)
                SwitchRow(
                    label = stringResource(R.string.irregular_node_switch),
                    sub = stringResource(R.string.irregular_node_switch_sub),
                    checked = block.isIrregularNode,
                    onCheckedChange = { on ->
                        if (on) {
                            block.isIrregularNode = true
                            onPickEdge()
                        } else {
                            val released = block.selectedEdgeNode
                            block.isIrregularNode = false
                            block.selectedEdgeNode = 0
                            onDeselectEdge(released)
                        }
                        block.clamped = false
                    }
                )

                if (block.isIrregularNode) {
                    // 非常规节次卡: 槽位摘要 + 换一个节次 + 已有槽位默认时间编辑入口
                    val selected = candidates.firstOrNull { it.node == block.selectedEdgeNode }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = if (selected != null && selected.exists) {
                                stringResource(
                                    R.string.edge_node_range,
                                    selected.node,
                                    selected.start,
                                    selected.end
                                )
                            } else {
                                stringResource(R.string.edge_node_label, block.selectedEdgeNode)
                            },
                            style = MaterialTheme.typography.bodyMedium,
                            color = colors.onSurface,
                            modifier = Modifier.weight(1f)
                        )
                        if (selected != null && selected.exists) {
                            GlasenseIconButton(
                                icon = Icons.Outlined.Edit,
                                contentDescription = stringResource(R.string.irregular_slot_edit_title),
                                onClick = { onEditSlot(selected.node, selected.start, selected.end) },
                                tint = colors.onSurfaceVariant
                                                                )
                        }
                    }
                }

                // issue#23 逐卡: 开关二 — 非常规时间 (行为原样保留)
                SwitchRow(
                    label = stringResource(R.string.irregular_time_switch),
                    sub = stringResource(R.string.irregular_time_switch_sub),
                    checked = block.isIrregularTime,
                    onCheckedChange = { on ->
                        if (on) {
                            block.isIrregularTime = true
                            if (block.startTime.isBlank() || block.endTime.isBlank()) {
                                // 首次开启: 预填本卡生效时间 (槽位默认 / 标准节次时间), 见 §4 B 规则
                                val r = block.effectiveRange(timeJson)
                                if (r != null) {
                                    block.startTime = r.first
                                    block.endTime = r.second
                                }
                            }
                            if (block.durationText.isBlank()) {
                                block.durationText = minutesBetween(block.startTime, block.endTime)?.toString() ?: ""
                            }
                        } else {
                            // 关闭覆盖时间 → 回落槽位默认 / 标准节次时间
                            block.startTime = ""
                            block.endTime = ""
                            block.durationText = ""
                        }
                    }
                )
                if (block.isIrregularTime) {
                    // §2.4 B 规则: 起止/时长三输入, 最后编辑的输入对为权威 — 改起止重算时长,
                    // 改时长反推结束时间; 三者都允许填写
                    com.imsx3d.classy.ui.component.AdaptiveTimeRangeFields(
                        start = block.startTime,
                        end = block.endTime,
                        startLabel = stringResource(R.string.start_time),
                        endLabel = stringResource(R.string.end_time),
                        onStartChange = { v ->
                            block.startTime = v
                            block.durationText = minutesBetween(block.startTime, block.endTime)?.toString() ?: ""
                        },
                        onEndChange = { v ->
                            block.endTime = v
                            block.durationText = minutesBetween(block.startTime, block.endTime)?.toString() ?: ""
                        }
                    )
                    NumberField(
                        label = stringResource(R.string.irregular_duration_label),
                        value = block.durationText.toIntOrNull() ?: 0,
                        min = 1,
                        max = 24 * 60,
                        modifier = Modifier.fillMaxWidth(),
                        shape = fieldShape,
                        colors = fieldColors
                    ) { mins ->
                        if (mins > 0) {
                            block.durationText = mins.toString()
                            parseHm(block.startTime)?.let { s ->
                                val end = s.plusMinutes(mins.toLong())
                                block.endTime = end.toString()
                            }
                            val diff = minutesBetween(block.startTime, block.endTime)
                            if (diff != null && diff != mins) {
                                // plusMinutes 跨午夜会把 end 翻到次日, 回退清空交由校验报错
                                block.endTime = ""
                                block.durationText = ""
                            }
                        }
                    }
                }
            }
        }
    }
}

/** issue#23 §2.2 候选弹层: Before 组升序 + After 组升序, 已有槽位显示默认时间,
 *  「新建」候选点击后进入 NewEdgeSlotDialog 填时间 */
@Composable
internal fun EdgeCandidatePickerDialog(
    candidates: List<TimeTableUtils.EdgeCandidate>,
    onPickExisting: (Int) -> Unit,
    onPickNew: (TimeTableUtils.EdgeCandidate) -> Unit,
    onDismiss: () -> Unit
) {
    val colors = MaterialTheme.colorScheme
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.irregular_node_pick)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                candidates.forEach { c ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(SleepyTheme.shapes.medium)
                            .background(
                                if (c.exists) MaterialTheme.colorScheme.secondaryContainer
                                else MaterialTheme.colorScheme.surfaceContainerHighest
                            )
                            .noRippleClickable {
                                if (c.exists) onPickExisting(c.node) else onPickNew(c)
                            }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (c.exists) {
                                stringResource(
                                    R.string.edge_node_range,
                                    c.node,
                                    c.start,
                                    c.end
                                )
                            } else {
                                stringResource(R.string.irregular_node_new, c.node)
                            },
                            style = MaterialTheme.typography.bodyMedium,
                            color = if (c.exists) colors.onSecondaryContainer else colors.onSurface
                        )
                    }
                }
            }
        },
        confirmButton = {
            // 2026-09-16 用户: 裸 TextButton 无边界无色块 — 色块按钮
            Button(
                onClick = onDismiss,
                shape = SleepyTheme.Buttons.shape,
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.secondaryContainer,
                    contentColor = MaterialTheme.colorScheme.onSecondaryContainer
                )
            ) { Text(stringResource(R.string.cancel), maxLines = 1) }
        }
    )
}

/** issue#23: 新建槽位 — 输入起止时间后加入 pendingEdgeInserts (保存时写回课表) */
@Composable
internal fun NewEdgeSlotDialog(
    candidate: TimeTableUtils.EdgeCandidate,
    onConfirm: (start: String, end: String) -> Unit,
    onDismiss: () -> Unit
) {
    var start by remember { mutableStateOf("") }
    var end by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.irregular_node_new_title, candidate.node)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                TimePickerField(
                    value = start,
                    onValueChange = { start = it },
                    label = stringResource(R.string.edge_insert_start_label),
                    modifier = Modifier.fillMaxWidth()
                )
                TimePickerField(
                    value = end,
                    onValueChange = { end = it },
                    label = stringResource(R.string.edge_insert_end_label),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            // 2026-09-16 用户: 裸 TextButton 无边界无色块 — 色块按钮
            Button(
                colors = primaryFilledButtonColors(),
                enabled = parseHm(start) != null && parseHm(end) != null,
                onClick = { onConfirm(start, end) },
                shape = SleepyTheme.Buttons.shape
            ) { Text(stringResource(R.string.edge_insert_ok), maxLines = 1) }
        },
        dismissButton = {
            Button(
                onClick = onDismiss,
                shape = SleepyTheme.Buttons.shape,
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.secondaryContainer,
                    contentColor = MaterialTheme.colorScheme.onSecondaryContainer
                )
            ) { Text(stringResource(R.string.cancel), maxLines = 1) }
        }
    )
}

/** issue#23 §2.5: 已有槽位默认时间编辑 — 全局生效于所有引用该槽位的课程 */
@Composable
internal fun SlotEditDialog(
    node: Int,
    initialStart: String,
    initialEnd: String,
    onConfirm: (start: String, end: String) -> Unit,
    onDismiss: () -> Unit
) {
    var start by remember(node) { mutableStateOf(initialStart) }
    var end by remember(node) { mutableStateOf(initialEnd) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.irregular_slot_edit_title, node)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                TimePickerField(
                    value = start,
                    onValueChange = { start = it },
                    label = stringResource(R.string.edge_insert_start_label),
                    modifier = Modifier.fillMaxWidth()
                )
                TimePickerField(
                    value = end,
                    onValueChange = { end = it },
                    label = stringResource(R.string.edge_insert_end_label),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            // 2026-09-16 用户: 裸 TextButton 无边界无色块 — 色块按钮
            Button(
                colors = primaryFilledButtonColors(),
                enabled = parseHm(start) != null && parseHm(end) != null,
                onClick = { onConfirm(start, end) },
                shape = SleepyTheme.Buttons.shape
            ) { Text(stringResource(R.string.edge_insert_ok), maxLines = 1) }
        },
        dismissButton = {
            Button(
                onClick = onDismiss,
                shape = SleepyTheme.Buttons.shape,
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.secondaryContainer,
                    contentColor = MaterialTheme.colorScheme.onSecondaryContainer
                )
            ) { Text(stringResource(R.string.cancel), maxLines = 1) }
        }
    )
}
