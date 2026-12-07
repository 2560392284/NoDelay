package com.imsx3d.classy.ui.screen.edit

import android.content.Context
import androidx.compose.runtime.mutableStateListOf
import com.imsx3d.classy.R
import com.imsx3d.classy.data.entity.CourseColorMode
import com.imsx3d.classy.data.entity.CourseEntity
import com.imsx3d.classy.util.DateUtils
import com.imsx3d.classy.util.TimeTableUtils
import com.imsx3d.classy.util.weekRangesOverlap
import java.time.LocalTime

/** 编辑回填：按完整时段特征分组。周次/单双周/地点/老师 参与分组，
 *  保证「同节次不同周次」「同名多地点」「同名多老师」回填成多个 block 而不是被错误合并。
 *  issue#22: room/teacher 进分组 key — 同名同周次不同地点/老师 → 独立编辑块 */
internal fun groupSlotsForEdit(courses: List<CourseEntity>): List<List<CourseEntity>> =
    courses.groupBy { c ->
        "${c.ownTime}|${c.startNode}|${c.step}|${c.startTime}|${c.endTime}|${c.startWeek}|${c.endWeek}|${c.type}|${c.room}|${c.teacher}"
    }.values.toList()

internal fun findTargetBlockIndex(blocks: List<MeetingBlockDraft>, course: CourseEntity?): Int =
    if (course == null) -1 else blocks.indexOfFirst { course.id in it.sourceIds }

internal fun initialMeetingBlock(course: CourseEntity?): MeetingBlockDraft {
    if (course == null) {
        return MeetingBlockDraft(
            id = 1,
            days = mutableStateListOf(1),
            startNode = 1,
            step = 2,
            startTime = "08:00",
            endTime = "09:40"
        )
    }
    val days = mutableStateListOf(course.day)
    return MeetingBlockDraft(
        id = 1,
        days = days,
        sourceIds = listOf(course.id),
        startNode = course.startNode,
        step = course.step,
        startTime = course.startTime.ifBlank { "08:00" },
        endTime = course.endTime.ifBlank { "09:40" },
        isIrregularTime = course.ownTime,
        startWeek = course.startWeek,
        endWeek = course.endWeek,
        weekType = course.type,
        room = course.room,
        teacher = course.teacher,
        note = course.note,
        color = course.color,
        colorMode = course.colorMode
    )
}

/** issue#26: internal 以便 BuildCourseEntityAliasTest 同包直测保存路径 */
internal fun buildCourseEntity(
    tableId: Long,
    groupId: String,
    courseName: String,
    block: MeetingBlockDraft,
    day: Int,
    alias: String = "",
    // 用户报障 2026-09-10: 落库前把 ownTime 课的占位节点反算成真实节点
    // (timeToNode), 时间零交集的 ownTime 课对不再共享相同节点区间 —
    // 裸节点消费方(今日页/小组件/详情页/prune)从此拿到自洽坐标。
    timeJson: String = ""
): CourseEntity {
    // issue#22: color/colorMode 从 block 取;AUTO 模式 color 留空(渲染时按 hash 取)
    val finalColor = when (block.colorModeState) {
        CourseColorMode.CUSTOM ->
            block.colorState.ifBlank { "#FF6750A4" }
        CourseColorMode.AUTO -> ""
        else -> block.colorState.ifBlank { "#FF6750A4" }
    }
    // issue#23 逐卡: 边缘槽位卡 → startNode=槽位号, step 锁 1;
    // 覆盖时间卡 → ownTime=isIrregularTime 且起止为覆盖值 (§5 同值契约)
    val rawStartNode = if (block.isIrregularNode) block.selectedEdgeNode else block.startNode
    val rawStep = if (block.isIrregularNode) 1 else block.step
    // ownTime 反算: 时间可解析且非边缘槽位卡 → 真实节点; 失败/边缘卡保持原值
    val (finalNode, finalStep) = if (block.isIrregularTime && !block.isIrregularNode && timeJson.isNotBlank()) {
        TimeTableUtils.timeToNode(block.startTime.trim(), block.endTime.trim(), timeJson)
            ?: (rawStartNode to rawStep)
    } else {
        rawStartNode to rawStep
    }
    return CourseEntity(
        groupId = groupId,
        tableId = tableId,
        courseName = courseName,
        alias = alias.trim(),
        teacher = block.teacherState.trim(),
        room = block.roomState.trim(),
        note = block.noteState.trim(),
        day = day,
        startNode = finalNode,
        step = finalStep,
        startWeek = block.startWeek,
        endWeek = block.endWeek,
        type = block.weekType,
        color = finalColor,
        colorMode = block.colorModeState,
        isIrregularNode = block.isIrregularNode,
        isIrregularTime = block.isIrregularTime,
        ownTime = block.isIrregularTime,
        startTime = if (block.isIrregularTime) block.startTime.trim() else "",
        endTime = if (block.isIrregularTime) block.endTime.trim() else ""
    )
}

internal fun validateCourseDraft(
    courseName: String,
    blocks: List<MeetingBlockDraft>,
    startWeek: Int,
    endWeek: Int,
    timeJson: String,
    context: Context
): List<ValidationIssue> {
    val issues = mutableListOf<ValidationIssue>()
    if (courseName.isBlank()) issues += ValidationIssue(null, context.getString(R.string.course_name_empty))
    if (startWeek <= 0 || endWeek <= 0) issues += ValidationIssue(null, context.getString(R.string.week_must_be_positive))
    // 生效时间表唯一依据: 候选/展示/校验/落库全走 effectiveTimeJson
    val rows = TimeTableUtils.parseTimeSlotRows(timeJson)
    val maxStd = TimeTableUtils.maxStandardNode(timeJson)

    blocks.forEachIndexed { index, block ->
        if (block.days.isEmpty()) {
            issues += ValidationIssue(block.id, context.getString(R.string.slot_at_least_one_day, index + 1))
        }
        if (block.startWeek > block.endWeek) issues += ValidationIssue(block.id, context.getString(R.string.slot_week_order, index + 1))
        // issue#23 逐卡: 非常规节次卡 → 槽位必须真实存在于生效时间表;
        // 标准卡 → 1..maxStd 越界拒绝。时间格式/顺序只对勾了「非常规时间」的卡检查。
        if (block.isIrregularNode) {
            val row = rows.firstOrNull { it.node == block.selectedEdgeNode && it.edgeClass != null }
            if (row == null) {
                issues += ValidationIssue(block.id, context.getString(R.string.irregular_node_required, index + 1))
            }
        } else {
            if (block.startNode < 1) issues += ValidationIssue(
                block.id,
                context.getString(R.string.slot_start_node_positive, index + 1)
            )
            if (block.step <= 0) issues += ValidationIssue(block.id, context.getString(R.string.slot_step_positive, index + 1))
            // issue#9: startNode+step-1 越过标准 1..maxStd 段上界时拒绝保存(边缘槽位不受此限)
            val endNode = block.startNode + block.step - 1
            if (endNode > maxStd) {
                issues += ValidationIssue(
                    block.id,
                    context.getString(R.string.slot_step_exceeds_max, index + 1, block.startNode, endNode, maxStd)
                )
            }
        }
        if (block.isIrregularTime) {
            val start = parseHm(block.startTime)
            val end = parseHm(block.endTime)
            if (start == null || end == null) {
                issues += ValidationIssue(block.id, context.getString(R.string.irregular_time_format))
            } else if (!start.isBefore(end)) {
                issues += ValidationIssue(block.id, context.getString(R.string.irregular_time_order))
            }
        }
    }

    for (i in blocks.indices) {
        for (j in i + 1 until blocks.size) {
            val first = blocks[i]
            val second = blocks[j]
            val overlapDays = first.days.intersect(second.days)
            if (overlapDays.isEmpty()) continue
            val firstRange = blockRangeMinutes(first, timeJson)
            val secondRange = blockRangeMinutes(second, timeJson)
            if (firstRange == null || secondRange == null) continue
            if (firstRange.first < secondRange.second && secondRange.first < firstRange.second) {
                if (!weekRangesOverlap(
                        first.startWeek, first.endWeek, first.weekType,
                        second.startWeek, second.endWeek, second.weekType
                    )
                ) continue
                val dayText = overlapDays.sorted().joinToString(" / ") { DateUtils.localizedDay(it, context) }
                issues += ValidationIssue(
                    second.id,
                    context.getString(R.string.slot_time_overlap, i + 1, j + 1, dayText)
                )
            }
        }
    }
    return issues
}

/** §3.3 契约的分钟化: 本卡生效起止 → [startMin, endMin), 用于卡间重叠检测 */
internal fun blockRangeMinutes(block: MeetingBlockDraft, timeJson: String): Pair<Int, Int>? {
    val range = block.effectiveRange(timeJson) ?: return null
    val start = parseHm(range.first) ?: return null
    val end = parseHm(range.second) ?: return null
    return start.hour * 60 + start.minute to end.hour * 60 + end.minute
}

internal fun parseHm(value: String): LocalTime? = try {
    LocalTime.parse(value.trim())
} catch (_: Exception) {
    null
}

/** §2.4 B 规则: 起止时间差(分钟), 解析失败返回 null */
internal fun minutesBetween(start: String, end: String): Int? {
    val s = parseHm(start) ?: return null
    val e = parseHm(end) ?: return null
    return (e.hour * 60 + e.minute) - (s.hour * 60 + s.minute)
}

/** 非常规选项折叠态摘要 — 收起但已启用选项时, 栏头露出启用了什么。
 *  纯函数便于 JVM 直测; 参数都是已解析的文案/值, 不触 Compose。 */
internal fun irregularOptionsSummary(
    isIrregularNode: Boolean,
    isIrregularTime: Boolean,
    startTime: String,
    endTime: String,
    nodeSwitchLabel: String,
    edgeNodeLabel: String,
    timeSwitchLabel: String
): String {
    val parts = mutableListOf<String>()
    if (isIrregularNode) {
        parts += listOf(nodeSwitchLabel, edgeNodeLabel).joinToString(" · ")
    }
    if (isIrregularTime) {
        // 起止齐全才拼区间; 缺一(如跨午夜回退清空)只显示开关名, 不露半截区间
        parts += if (startTime.isNotBlank() && endTime.isNotBlank()) {
            listOf(timeSwitchLabel, "$startTime–$endTime").joinToString(" · ")
        } else {
            timeSwitchLabel
        }
    }
    return parts.joinToString(" / ")
}
