package com.imsx3d.classy.ui.screen.edit

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.runtime.setValue
import com.imsx3d.classy.data.entity.CourseColorMode
import com.imsx3d.classy.util.TimeTableUtils

/** issue#23 逐卡: UI 工作副本 — 卡片勾「非常规节次」新建槽位时暂存,
 *  落库前不污染 timeJson, 保存时串接 [TimeTableUtils.insertEdgeNode] 一次性写回。
 *  ownerBlockId = 创建它的卡片 id, 卡片取消勾选且无他卡引用时回收暂存项。 */
internal data class PendingEdgeInsert(
    val edgeClass: TimeTableUtils.EdgeClass,
    /** 用户所点的候选编号 — 暂存期编号簿记, 落库仍由 insertEdgeNode 按序分配 */
    val node: Int = 0,
    val start: String,
    val end: String,
    val ownerBlockId: Int = 0
)

/** issue#23 逐卡: 已有槽位默认时间编辑 — 保存时串接 [TimeTableUtils.updateEdgeNodeTimes]
 *  写回课表, 全局生效于所有引用该槽位的课程。 */
internal data class EdgeSlotEdit(
    val node: Int,
    val start: String,
    val end: String
)

/** issue#23 逐卡: 「新建槽位」确认弹层的目标 — 哪张卡片选择了哪个候选 */
internal data class NewSlotTarget(
    val block: MeetingBlockDraft,
    val candidate: TimeTableUtils.EdgeCandidate
)

/** issue#23 逐卡: 已有槽位默认时间编辑弹层的目标 */
internal data class SlotEditTarget(
    val node: Int,
    val start: String,
    val end: String
)

internal class MeetingBlockDraft(
    val id: Int,
    val days: SnapshotStateList<Int>,
    startNode: Int,
    step: Int,
    startTime: String,
    endTime: String,
    isIrregularNode: Boolean = false,
    selectedEdgeNode: Int = 0,
    isIrregularTime: Boolean = false,
    startWeek: Int = 1,
    endWeek: Int = 16,
    weekType: Int = 0,
    room: String = "",
    teacher: String = "",
    note: String = "",
    color: String = "",
    colorMode: Int = CourseColorMode.GROUP,
    val sourceIds: List<Long> = emptyList(),
) {
    var startNode by mutableStateOf(startNode)
    var step by mutableStateOf(step)
    var startTime by mutableStateOf(startTime)
    var endTime by mutableStateOf(endTime)
    /** issue#23 §2.4 B 规则: 持续时长(分钟)文本 — 改起止重算, 改时长反推结束 */
    var durationText by mutableStateOf("")
    var startWeek by mutableStateOf(startWeek)
    var endWeek by mutableStateOf(endWeek)
    var weekType by mutableStateOf(weekType)
    var roomState by mutableStateOf(room)
    var teacherState by mutableStateOf(teacher)
    var noteState by mutableStateOf(note)
    var colorState by mutableStateOf(color)
    var colorModeState by mutableStateOf(colorMode)
    /** issue#23 逐卡: 绑定边缘槽位 (0/-1/N+1…); true 时位置=selectedEdgeNode, step 锁 1 */
    var isIrregularNode by mutableStateOf(isIrregularNode)
    var selectedEdgeNode by mutableIntStateOf(selectedEdgeNode)
    /** issue#23 逐卡: 本卡覆盖起止时间 (与落库 ownTime 同值, §5 契约) */
    var isIrregularTime by mutableStateOf(isIrregularTime)
    /** 非常规选项折叠栏: 编辑已启用任一非常规项的卡时自动展开, 否则默认收起 (普通课程主路径不被"非常规"字样干扰) */
    var irregularOptionsExpanded by mutableStateOf(isIrregularNode || isIrregularTime)
    // issue#9 延伸: NumberField 把超界输入静默夹紧时, 置 true → 编辑器顶红块提示
    // 用户感知到"我输 100 被改成了 2", 而不是无报错地接受了错值
    var clamped by mutableStateOf(false)

    /** §3.3 契约: 本卡生效起止 = 覆盖值 / 槽位默认 / 标准节次时间, 单一出口 */
    fun effectiveRange(timeJson: String): Pair<String, String>? =
        TimeTableUtils.effectiveCourseTime(
            isIrregularTime = isIrregularTime,
            startTime = startTime,
            endTime = endTime,
            startNode = if (isIrregularNode) selectedEdgeNode else startNode,
            step = if (isIrregularNode) 1 else step,
            timeJson = timeJson
        )
}

internal data class ValidationIssue(
    val blockId: Int?,
    val message: String
)
