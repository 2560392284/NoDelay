package com.imsx3d.classy.ui.screen.edit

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
import androidx.compose.material.icons.Icons
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.CornerBasedShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.imsx3d.classy.R
import com.imsx3d.classy.ui.component.SettingsSwitchRow
import com.imsx3d.classy.ui.component.settingsCard
import com.imsx3d.classy.ui.theme.SleepyTheme
import com.imsx3d.classy.ui.theme.noRippleClickable
import com.imsx3d.classy.ui.theme.selectedSurfaceColors
import com.imsx3d.classy.util.DateUtils

@Composable
internal fun ValidationCard(issues: List<ValidationIssue>) {
    val colors = MaterialTheme.colorScheme
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(SleepyTheme.shapes.large)
            .background(colors.errorContainer)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Text(
            text = stringResource(R.string.fix_issues_first),
            style = MaterialTheme.typography.labelLarge,
            color = colors.onErrorContainer
        )
        issues.take(4).forEach { issue ->
            Text(
                text = "• ${issue.message}",
                style = MaterialTheme.typography.bodySmall,
                color = colors.onErrorContainer
            )
        }
        if (issues.size > 4) {
            Text(
                text = stringResource(R.string.more_unexpanded, issues.size - 4),
                style = MaterialTheme.typography.labelSmall,
                color = colors.onErrorContainer
            )
        }
    }
}

@Composable
internal fun CardSection(
    title: String,
    subtitle: String,
    content: @Composable () -> Unit
) {
    val colors = MaterialTheme.colorScheme
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .settingsCard(colors.surfaceContainer)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = colors.onSurface
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodyMedium,
                color = colors.onSurfaceVariant
            )
        }
        content()
    }
}

/** issue#23 逐卡: 标签 + 副标题 + Switch 的标准行 — 卡内两个非常规开关共用 */
@Composable
internal fun SwitchRow(
    label: String,
    sub: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    SettingsSwitchRow(
        title = label,
        subtitle = sub,
        checked = checked,
        onCheckedChange = onCheckedChange,
        horizontalPadding = 0.dp
    )
}

@Composable
internal fun MultiDayPicker(
    selectedDays: Set<Int>,
    onToggleDay: (Int) -> Unit
) {
    val colors = MaterialTheme.colorScheme
    // UI-4s: 选中块走共享的"选中面"取色（深色下不再实心铺浅主色 → 不刺眼、字清楚）
    val sel = selectedSurfaceColors()
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        for (row in listOf((1..4).toList(), (5..7).toList())) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                row.forEach { day ->
                    val selected = day in selectedDays
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(40.dp)
                            .clip(SleepyTheme.shapes.medium)
                            .background(if (selected) sel.container else colors.surfaceContainerHighest)
                            .noRippleClickable { onToggleDay(day) },
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = DateUtils.localizedDay(day, LocalContext.current),
                            style = MaterialTheme.typography.labelLarge,
                            color = if (selected) sel.content else colors.onSurface
                        )
                    }
                }
                if (row.size < 4) repeat(4 - row.size) { Spacer(modifier = Modifier.weight(1f)) }
            }
        }
    }
}

@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
internal fun NumberField(
    label: String,
    value: Int,
    min: Int,
    max: Int,
    modifier: Modifier = Modifier,
    shape: CornerBasedShape,
    colors: androidx.compose.material3.TextFieldColors,
    // issue#9 延伸: 输入超界 → 被 coerce 改值时回调, 让父级置 block.clamped=true
    // 必须放在 onChange 之前, 否则 trailing lambda 会自动绑给 onClamp 而漏 onChange
    onClamp: (() -> Unit)? = null,
    onChange: (Int) -> Unit
) {
    var text by remember { mutableStateOf(value.toString()) }

    // 仅在外部 value 变化且用户当前文本为空/不匹配时同步
    LaunchedEffect(value) {
        val parsed = text.toIntOrNull()
        if (parsed != value && text.isNotEmpty()) {
            text = value.toString()
        }
    }

    TextField(
        value = text,
        onValueChange = { txt ->
            text = txt
            if (txt.isEmpty()) {
                // 清空时回调最小值，保证 model 有合法值
                onChange(min)
            } else {
                val v = txt.toIntOrNull()
                if (v != null) {
                    val coerced = v.coerceIn(min, max)
                    if (coerced != v) onClamp?.invoke()
                    onChange(coerced)
                }
                // 非数字字符不回调，但保留 text 让用户继续编辑
            }
        },
        label = { Text(label) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        modifier = modifier,
        shape = shape,
        colors = colors
    )
}

// ── 课程颜色选择器 ──

@Composable
internal fun AutoColorDot(selected: Boolean, onClick: () -> Unit) {
    // IconButton 包裹 — 裸 32dp 圆点的涟漪半径过小且无 48dp 最小触达区。
    // UI-31c 说明：这是**色点选择器**（自绘圆点 + 文字），不是图标动作键，
    // 因此不并入 GlasenseIconButton —— 借 IconButton 只要它的 48dp 触达区与按压反馈。
    IconButton(onClick = onClick) {
        Box(
            modifier = Modifier
                .size(32.dp)
                .clip(CircleShape)
                .background(
                    if (selected) MaterialTheme.colorScheme.primaryContainer
                    else MaterialTheme.colorScheme.surfaceVariant
                )
        ) {
            Text(
                text = stringResource(R.string.label_from),
                style = MaterialTheme.typography.labelSmall,
                color = if (selected) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.align(Alignment.Center)
            )
        }
    }
}

@Composable
internal fun CustomColorDot(hex: String?, onClick: () -> Unit) {
    val c = if (hex != null) {
        runCatching { androidx.compose.ui.graphics.Color(android.graphics.Color.parseColor(hex)) }
            .getOrDefault(MaterialTheme.colorScheme.surfaceVariant)
    } else {
        MaterialTheme.colorScheme.surfaceVariant
    }
    // IconButton 包裹 — 裸 32dp 圆点的涟漪半径过小且无 48dp 最小触达区。
    // UI-31c 说明：这是**色点选择器**（自绘圆点 + 文字），不是图标动作键，
    // 因此不并入 GlasenseIconButton —— 借 IconButton 只要它的 48dp 触达区与按压反馈。
    IconButton(onClick = onClick) {
        Box(
            modifier = Modifier
                .size(32.dp)
                .clip(CircleShape)
                .background(c)
        ) {
            if (hex == null) {
                Text(
                    text = "＋",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.align(Alignment.Center)
                )
            }
        }
    }
}
