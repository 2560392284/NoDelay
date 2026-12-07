package com.imsx3d.classy.ui.screen.imports

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import com.imsx3d.classy.R
import com.imsx3d.classy.ui.component.ImportReviewPage
import com.imsx3d.classy.ui.component.SettingsGroupRow
import com.imsx3d.classy.ui.component.settingsCard
import com.imsx3d.classy.ui.theme.SleepyTheme
import com.imsx3d.classy.util.DateUtils

@Composable
internal fun ImportPreviewDialog(
    preview: ImportPreview,
    busy: Boolean,
    onDismiss: () -> Unit,
    onApply: (ImportApplyMode) -> Unit
) {
    val colors = MaterialTheme.colorScheme
    ImportReviewPage(
        onDismissRequest = onDismiss,
        busy = busy,
        title = {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(stringResource(R.string.import_preview_title), style = MaterialTheme.typography.titleLarge)
                if (preview.targetTableId == 0L) {
                    Text(
                        text = stringResource(R.string.import_new_table_hint),
                        style = MaterialTheme.typography.bodyMedium,
                        color = colors.primary
                    )
                } else {
                    Text(
                        text = stringResource(R.string.import_target_table, preview.targetTableName),
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant
                    )
                }
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    PreviewMetricCard(
                        label = stringResource(R.string.import_courses),
                        value = preview.incomingCount.toString(),
                        bg = colors.primaryContainer,
                        fg = colors.onPrimaryContainer,
                        modifier = Modifier.weight(1f)
                    )
                    if (preview.targetTableId != 0L) {
                        PreviewMetricCard(
                            label = stringResource(R.string.import_conflicts),
                            value = preview.conflictCount.toString(),
                            bg = if (preview.conflictCount > 0) colors.errorContainer else colors.secondaryContainer,
                            fg = if (preview.conflictCount > 0) colors.onErrorContainer else colors.onSecondaryContainer,
                            modifier = Modifier.weight(1f)
                        )
                        PreviewMetricCard(
                            label = stringResource(R.string.import_appendable),
                            value = preview.cleanCount.toString(),
                            bg = colors.tertiaryContainer,
                            fg = colors.onTertiaryContainer,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .settingsCard(colors.surfaceContainer)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    PreviewInfoRow(stringResource(R.string.import_table_name), preview.parseResult.tableName)
                    PreviewInfoRow(stringResource(R.string.import_start_date), preview.parseResult.startDate)
                    if (preview.targetTableId != 0L) {
                        PreviewInfoRow(
                            stringResource(R.string.import_suggestion),
                            when {
                                preview.conflictCount == 0 -> stringResource(R.string.import_no_conflict)
                                else -> stringResource(R.string.import_conflict_count, preview.conflictCount)
                            }
                        )
                    }
                }
                if (preview.multiLocationWarnings.isNotEmpty()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(SleepyTheme.shapes.large)
                            .background(colors.secondaryContainer)
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = stringResource(R.string.import_multi_location_warning),
                            style = MaterialTheme.typography.titleSmall,
                            color = colors.onSecondaryContainer
                        )
                        preview.multiLocationWarnings.take(5).forEach { warning ->
                            Text(
                                text = "• $warning",
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.onSecondaryContainer
                            )
                        }
                        if (preview.multiLocationWarnings.size > 5) {
                            Text(
                                text = stringResource(
                                    R.string.more_unexpanded,
                                    preview.multiLocationWarnings.size - 5
                                ),
                                style = MaterialTheme.typography.labelSmall,
                                color = colors.onSecondaryContainer
                            )
                        }
                    }
                }
                if (preview.conflicts.isNotEmpty()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .settingsCard(colors.surfaceContainer)
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = stringResource(R.string.import_conflicts),
                            style = MaterialTheme.typography.titleSmall,
                            color = colors.onSurface
                        )
                        preview.conflicts.take(3).forEach { conflict ->
                            Text(
                                text = "• ${conflict.incoming.courseName} ↔ ${conflict.existing.courseName}（${DateUtils.localizedDay(conflict.incoming.day, LocalContext.current)} ${conflict.incoming.shortNodeString(LocalContext.current)}）",
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.onSurfaceVariant
                            )
                        }
                        if (preview.conflicts.size > 3) {
                            Text(
                                text = stringResource(R.string.import_conflict_more, preview.conflicts.size - 3),
                                style = MaterialTheme.typography.labelSmall,
                                color = colors.onSurfaceVariant
                            )
                        }
                    }
                }
                // 防呆: 输入里有行没解析成功 → 明确告诉用户哪些行被跳过, 不静默丢
                val dropped = preview.parseResult.droppedLines
                if (dropped.isNotEmpty()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(SleepyTheme.shapes.large)
                            .background(colors.errorContainer)
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = stringResource(R.string.import_dropped_title, dropped.size),
                            style = MaterialTheme.typography.titleSmall,
                            color = colors.onErrorContainer
                        )
                        Text(
                            text = stringResource(R.string.import_dropped_hint),
                            style = MaterialTheme.typography.bodyMedium,
                            color = colors.onErrorContainer
                        )
                        dropped.take(3).forEach { line ->
                            Text(
                                text = "• $line",
                                style = MaterialTheme.typography.bodySmall.copy(fontFamily = FontFamily.Monospace),
                                color = colors.onErrorContainer
                            )
                        }
                        if (dropped.size > 3) {
                            Text(
                                text = stringResource(R.string.import_conflict_more, dropped.size - 3),
                                style = MaterialTheme.typography.labelSmall,
                                color = colors.onErrorContainer
                            )
                        }
                    }
                }
                // sleepy-v1 (§7.3): 表级提示(非行级) — T行钳制/节点抬升/chk不符/n=不符/二次表头
                val warnings = preview.parseResult.warnings
                if (warnings.isNotEmpty()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(SleepyTheme.shapes.large)
                            .background(colors.secondaryContainer)
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = stringResource(R.string.import_warnings_title),
                            style = MaterialTheme.typography.titleSmall,
                            color = colors.onSecondaryContainer
                        )
                        warnings.take(4).forEach { line ->
                            Text(
                                text = "• $line",
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.onSecondaryContainer
                            )
                        }
                        if (warnings.size > 4) {
                            Text(
                                text = stringResource(R.string.import_conflict_more, warnings.size - 4),
                                style = MaterialTheme.typography.labelSmall,
                                color = colors.onSecondaryContainer
                            )
                        }
                    }
                }
            }
            Spacer(Modifier.height(16.dp))
            Column(Modifier.fillMaxWidth().settingsCard(colors.surfaceContainer)) {
                val choices = if (preview.targetTableId == 0L) {
                    listOf(ImportApplyMode.ImportAsNew to R.string.import_as_new)
                } else listOf(
                    ImportApplyMode.ImportAsNew to R.string.import_as_new,
                    ImportApplyMode.AppendNonConflict to R.string.import_append_only,
                    ImportApplyMode.AppendAsNew to R.string.import_append_as_new,
                    ImportApplyMode.AppendAll to R.string.import_append_conflict,
                    ImportApplyMode.ReplaceCurrent to R.string.import_overwrite
                )
                choices.forEach { (mode, label) ->
                    SettingsGroupRow(
                        title = stringResource(label),
                        titleColor = if (mode == ImportApplyMode.ReplaceCurrent || mode == ImportApplyMode.AppendAll)
                            colors.error else colors.onSurface,
                        onClick = if (busy) null else ({ onApply(mode) }),
                        trailing = if (mode == ImportApplyMode.AppendAll || mode == ImportApplyMode.AppendNonConflict) null
                            else { { Icon(Icons.Outlined.ChevronRight, contentDescription = null) } }
                    )
                }
            }

        },
        confirmButton = {
            TextButton(onClick = onDismiss, enabled = !busy, modifier = Modifier.fillMaxWidth()) {
                Text(stringResource(R.string.cancel))
            }
        }
    )
}

@Composable
internal fun PreviewMetricCard(
    label: String,
    value: String,
    bg: Color,
    fg: Color,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(SleepyTheme.shapes.large)
            .background(bg)
            .padding(vertical = 12.dp, horizontal = 10.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Text(text = label, style = MaterialTheme.typography.labelSmall, color = fg.copy(alpha = SleepyTheme.Alpha.highContent))
        Text(text = value, style = MaterialTheme.typography.titleLarge, color = fg)
    }
}

@Composable
internal fun PreviewInfoRow(label: String, value: String) {
    val colors = MaterialTheme.colorScheme
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(text = label, style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant)
        Text(text = value, style = MaterialTheme.typography.bodyMedium, color = colors.onSurface)
    }
}
