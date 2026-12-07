package com.imsx3d.classy.ui.screen.imports

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context.CLIPBOARD_SERVICE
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringArrayResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import com.imsx3d.classy.R
import com.imsx3d.classy.ui.component.ImportReviewPage
import com.imsx3d.classy.ui.component.SettingsGroupRow
import com.imsx3d.classy.ui.theme.SleepyTheme
import com.imsx3d.classy.ui.theme.noRippleClickable

@Composable
internal fun ImportMethodRow(
    icon: ImageVector,
    label: String,
    trailing: ImageVector? = null,
    onClick: () -> Unit
) {
    val colors = MaterialTheme.colorScheme
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(SleepyTheme.shapes.medium)
            .noRippleClickable(onClick)
            .padding(vertical = 10.dp, horizontal = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(36.dp)
                .clip(SleepyTheme.shapes.medium)
                .background(colors.primaryContainer),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = colors.onPrimaryContainer,
                modifier = Modifier.size(20.dp)
            )
        }
        Text(
            text = label,
            style = MaterialTheme.typography.bodyLarge,
            color = colors.onSurface,
            modifier = Modifier
                .weight(1f)
                .padding(start = 14.dp)
        )
        if (trailing != null) {
            Icon(
                imageVector = trailing,
                contentDescription = null,
                tint = colors.onSurfaceVariant
            )
        }
    }
}

@Composable
internal fun FormatRow(name: String, desc: String, onDetail: () -> Unit) {
    SettingsGroupRow(
        title = name,
        subtitle = desc,
        onClick = onDetail,
        trailing = {
            Icon(Icons.Outlined.ChevronRight, contentDescription = null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    )
}

/**
 * 格式详情弹窗 — "支持格式"每行 ⓘ 点开。
 *
 * 文案全部来自 strings.xml (与 ScheduleParser 实际行为一一对应, 改解析器必须同步改文案):
 *  - 什么时候用: format_*_when
 *  - 识别要求:   format_*_spec (string-array, 逐条)
 *  - 示例:       format_*_example (monospace 块)
 * 纯文本格式额外带 "AI 截图转换" 区: 可复制 Prompt, 让豆包等识图生成纯文本。
 */
@Composable
internal fun FormatDetailDialog(format: ImportFormat, onDismiss: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    val context = LocalContext.current
    val aiPromptText = stringResource(R.string.ai_prompt_text)

    val titleRes = when (format) {
        ImportFormat.WAKEUP_SHARE -> R.string.format_wakeup_share
        ImportFormat.WAKEUP_JSON -> R.string.format_wakeup_json
        ImportFormat.ICS -> R.string.format_ics
        ImportFormat.CSV -> R.string.format_csv
        ImportFormat.HTML -> R.string.format_html
        ImportFormat.PLAIN -> R.string.format_plain
        ImportFormat.PLAIN_LEGACY -> R.string.format_sleepy_plain
    }
    val whenRes = when (format) {
        ImportFormat.WAKEUP_SHARE -> R.string.format_wakeup_share_when
        ImportFormat.WAKEUP_JSON -> R.string.format_wakeup_json_when
        ImportFormat.ICS -> R.string.format_ics_when
        ImportFormat.CSV -> R.string.format_csv_when
        ImportFormat.HTML -> R.string.format_html_when
        ImportFormat.PLAIN, ImportFormat.PLAIN_LEGACY -> R.string.format_plain_when
    }
    val specRes = when (format) {
        ImportFormat.WAKEUP_SHARE -> R.array.format_wakeup_share_spec
        ImportFormat.WAKEUP_JSON -> R.array.format_wakeup_json_spec
        ImportFormat.ICS -> R.array.format_ics_spec
        ImportFormat.CSV -> R.array.format_csv_spec
        ImportFormat.HTML -> R.array.format_html_spec
        ImportFormat.PLAIN, ImportFormat.PLAIN_LEGACY -> R.array.format_plain_spec
    }
    val exampleRes = when (format) {
        ImportFormat.WAKEUP_SHARE -> R.string.format_wakeup_share_example
        ImportFormat.WAKEUP_JSON -> R.string.format_wakeup_json_example
        ImportFormat.ICS -> R.string.format_ics_example
        ImportFormat.CSV -> R.string.format_csv_example
        ImportFormat.HTML -> R.string.format_html_example
        ImportFormat.PLAIN, ImportFormat.PLAIN_LEGACY -> R.string.format_plain_example
    }

    ImportReviewPage(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(titleRes), style = MaterialTheme.typography.titleLarge) },
        text = {
            // UI-31d：外层 Column 包住「可滚动正文 + 色块按钮行」——
            // M3 弹窗的 text 槽是 Box，直接放两个兄弟会叠在一起。
            Column {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    ,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = stringResource(whenRes),
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.onSurfaceVariant
                )
                Text(
                    text = stringResource(R.string.format_help_spec),
                    style = MaterialTheme.typography.labelLarge,
                    color = colors.onSurface
                )
                stringArrayResource(specRes).forEach { item ->
                    Row {
                        Text(
                            text = "•",
                            style = MaterialTheme.typography.bodyMedium,
                            color = colors.primary,
                            modifier = Modifier.padding(end = 8.dp)
                        )
                        Text(
                            text = item,
                            style = MaterialTheme.typography.bodyMedium,
                            color = colors.onSurfaceVariant
                        )
                    }
                }
                Text(
                    text = stringResource(R.string.format_help_example),
                    style = MaterialTheme.typography.labelLarge,
                    color = colors.onSurface
                )
                Text(
                    // strings.xml 里 \n/\t 是字面两字符(formatted="false"), 渲染前手动还原 —
                    // 与下方 ai_prompt_text 同一约定; 否则示例挤成一行, 用户没法照着写
                    text = stringResource(exampleRes)
                        .replace("\\n", "\n")
                        .replace("\\t", "\t"),
                    style = MaterialTheme.typography.bodySmall.copy(fontFamily = FontFamily.Monospace),
                    color = colors.onSurface,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(SleepyTheme.shapes.medium)
                        .background(colors.surfaceContainer)
                        .padding(12.dp)
                )
                // 纯文本独有: AI 截图转换 Prompt (可复制)
                if (format == ImportFormat.PLAIN) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(SleepyTheme.shapes.large)
                            .background(colors.primaryContainer)
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = stringResource(R.string.ai_prompt_title),
                            style = MaterialTheme.typography.labelLarge,
                            color = colors.onPrimaryContainer
                        )
                        Text(
                            text = stringResource(R.string.ai_prompt_hint),
                            style = MaterialTheme.typography.bodyMedium,
                            color = colors.onPrimaryContainer
                        )
                        Text(
                            text = stringResource(R.string.ai_prompt_text).replace("\\n", "\n"),
                            style = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Monospace),
                            color = colors.onPrimaryContainer,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(SleepyTheme.shapes.medium)
                                .background(colors.surfaceContainer)
                                .padding(10.dp)
                        )
                        // 2026-08-25 用户指令: 全 app 纯色块禁描线 — 用 surface 色块按钮, 非 OutlinedButton
                        Button(
                            onClick = {
                                val cm = context.getSystemService(CLIPBOARD_SERVICE) as ClipboardManager
                                cm.setPrimaryClip(
                                    ClipData.newPlainText(
                                        "prompt",
                                        aiPromptText
                                            .replace("\\n", "\n")
                                            .replace("\\t", "\t")
                                            .replace("&lt;", "<")
                                            .replace("&gt;", ">")
                                            .replace("&amp;", "&")
                                    )
                                )
                            },
                            modifier = Modifier.fillMaxWidth().height(SleepyTheme.Buttons.regularHeight),
                            shape = SleepyTheme.Buttons.shape,
                            colors = ButtonDefaults.buttonColors(
                                // 纯文字伪按钮不可接受：用 primaryContainer 色块和背景拉开层级，仍不加描边
                                containerColor = colors.primaryContainer,
                                contentColor = colors.onPrimaryContainer
                            )
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.ContentCopy,
                                contentDescription = null,
                                tint = colors.onPrimaryContainer,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(stringResource(R.string.copy_prompt), color = colors.onPrimaryContainer)
                        }
                    }
                }
            }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text(stringResource(R.string.format_help_close)) }
        }
    )
}
