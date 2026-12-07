package com.imsx3d.classy.ui.screen.edit

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.unit.dp
import com.imsx3d.classy.R
import com.imsx3d.classy.data.entity.CourseColorMode
import com.imsx3d.classy.ui.component.ColorPickerDialog
import com.imsx3d.classy.ui.component.SettingsSwitchRow
import com.imsx3d.classy.ui.theme.SleepyTheme
import com.imsx3d.classy.util.CourseColorUtil

/** 组色 — 课程级色源(基础信息卡): 整组统一色的唯一编辑入口
 *  (弹调色盘+全组确认, 只写组色源; 跟随组色的节次渲染随之更新)。
 *  2026-09-15 用户令二次修正: 前面放组色一档, 各节次卡保留自己的颜色行。 */
@Composable
internal fun GroupColorSection(
    groupSourceColorHex: String,
    onChangeGroupColor: () -> Unit
) {
    val colors = MaterialTheme.colorScheme
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(
            text = stringResource(R.string.course_group_color),
            style = MaterialTheme.typography.labelLarge,
            color = colors.onSurfaceVariant
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            GroupColorSwatch(hex = groupSourceColorHex)
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = if (CourseColorUtil.hasCustomColorHex(groupSourceColorHex)) groupSourceColorHex
                else stringResource(R.string.color_group_auto),
                style = MaterialTheme.typography.labelSmall,
                color = colors.onSurfaceVariant
            )
            Spacer(modifier = Modifier.weight(1f))
            Button(
                onClick = onChangeGroupColor,
                shape = SleepyTheme.shapes.medium,
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.secondaryContainer,
                    contentColor = MaterialTheme.colorScheme.onSecondaryContainer
                )
            ) {
                Text(stringResource(R.string.change_group_color), style = MaterialTheme.typography.labelMedium)
            }
        }
    }
}

/** 颜色三态 — 开关 OFF = 跟组色(GROUP);开关 ON 后可切 AUTO/CUSTOM
 *  - GROUP(默认): colorState 留空,渲染按组色源取统一色
 *  - AUTO: 同 GROUP 但色相按块序号 + 黄金角(137.508°)发散,自动换色
 *  - CUSTOM: 用户在 ColorPickerDialog 里挑的固定 hex
 *  2026-09-15 用户令二次修正: 每张节次卡保留自己的颜色行; 改组色入口
 *  上移基础信息卡 GroupColorSection, OFF 态仅显示组色色块+hex。
 *  开关左侧文案固定「自定义颜色」(只描述开=什么, 不随开关态变)。 */
@Composable
internal fun ColorSection(
    block: MeetingBlockDraft,
    groupSourceColorHex: String
) {
    val colors = MaterialTheme.colorScheme
    val useDifferent = block.colorModeState != CourseColorMode.GROUP
    var showColorPicker by rememberSaveable { mutableStateOf(false) }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        SettingsSwitchRow(
            title = stringResource(R.string.color_custom_switch),
            checked = useDifferent,
            horizontalPadding = 0.dp,
            onCheckedChange = { on ->
                block.colorModeState = if (on) {
                    CourseColorMode.AUTO
                } else {
                    CourseColorMode.GROUP
                }
            }
        )
        if (!useDifferent) {
            // OFF = 跟随组色: 仅显示组色 (改组色入口在基础信息卡组色节)
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                GroupColorSwatch(hex = groupSourceColorHex)
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = if (CourseColorUtil.hasCustomColorHex(groupSourceColorHex)) groupSourceColorHex
                    else stringResource(R.string.color_group_auto),
                    style = MaterialTheme.typography.labelSmall,
                    color = colors.onSurfaceVariant
                )
            }
        }
        if (useDifferent) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // 自动 — 按块序号散色(渲染时由 hueForCourse 计算)
                AutoColorDot(
                    selected = block.colorModeState == CourseColorMode.AUTO,
                    onClick = {
                        block.colorModeState = CourseColorMode.AUTO
                        block.colorState = ""
                    }
                )
                // 自定义 — 弹出调色盘选固定色
                CustomColorDot(
                    hex = block.colorState.takeIf {
                        it.isNotBlank() && block.colorModeState == CourseColorMode.CUSTOM
                    },
                    onClick = { showColorPicker = true }
                )
                if (block.colorModeState == CourseColorMode.CUSTOM && block.colorState.isNotBlank()) {
                    Text(
                        text = block.colorState,
                        style = MaterialTheme.typography.labelSmall,
                        color = colors.onSurfaceVariant
                    )
                }
            }
        }
    }

    if (showColorPicker) {
        ColorPickerDialog(
            initialHex = block.colorState.ifBlank { "#FF6750A4" },
            onConfirm = { hex ->
                block.colorState = hex
                block.colorModeState = CourseColorMode.CUSTOM
                showColorPicker = false
            },
            onDismiss = { showColorPicker = false }
        )
    }
}

/** GROUP 模式组色色块 — 有自定义组色显示色块, 无则显示 AUTO 黄金角中性色 */
@Composable
internal fun GroupColorSwatch(hex: String) {
    val hasCustom = CourseColorUtil.hasCustomColorHex(hex)
    val swatchColor: Color = if (hasCustom) {
        runCatching { Color(android.graphics.Color.parseColor(hex)) }
            .getOrDefault(MaterialTheme.colorScheme.surfaceVariant)
    } else {
        MaterialTheme.colorScheme.surfaceVariant
    }
    Box(
        modifier = Modifier
            .size(20.dp)
            .clip(CircleShape)
            .background(swatchColor)
    )
}
