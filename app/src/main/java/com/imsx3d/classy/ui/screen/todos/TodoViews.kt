package com.imsx3d.classy.ui.screen.todos

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.RadioButtonUnchecked
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.imsx3d.classy.R
import com.imsx3d.classy.data.entity.TodoEntity
import com.imsx3d.classy.ui.theme.noRippleClickable
import com.imsx3d.classy.util.TodoDateUtils
import java.time.LocalDate

/** 待办页视图模式 — 列表 / 四象限；标签改为列表顶部的筛选行。 */
internal enum class TodoViewMode { LIST, QUADRANT }

/** 四象限取值 — 与 TodoEntity.quadrant 对应。 */
internal object TodoQuadrant {
    const val NONE = 0
    const val IMPORTANT_URGENT = 1
    const val IMPORTANT_NOT_URGENT = 2
    const val NOT_IMPORTANT_URGENT = 3
    const val NEITHER = 4

    val ALL = listOf(NONE, IMPORTANT_URGENT, IMPORTANT_NOT_URGENT, NOT_IMPORTANT_URGENT, NEITHER)

    @Composable
    fun label(quadrant: Int): String = stringResource(
        when (quadrant) {
            IMPORTANT_URGENT -> R.string.todos_quadrant_important_urgent
            IMPORTANT_NOT_URGENT -> R.string.todos_quadrant_important_not_urgent
            NOT_IMPORTANT_URGENT -> R.string.todos_quadrant_not_important_urgent
            NEITHER -> R.string.todos_quadrant_neither
            else -> R.string.todos_quadrant_none
        }
    )
}

/** 视图切换 — 轻量文字标签 + 选中下划线；右侧可带搜索入口。 */
@Composable
internal fun TodoViewModeChips(
    mode: TodoViewMode,
    onModeChange: (TodoViewMode) -> Unit,
    onSearchClick: (() -> Unit)? = null,
) {
    val colors = MaterialTheme.colorScheme
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(modifier = Modifier.weight(1f)) {
        TodoViewMode.entries.forEach { item ->
            val selected = mode == item
            Column(
                modifier = Modifier
                    .weight(1f)
                    .heightIn(min = 44.dp)
                    .noRippleClickable { onModeChange(item) },
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                Text(
                    text = stringResource(
                        when (item) {
                            TodoViewMode.LIST -> R.string.todos_view_list
                            TodoViewMode.QUADRANT -> R.string.todos_view_quadrant
                        }
                    ),
                    style = MaterialTheme.typography.labelLarge,
                    color = if (selected) colors.primary else colors.onSurfaceVariant,
                )
                Spacer(Modifier.height(5.dp))
                Box(
                    modifier = Modifier
                        .width(if (selected) 20.dp else 0.dp)
                        .height(2.dp)
                        .background(
                            if (selected) colors.primary else Color.Transparent,
                            RoundedCornerShape(1.dp),
                        )
                )
            }
        }
        }
        if (onSearchClick != null) {
            IconButton(onClick = onSearchClick) {
                Icon(
                    imageVector = Icons.Outlined.Search,
                    contentDescription = stringResource(R.string.todos_search),
                    tint = colors.onSurfaceVariant,
                    modifier = Modifier.size(20.dp),
                )
            }
        }
    }
}

/**
 * 四象限视图 — 2x2 网格铺满可用高度，每格内部滚动。
 * 底部「+ 象限名」直接在该象限新建；未分类作为网格下方的窄条入口。
 */
@Composable
internal fun TodoQuadrantContent(
    todos: List<TodoEntity>,
    today: LocalDate,
    onToggle: (TodoEntity, Boolean) -> Unit,
    onEdit: (TodoEntity) -> Unit,
    onAddInQuadrant: (Int) -> Unit,
    courseNameFor: (TodoEntity) -> String,
    modifier: Modifier = Modifier,
) {
    val pending = todos.filter { !it.completed }
    val byQuadrant = TodoQuadrant.ALL.associateWith { q -> pending.filter { it.quadrant == q } }
    val dialogQuadrant = remember { mutableStateOf<Int?>(null) }
    val unclassified = byQuadrant[TodoQuadrant.NONE].orEmpty()

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(
            modifier = Modifier.weight(1f),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            QuadrantCell(
                quadrant = TodoQuadrant.IMPORTANT_URGENT,
                items = byQuadrant[TodoQuadrant.IMPORTANT_URGENT].orEmpty(),
                today = today,
                onToggle = onToggle,
                onEdit = onEdit,
                onAdd = { onAddInQuadrant(TodoQuadrant.IMPORTANT_URGENT) },
                modifier = Modifier.weight(1f),
            )
            QuadrantCell(
                quadrant = TodoQuadrant.IMPORTANT_NOT_URGENT,
                items = byQuadrant[TodoQuadrant.IMPORTANT_NOT_URGENT].orEmpty(),
                today = today,
                onToggle = onToggle,
                onEdit = onEdit,
                onAdd = { onAddInQuadrant(TodoQuadrant.IMPORTANT_NOT_URGENT) },
                modifier = Modifier.weight(1f),
            )
        }
        Row(
            modifier = Modifier.weight(1f),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            QuadrantCell(
                quadrant = TodoQuadrant.NOT_IMPORTANT_URGENT,
                items = byQuadrant[TodoQuadrant.NOT_IMPORTANT_URGENT].orEmpty(),
                today = today,
                onToggle = onToggle,
                onEdit = onEdit,
                onAdd = { onAddInQuadrant(TodoQuadrant.NOT_IMPORTANT_URGENT) },
                modifier = Modifier.weight(1f),
            )
            QuadrantCell(
                quadrant = TodoQuadrant.NEITHER,
                items = byQuadrant[TodoQuadrant.NEITHER].orEmpty(),
                today = today,
                onToggle = onToggle,
                onEdit = onEdit,
                onAdd = { onAddInQuadrant(TodoQuadrant.NEITHER) },
                modifier = Modifier.weight(1f),
            )
        }
        // 未分类不占一个象限位，有内容时作为窄条入口
        if (unclassified.isNotEmpty()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 36.dp)
                    .noRippleClickable { dialogQuadrant.value = TodoQuadrant.NONE },
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center,
            ) {
                Text(
                    text = stringResource(
                        R.string.todos_unclassified_entry,
                        unclassified.size,
                    ),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Icon(
                    imageVector = Icons.Outlined.ChevronRight,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.size(14.dp),
                )
            }
        }
    }

    dialogQuadrant.value?.let { quadrant ->
        QuadrantDetailDialog(
            quadrant = quadrant,
            items = byQuadrant[quadrant].orEmpty(),
            today = today,
            courseNameFor = courseNameFor,
            onToggle = onToggle,
            onEdit = {
                dialogQuadrant.value = null
                onEdit(it)
            },
            onDismiss = { dialogQuadrant.value = null },
        )
    }
}

/** 单个象限格子：任务占满上方，标题与「+」固定在底部，点击即在本象限新建。 */
@Composable
private fun QuadrantCell(
    quadrant: Int,
    items: List<TodoEntity>,
    today: LocalDate,
    onToggle: (TodoEntity, Boolean) -> Unit,
    onEdit: (TodoEntity) -> Unit,
    onAdd: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val accent = quadrantAccent(quadrant)
    val shape = RoundedCornerShape(16.dp)
    val isDark = MaterialTheme.colorScheme.surface.luminance() < 0.5f
    val background = accent
        .copy(alpha = if (isDark) 0.10f else 0.06f)
        .compositeOver(MaterialTheme.colorScheme.surfaceContainer)
    Column(
        modifier = modifier
            .clip(shape)
            .background(background)
            .border(1.dp, accent.copy(alpha = 0.16f), shape)
            .padding(start = 8.dp, end = 8.dp, top = 8.dp, bottom = 4.dp)
    ) {
        LazyColumn(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            items(items, key = { it.id }) { todo ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .noRippleClickable { onEdit(todo) },
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(
                        modifier = Modifier
                            .size(34.dp)
                            .noRippleClickable { onToggle(todo, true) },
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.RadioButtonUnchecked,
                            contentDescription = stringResource(R.string.todos_mark_done),
                            tint = if (TodoDateUtils.isOverdue(todo, today)) {
                                MaterialTheme.colorScheme.error
                            } else {
                                accent
                            },
                            modifier = Modifier.size(16.dp),
                        )
                    }
                    Text(
                        text = todo.title,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.padding(start = 2.dp),
                    )
                }
            }
        }
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 44.dp)
                .noRippleClickable(onAdd),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                imageVector = Icons.Outlined.Add,
                contentDescription = null,
                tint = accent,
                modifier = Modifier.size(18.dp),
            )
            Text(
                text = TodoQuadrant.label(quadrant),
                style = MaterialTheme.typography.labelLarge,
                color = accent,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(start = 6.dp),
            )
        }
    }
}

/** 象限语义色：深色模式用更亮的同色系，保证标题对比度。 */
@Composable
internal fun quadrantAccent(quadrant: Int): Color {
    val dark = MaterialTheme.colorScheme.surface.luminance() < 0.5f
    return when (quadrant) {
        TodoQuadrant.IMPORTANT_URGENT -> if (dark) Color(0xFFF08A7E) else Color(0xFFC0392B)
        TodoQuadrant.IMPORTANT_NOT_URGENT -> if (dark) Color(0xFFE6C15C) else Color(0xFF9A6700)
        TodoQuadrant.NOT_IMPORTANT_URGENT -> if (dark) Color(0xFF8FB3F5) else Color(0xFF2F5FB3)
        TodoQuadrant.NEITHER -> if (dark) Color(0xFF7FD3A0) else Color(0xFF2E7D4F)
        else -> MaterialTheme.colorScheme.onSurfaceVariant
    }
}

/** 某个象限的完整待办列表。 */
@Composable
private fun QuadrantDetailDialog(
    quadrant: Int,
    items: List<TodoEntity>,
    today: LocalDate,
    courseNameFor: (TodoEntity) -> String,
    onToggle: (TodoEntity, Boolean) -> Unit,
    onEdit: (TodoEntity) -> Unit,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(TodoQuadrant.label(quadrant)) },
        text = {
            if (items.isEmpty()) {
                Text(stringResource(R.string.todos_quadrant_empty))
            } else {
                LazyColumn(modifier = Modifier.heightIn(max = 420.dp)) {
                    items(items, key = { it.id }) { todo ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .noRippleClickable { onEdit(todo) }
                                .padding(vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Checkbox(
                                checked = false,
                                onCheckedChange = { onToggle(todo, it) },
                            )
                            Column(modifier = Modifier.weight(1f).padding(start = 4.dp)) {
                                Text(
                                    text = todo.title,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = if (TodoDateUtils.isOverdue(todo, today)) {
                                        MaterialTheme.colorScheme.error
                                    } else {
                                        MaterialTheme.colorScheme.onSurface
                                    },
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                val subtitle = listOf(courseNameFor(todo), todo.tag)
                                    .filter { it.isNotBlank() }
                                    .joinToString(" · ")
                                if (subtitle.isNotBlank()) {
                                    Text(
                                        text = subtitle,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {},
        dismissButton = {
            TextButton(onClick = onDismiss) { Text(stringResource(R.string.action_close)) }
        },
    )
}

/** 列表顶部的标签筛选行：「全部」+ 所有已有标签，横向滚动。 */
@Composable
internal fun TodoTagFilterRow(
    tags: List<String>,
    selected: String,
    onSelect: (String) -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        FilterChip(
            selected = selected.isBlank(),
            onClick = { onSelect("") },
            label = { Text(stringResource(R.string.todos_filter_all)) },
        )
        tags.forEach { tag ->
            FilterChip(
                selected = selected == tag,
                onClick = { onSelect(if (selected == tag) "" else tag) },
                label = { Text(tag) },
            )
        }
    }
}
