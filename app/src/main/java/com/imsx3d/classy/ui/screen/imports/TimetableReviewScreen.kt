package com.imsx3d.classy.ui.screen.imports

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.imsx3d.classy.R
import com.imsx3d.classy.ui.component.GlasenseButton
import com.imsx3d.classy.ui.theme.SleepyTheme
import com.imsx3d.classy.ui.theme.primaryFilledButtonColors
import com.imsx3d.classy.util.TableTimetableOcr

/**
 * 表格课表逐格校对页。
 *
 * 为什么不做成「把识别结果塞进文本框让用户自己找错」：识别率只有六成左右，
 * 用户在大段文字里定位「针交学 应该是 针灸学」很费劲。
 * 这里一屏一格，上面是原图里这一格的放大照片，下面是可编辑字段，对照着改即可。
 *
 * 星期和节次来自格子坐标（不是识别结果），可靠性高，所以做成只读。
 */
@Composable
fun TimetableReviewScreen(
    initial: List<TableTimetableOcr.CellResult>,
    onCancel: () -> Unit,
    onFinished: (List<TableTimetableOcr.CellResult>) -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val fieldColors = SleepyTheme.fieldColors()
    var drafts by remember { mutableStateOf(initial) }
    var index by remember { mutableStateOf(0) }

    if (drafts.isEmpty()) return

    val current = drafts[index.coerceIn(0, drafts.lastIndex)]
    val dayText = dayName(current.col)
    val nodeText = nodeRange(current.row)

    fun update(transform: (TableTimetableOcr.CellResult) -> TableTimetableOcr.CellResult) {
        if (index !in drafts.indices) return
        drafts = drafts.toMutableList().also { list -> list[index] = transform(list[index]) }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.background)
            .windowInsetsPadding(WindowInsets.statusBars)
            // 键盘弹出时把内容整体顶起：否则底部的「下一格」会被键盘完全挡住
            .imePadding()
    ) {
        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    modifier = Modifier
                        .clip(SleepyTheme.shapes.medium)
                        .padding(vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        Icons.AutoMirrored.Outlined.ArrowBack,
                        contentDescription = null,
                        tint = colors.onSurfaceVariant,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(Modifier.width(2.dp))
                    Text(
                        stringResource(R.string.back),
                        style = MaterialTheme.typography.bodyMedium,
                        color = colors.onSurfaceVariant
                    )
                }
                Spacer(Modifier.weight(1f))
                TextButton(onClick = onCancel) {
                    Text(stringResource(R.string.review_exit))
                }
            }

            Spacer(Modifier.height(14.dp))
            Text(
                stringResource(R.string.review_title),
                style = MaterialTheme.typography.headlineLarge,
                color = colors.onSurface
            )
            Spacer(Modifier.height(4.dp))
            Text(
                stringResource(R.string.review_subtitle),
                style = MaterialTheme.typography.bodyMedium,
                color = colors.onSurfaceVariant
            )

            Spacer(Modifier.height(16.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    stringResource(R.string.review_progress, index + 1, drafts.size),
                    style = MaterialTheme.typography.labelMedium,
                    color = colors.onSurfaceVariant
                )
                Spacer(Modifier.weight(1f))
                Text(
                    stringResource(R.string.review_left, drafts.size - index - 1),
                    style = MaterialTheme.typography.labelMedium,
                    color = colors.onSurfaceVariant
                )
            }
            Spacer(Modifier.height(8.dp))
            // 自己画 4dp 进度条：M3 的 LinearProgressIndicator 在不同版本里参数差异大，这里只要一条细线
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(4.dp)
                    .clip(RoundedCornerShape(2.dp))
                    .background(colors.surfaceContainerHighest)
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth((index + 1).toFloat() / drafts.size)
                        .height(4.dp)
                        .background(colors.primary)
                )
            }

            // 原图：240dp 高，占据上半屏，方便和下面的字段逐行对照
            Spacer(Modifier.height(16.dp))
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(colors.surfaceContainer)
                    .padding(10.dp)
            ) {
                Image(
                    bitmap = current.thumbnail.asImageBitmap(),
                    contentDescription = null,
                    contentScale = ContentScale.Fit,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(240.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(colors.surfaceContainerHighest)
                )
            }

            Spacer(Modifier.height(16.dp))
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                TextField(
                    value = current.name,
                    onValueChange = { value -> update { it.copy(name = value) } },
                    label = { Text(stringResource(R.string.review_field_name)) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = SleepyTheme.fieldShape,
                    colors = fieldColors,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    TextField(
                        value = current.teacher,
                        onValueChange = { value -> update { it.copy(teacher = value) } },
                        label = { Text(stringResource(R.string.review_field_teacher)) },
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                        shape = SleepyTheme.fieldShape,
                        colors = fieldColors,
                    )
                    TextField(
                        value = current.room,
                        onValueChange = { value -> update { it.copy(room = value) } },
                        label = { Text(stringResource(R.string.review_field_room)) },
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                        shape = SleepyTheme.fieldShape,
                        colors = fieldColors,
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    TextField(
                        value = current.weeks,
                        onValueChange = { value -> update { it.copy(weeks = value) } },
                        label = { Text(stringResource(R.string.review_field_weeks)) },
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                        shape = SleepyTheme.fieldShape,
                        colors = fieldColors,
                    )
                    ReadOnlyField(
                        label = stringResource(R.string.review_field_slot),
                        value = "$dayText $nodeText",
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            Spacer(Modifier.height(10.dp))
            Text(
                stringResource(R.string.review_hint),
                style = MaterialTheme.typography.bodySmall,
                color = colors.onSurfaceVariant
            )
            Spacer(Modifier.height(16.dp))
        }

        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            GlasenseButton(
                text = stringResource(R.string.review_prev),
                onClick = { if (index > 0) index-- },
                enabled = index > 0,
                modifier = Modifier.weight(1f)
            )
            if (index >= drafts.lastIndex) {
                GlasenseButton(
                    text = stringResource(R.string.review_finish),
                    onClick = { onFinished(drafts) },
                    primary = true,
                    modifier = Modifier.weight(1f)
                )
            } else {
                GlasenseButton(
                    text = stringResource(R.string.review_next),
                    onClick = { index++ },
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}

@Composable
private fun ReadOnlyField(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
) {
    val colors = MaterialTheme.colorScheme
    Box(
        modifier = modifier
            .height(56.dp)
            .clip(SleepyTheme.fieldShape)
            .border(1.dp, colors.outlineVariant, SleepyTheme.fieldShape)
            .padding(horizontal = 16.dp),
        contentAlignment = Alignment.CenterStart
    ) {
        Column {
            Text(
                label,
                style = MaterialTheme.typography.labelSmall,
                color = colors.onSurfaceVariant
            )
            Spacer(Modifier.height(2.dp))
            Text(
                value,
                style = MaterialTheme.typography.bodyLarge,
                color = colors.onSurfaceVariant,
                fontWeight = FontWeight.Normal
            )
        }
    }
}

private fun dayName(col: Int): String = when (col) {
    1 -> "周一"
    2 -> "周二"
    3 -> "周三"
    4 -> "周四"
    5 -> "周五"
    6 -> "周六"
    else -> "周日"
}

/** 单格的节次显示：连堂在合并前是单节，这里直接显示第几节。 */
private fun nodeRange(row: Int): String = "第 $row 节"
