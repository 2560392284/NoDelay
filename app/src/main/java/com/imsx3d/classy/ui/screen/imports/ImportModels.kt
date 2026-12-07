package com.imsx3d.classy.ui.screen.imports

import com.imsx3d.classy.data.entity.CourseEntity
import com.imsx3d.classy.data.parser.ScheduleParser

/**
 * 导入格式标识 — 对应"支持格式"列表的每一行, 详情弹窗按它取 strings。
 * `PLAIN_LEGACY`（UI-27b）与 `PLAIN` 是**同一套格式**，只是首行 magic 是旧的 `#sleepy-v1`；
 * 单独一个枚举值只为了弹窗标题跟着用户点的那一行走，正文（when/spec/example）复用同一份。
 */
internal enum class ImportFormat {
    WAKEUP_SHARE, WAKEUP_JSON, ICS, CSV, HTML, PLAIN, PLAIN_LEGACY
}

internal enum class ImportApplyMode {
    ReplaceCurrent,
    ImportAsNew,
    AppendNonConflict,
    /** 当前课表 + 导入数据合并, 创建新课表保存, 用户命名 */
    AppendAsNew,
    /** 连冲突课一起追加进当前课表(红标: 会形成同格多层) */
    AppendAll
}

internal data class CourseConflict(
    val incoming: CourseEntity,
    val existing: CourseEntity
)

internal data class ImportPreview(
    val targetTableId: Long,
    val targetTableName: String,
    val parseResult: ScheduleParser.ParseResult,
    val existingCourses: List<CourseEntity>,
    val conflicts: List<CourseConflict>,
    // issue#22: 同 groupId 多地点提示 — 不阻塞导入,只让用户心里有数
    val multiLocationWarnings: List<String> = emptyList()
) {
    val incomingCount: Int get() = parseResult.courses.size
    val conflictCount: Int get() = conflicts.size
    val cleanCount: Int get() = incomingCount - conflictCount
}
