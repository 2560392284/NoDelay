package com.imsx3d.classy.ui.screen.edit

import com.imsx3d.classy.R
import com.imsx3d.classy.ui.component.ColorPickerDialog
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.imsx3d.classy.SleepyApp
import com.imsx3d.classy.data.entity.CourseEntity
import com.imsx3d.classy.data.entity.TimeTableEntity
import com.imsx3d.classy.ui.component.SettingsScaffold
import com.imsx3d.classy.ui.screen.schedule.ScheduleViewModel
import com.imsx3d.classy.ui.component.GlasenseButton
import com.imsx3d.classy.ui.theme.SleepyTheme
import com.imsx3d.classy.util.ConflictDetailReporter
import com.imsx3d.classy.util.CourseColorUtil
import com.imsx3d.classy.util.TimeTableUtils
import com.imsx3d.classy.ui.theme.primaryFilledButtonColors

@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
fun AddCourseScreen(
    onBack: () -> Unit,
    onSaved: () -> Unit,
    editingCourse: CourseEntity? = null,
    prefill: com.imsx3d.classy.util.CourseGridPrefill? = null,
    viewModel: ScheduleViewModel = viewModel(),
    loadGroupCourses: suspend (Long, String) -> List<CourseEntity> = { tableId, groupId ->
        SleepyApp.get().repository.getGroupCourses(tableId, groupId)
    },
    writeGroupColor: suspend (Long, String, String) -> Unit = { tableId, groupId, hex ->
        SleepyApp.get().repository.setGroupSourceColor(tableId, groupId, hex)
    }
) {
    val state by viewModel.state.collectAsState()
    val colors = MaterialTheme.colorScheme
    val context = LocalContext.current
    val currentTable = state.effectiveCurrentTable
    val validPrefill = prefill?.takeIf { editingCourse == null }
    LaunchedEffect(validPrefill?.tableId) {
        if (validPrefill != null && state.selectedTableId != validPrefill.tableId) viewModel.selectTable(validPrefill.tableId)
    }
    val fieldShape = SleepyTheme.fieldShape
    val fieldColors = SleepyTheme.fieldColors()

    // issue#23 逐卡: 待落库的新建槽位 / 已有槽位默认时间编辑 — UI 工作副本,
    // 落库前不污染 timeJson; 保存时串接 insertEdgeNode / updateEdgeNodeTimes 后一次性 updateTable
    val pendingEdgeInserts = rememberSaveable(editingCourse?.id, saver = EdgeInsertsSaver) {
        mutableStateListOf<PendingEdgeInsert>()
    }
    val pendingEdgeEdits = rememberSaveable(editingCourse?.id, saver = EdgeEditsSaver) {
        mutableStateListOf<EdgeSlotEdit>()
    }

    // issue#9/issue#23: 生效时间表 = 课表 timeJson + 本次会话暂存的新建槽位 + 槽位时间编辑。
    // 候选集合/槽位时间展示/校验/落库全部以它为唯一依据。
    val effectiveTimeJson = run {
        val base = currentTable?.timeJson ?: TimeTableUtils.DEFAULT_TIME_JSON
        val withInserts = pendingEdgeInserts.fold(base) { json, insert ->
            TimeTableUtils.insertEdgeNode(json, insert.edgeClass, insert.start, insert.end)
        }
        pendingEdgeEdits.fold(withInserts) { json, edit ->
            TimeTableUtils.updateEdgeNodeTimes(json, edit.node, edit.start, edit.end)
        }
    }
    // 标准 1..N 连续节次上界 — 标准卡片 startNode/step 的取值范围
    val maxStd = remember(effectiveTimeJson) { TimeTableUtils.maxStandardNode(effectiveTimeJson) }

    var courseName by rememberSaveable(editingCourse?.id) { mutableStateOf(editingCourse?.courseName ?: "") }
    // issue#26: 课程别名(可选) — 空串 = 处处显示原名; 组级属性, 编辑页保存时整组覆盖
    var courseAlias by rememberSaveable(editingCourse?.id) { mutableStateOf(editingCourse?.alias ?: "") }
    // issue#22: teacher/room/note/color/colorMode 已下沉到 MeetingBlockDraft(每个时段独立编辑)
    var startWeek by rememberSaveable(editingCourse?.id) { mutableIntStateOf(editingCourse?.startWeek ?: 1) }
    var endWeek by rememberSaveable(editingCourse?.id) { mutableIntStateOf(editingCourse?.endWeek ?: validPrefill?.maxWeek ?: 16) }
    var nextBlockId by rememberSaveable(editingCourse?.id) { mutableIntStateOf(2) }
    var validationIssues by remember { mutableStateOf<List<ValidationIssue>>(emptyList()) }
    // issue#23 逐卡: 三个弹层目标 — 顶层持状态, 内容按卡片渲染
    var edgePickTarget by remember { mutableStateOf<MeetingBlockDraft?>(null) }
    var newSlotTarget by remember { mutableStateOf<NewSlotTarget?>(null) }
    var slotEditTarget by remember { mutableStateOf<SlotEditTarget?>(null) }
    // 颜色选择器改为按 block 持有状态(每节次独立弹窗) — 删除顶层 showColorPicker
    // v7.10.16u: 保存时冲突明细(非阻塞) — 弹窗完整列出撞车细节, 用户「仍然保存」放行
    // rememberSaveable: 旋转/配置变更时 Activity 重建, remember 会丢明细列表导致弹窗消失
    var pendingConflictDetails by rememberSaveable { mutableStateOf<List<String>>(emptyList()) }
    // 改组色弹层状态(issue#22 spec §6.2 恢复): 编辑模式才有组色源, 新建模式无组
    var showGroupColorPicker by rememberSaveable { mutableStateOf(false) }
    // 组色源色值: 同组 colorMode=GROUP 中 id 最小行的 color — UI 显示 + 改组色弹层初值。
    // 编辑时从数据库回填；新建时为草稿，随创建课程一起提交。
    var groupSourceColorHex by rememberSaveable { mutableStateOf("") }
    // 改组色两段式: 调色盘选中 → 暂存 → 确认对话框(spec §6.3"组色会影响本组所有跟随组色的节次")→ 落库
    var pendingGroupColorHex by rememberSaveable { mutableStateOf<String?>(null) }

    val colorSession = rememberSaveable { java.util.UUID.randomUUID().toString() }
    val groupColorAction: CourseGroupColorAction = androidx.lifecycle.viewmodel.compose.viewModel(key = "group-color-$colorSession")
    var appliedColorResult by rememberSaveable { mutableStateOf<String?>(null) }
    LaunchedEffect(groupColorAction.result) {
        groupColorAction.result?.let { (version, hex) ->
            if (appliedColorResult != version) {
                groupSourceColorHex = hex
                pendingGroupColorHex = null
                appliedColorResult = version
            }
        }
    }

    val meetingBlocks = rememberSaveable(editingCourse?.id, saver = MeetingBlocksSaver) {
        mutableStateListOf(initialMeetingBlock(editingCourse).also { block ->
            validPrefill?.let {
                block.days.clear()
                block.days.add(it.day)
                block.startNode = it.startNode
                block.step = it.step
                block.endWeek = it.maxWeek
                block.isIrregularNode = it.isIrregularNode
                block.selectedEdgeNode = if (block.isIrregularNode) it.startNode else 0
            }
        })
    }

    var blocksLoaded by rememberSaveable(editingCourse?.id) { mutableStateOf(false) }
    fun draftFingerprint() = courseDraftFingerprint(courseName, courseAlias, startWeek, endWeek,
        meetingBlocks, pendingEdgeInserts, pendingEdgeEdits) +
        if (editingCourse == null) "|$groupSourceColorHex" else ""
    var originalDraft by rememberSaveable(editingCourse?.id) { mutableStateOf(draftFingerprint()) }
    var showDiscardConfirm by rememberSaveable { mutableStateOf(false) }

    var loadFailed by remember(editingCourse?.id) { mutableStateOf(false) }
    var loadAttempt by remember { mutableIntStateOf(0) }

    // 编辑模式：查同 groupId 全部课程，按时段分组回填多个 block (issue#22 分组规则不变)
    LaunchedEffect(editingCourse?.id, state.selectedTableId, loadAttempt) {
        if (blocksLoaded) return@LaunchedEffect
        val eg = editingCourse
        if (eg != null && eg.groupId.isNotBlank()) {
            val tid = eg.tableId
            loadFailed = false
            val groupCourses = try {
                loadGroupCourses(tid, eg.groupId).also { check(it.isNotEmpty()) }
            } catch (cancelled: kotlinx.coroutines.CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                loadFailed = true
                return@LaunchedEffect
            }
            if (groupCourses.isNotEmpty()) {
                // 组色源: 同组 colorMode=GROUP 中 id 最小行的 color (CourseColorUtil 单点)
                groupSourceColorHex = CourseColorUtil.groupSourceColorHex(groupCourses)
                val slots = groupSlotsForEdit(groupCourses)
                meetingBlocks.clear()
                var bid = 1
                // issue#23 §4.3: startNode 落在边缘槽位 → 点亮该卡「非常规节次」;
                // ownTime=true → 点亮「非常规时间」并预填课程起止 (旧 ByClock 并入此开关)
                val edgeNodes = TimeTableUtils.parseTimeSlotRows(
                    currentTable?.timeJson ?: TimeTableUtils.DEFAULT_TIME_JSON
                ).filter { it.edgeClass != null }.map { it.node }.toSet()
                for (courses in slots) {
                    val first = courses.first()
                    val isEdge = first.startNode in edgeNodes
                    meetingBlocks.add(MeetingBlockDraft(
                        id = bid++,
                        sourceIds = courses.map { it.id },
                        days = androidx.compose.runtime.mutableStateListOf<Int>().apply {
                            addAll(courses.map { it.day }.distinct().sorted())
                        },
                        startNode = first.startNode,
                        step = first.step,
                        startTime = first.startTime.ifBlank { "08:00" },
                        endTime = first.endTime.ifBlank { "09:40" },
                        isIrregularNode = isEdge,
                        selectedEdgeNode = if (isEdge) first.startNode else 0,
                        isIrregularTime = first.ownTime,
                        startWeek = first.startWeek,
                        endWeek = first.endWeek,
                        weekType = first.type,
                        room = first.room,
                        teacher = first.teacher,
                        note = first.note,
                        color = first.color,
                        colorMode = first.colorMode
                    ))
                    // §2.4: 覆盖时间的卡补派生时长文本
                    val b = meetingBlocks.last()
                    if (b.isIrregularTime) {
                        b.durationText = minutesBetween(b.startTime, b.endTime)?.toString() ?: ""
                    }
                }
            }
        }
        nextBlockId = (meetingBlocks.maxOfOrNull { it.id } ?: 0) + 1
        // Only asynchronous edit loading replaces the initial baseline; new-form input is user data.
        if (editingCourse != null) originalDraft = courseDraftFingerprint(
            editingCourse.courseName, editingCourse.alias, editingCourse.startWeek, editingCourse.endWeek,
            meetingBlocks, emptyList(), emptyList())
        blocksLoaded = true
    }

    val operations: CourseEditorOperations = androidx.lifecycle.viewmodel.compose.viewModel(key = "course-write-$colorSession")
    val creationGroupId = rememberSaveable { java.util.UUID.randomUUID().toString() }
    val deletion = operations.deletion
    var showDeleteConfirm by rememberSaveable(editingCourse?.id) { mutableStateOf(false) }
    val saving = operations.save.busy
    var localSaveError by remember { mutableStateOf<String?>(null) }
    val saveError = localSaveError ?: operations.save.error?.let { stringResource(R.string.editor_action_failed) }
    val completed = operations.result
    LaunchedEffect(completed?.first) {
        completed?.let { (id, details) ->
            if (details.isEmpty()) {
                showDeleteConfirm = false
                onSaved()
            } else pendingConflictDetails = details
            operations.consume(id)
        }
    }
    LaunchedEffect(creationGroupId) {
        if (editingCourse == null && !operations.save.busy && operations.result == null) {
            try {
                if (SleepyApp.get().repository.findCreatedCourseTable(creationGroupId) != null)
                    operations.recoverCommittedCreation()
            } catch (cancelled: kotlinx.coroutines.CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                // Recovery reads never trigger writes; explicit Save still uses transactional deduplication.
            }
        }
    }
    fun requestBack() {
        if (saving || deletion.busy || groupColorAction.busy) return
        if (draftFingerprint() != originalDraft) showDiscardConfirm = true else onBack()
    }
    // Clean exits belong to NavDisplay's predictive back; intercept only protected work.
    androidx.activity.compose.BackHandler(enabled = saving || deletion.busy || groupColorAction.busy || draftFingerprint() != originalDraft) { requestBack() }
    val prefillReady = (validPrefill == null || currentTable?.id == validPrefill.tableId) &&
        (editingCourse == null || currentTable?.id == editingCourse.tableId)
    val canSave = !operations.finished && !saving && !deletion.busy && !groupColorAction.busy && blocksLoaded && prefillReady && courseName.isNotBlank() && meetingBlocks.isNotEmpty()

    // 星期名(1=周一..7=周日), 冲突明细文案取用;模板在此取(stringResource 不能进协程)
    val dayNames = context.resources.getStringArray(R.array.day_names)
    val conflictTemplate = stringResource(R.string.conflict_detail_line)

    // 保存主流程: 校验 → 草稿 → 冲突明细 → 落库。forceAfterConflict = 冲突弹窗「仍然保存」回调
    fun performSave(forceAfterConflict: Boolean) {
        if (saving || deletion.busy || groupColorAction.busy) return
        if (!prefillReady) {
            localSaveError = context.getString(R.string.course_source_unavailable)
            return
        }
        val issues = validateCourseDraft(
            courseName = courseName,
            blocks = meetingBlocks,
            startWeek = startWeek,
            endWeek = endWeek,
            timeJson = effectiveTimeJson,
            context = context
        )
        validationIssues = issues
        if (issues.isNotEmpty()) return

        val draftTableId = editingCourse?.tableId ?: validPrefill?.tableId ?: state.selectedTableId  // 进入 scope 前取，drafts 需要
        val drafts = meetingBlocks.flatMap { block ->
            block.days.sorted().map { day ->
                buildCourseEntity(
                    tableId = draftTableId ?: 0L,
                    groupId = "",  // 编辑模式暂留 "", 落库前再覆盖 editingCourse.groupId
                    courseName = courseName.trim(),
                    block = block,
                    day = day,
                    alias = courseAlias.trim(),
                    // 用户报障 2026-09-10: ownTime 课落库即反算真实节点 —
                    // 裸节点消费方(今日页/小组件/详情页)不再拿到表单占位节点
                    timeJson = effectiveTimeJson
                ).let { course ->
                    if (editingCourse == null && course.colorMode == com.imsx3d.classy.data.entity.CourseColorMode.GROUP && groupSourceColorHex.isNotBlank())
                        course.copy(color = groupSourceColorHex) else course
                }
            }
        }
        val inserts = pendingEdgeInserts.toList()
        val edits = pendingEdgeEdits.toList()
        val appContext = context.applicationContext
        operations.save {
            val repo = SleepyApp.get().repository
            if (!forceAfterConflict && draftTableId != null) {
                val existing = repo.getCourses(draftTableId)
                    .filter { it.groupId != (editingCourse?.groupId ?: creationGroupId) }
                val details = ConflictDetailReporter.draftConflictDetails(
                    drafts, existing, dayNames, effectiveTimeJson
                ).map { ConflictDetailReporter.formatDetail(it, conflictTemplate) }
                if (details.isNotEmpty()) {
                    return@save details
                }
            }
            val names = repo.getAllTables().map { it.name }.toSet()
            var index = names.size + 1
            var name = appContext.getString(R.string.default_table_with_num, index)
            while (name in names) { index++; name = appContext.getString(R.string.default_table_with_num, index) }
            repo.saveCourseDrafts(
                selectedTableId = draftTableId,
                drafts = drafts,
                editingGroupId = editingCourse?.groupId,
                newTable = TimeTableEntity(
                    name = name,
                    startDate = java.time.LocalDate.now().with(java.time.DayOfWeek.MONDAY).minusWeeks(1).toString(),
                    isDefault = true
                ),
                creationGroupId = creationGroupId,
                updateTimeJson = { json ->
                    val inserted = inserts.fold(json) { value, insert ->
                        TimeTableUtils.insertEdgeNode(value, insert.edgeClass, insert.start, insert.end)
                    }
                    edits.fold(inserted) { value, edit ->
                        TimeTableUtils.updateEdgeNodeTimes(value, edit.node, edit.start, edit.end)
                    }
                }
            )
            emptyList()
        }
    }

    if (showDeleteConfirm && editingCourse != null) {
        CourseDeleteConfirmation(editingCourse.courseName, deletion,
            onDismiss = { showDeleteConfirm = false },
            onConfirm = {
                operations.delete {
                    SleepyApp.get().repository.deleteCourseFromEditor(editingCourse)
                }
            })
    }

    saveError?.let { message ->
        AlertDialog(
            onDismissRequest = { localSaveError = null; operations.save.clearError() },
            title = { Text(stringResource(R.string.course_save_failed)) },
            text = { Text(message) },
            confirmButton = { TextButton(onClick = { localSaveError = null; operations.save.clearError() }) { Text(stringResource(R.string.action_confirm)) } }
        )
    }

    // v7.10.16u 冲突明细弹窗(非阻塞): 列出 星期几/第几节/哪几周/撞哪门课 全部细节,
    // 「仍然保存」= 明确放行落库, 「返回修改」= 关弹窗不保存。
    if (pendingConflictDetails.isNotEmpty()) {
        AlertDialog(
            onDismissRequest = { pendingConflictDetails = emptyList() },
            title = { Text(stringResource(R.string.conflict_detail_title)) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    pendingConflictDetails.take(6).forEach { line ->
                        Text(text = "• $line", style = MaterialTheme.typography.bodySmall)
                    }
                    if (pendingConflictDetails.size > 6) {
                        Text(
                            text = stringResource(R.string.more_unexpanded, pendingConflictDetails.size - 6),
                            style = MaterialTheme.typography.labelSmall
                        )
                    }
                    Spacer(modifier = Modifier.height(12.dp))
                    // 2026-09-16 用户: 裸 TextButton 无边界无色块 — 统一色块按钮行
                    com.imsx3d.classy.ui.component.DialogActionButtons(
                        confirmText = stringResource(R.string.conflict_detail_save_anyway),
                        onConfirm = {
                            // 二次进入 save scope: pendingConflictDetails 已空 → 直接落库
                            pendingConflictDetails = emptyList()
                            performSave(forceAfterConflict = true)
                        },
                        dismissText = stringResource(R.string.conflict_detail_go_back),
                        onDismiss = { pendingConflictDetails = emptyList() },
                        destructive = true
                    )
                }
            },
            confirmButton = {},
            dismissButton = {}
        )
    }

    // ── 改组色弹层(issue#22 spec §6.2/§6.3 恢复): 调色盘 + 全组确认 ──
    // 已有课程确认即生效；新建课程仅更改草稿。
    if (showGroupColorPicker) {
        ColorPickerDialog(
            initialHex = groupSourceColorHex.ifBlank { "#FF6750A4" },
            onConfirm = { hex ->
                showGroupColorPicker = false
                pendingGroupColorHex = hex
            },
            onDismiss = { showGroupColorPicker = false }
        )
    }
    pendingGroupColorHex?.let { hex ->
        AlertDialog(
            onDismissRequest = { if (!groupColorAction.busy) pendingGroupColorHex = null },
            properties = androidx.compose.ui.window.DialogProperties(
                dismissOnBackPress = !groupColorAction.busy, dismissOnClickOutside = !groupColorAction.busy),
            title = { Text(stringResource(R.string.group_color_confirm_title)) },
            confirmButton = {
                com.imsx3d.classy.ui.component.DialogActionButtons(
                    confirmText = stringResource(if (groupColorAction.busy) R.string.move_saving else R.string.action_confirm),
                    confirmEnabled = !groupColorAction.busy,
                    dismissEnabled = !groupColorAction.busy,
                    onConfirm = {
                        groupColorAction.submit(hex) {
                            editingCourse?.let { course ->
                                writeGroupColor(course.tableId, course.groupId, hex)
                            }
                        }
                    },
                    dismissText = stringResource(R.string.cancel),
                    onDismiss = { if (!groupColorAction.busy) pendingGroupColorHex = null }
                )
            },
            dismissButton = {},
            // 2026-09-16 用户: 裸 TextButton 无边界无色块 — 统一色块按钮行
            text = {
                Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        GroupColorSwatch(hex = hex)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(hex, style = MaterialTheme.typography.bodySmall)
                    }
                    if (groupColorAction.failed) {
                        Text(stringResource(R.string.group_color_failed), color = colors.error)
                    } else {
                        Text(stringResource(if (editingCourse == null) R.string.group_color_new_confirm_msg else R.string.group_color_confirm_msg))
                    }
                }
            }
        )
    }

    // ── issue#23 逐卡: 候选弹层 / 新建槽位弹窗 / 槽位默认时间编辑弹窗 ──
    edgePickTarget?.let { target ->
        EdgeCandidatePickerDialog(
            candidates = TimeTableUtils.edgeCandidates(effectiveTimeJson),
            onPickExisting = { node ->
                target.isIrregularNode = true
                target.selectedEdgeNode = node
                edgePickTarget = null
            },
            onPickNew = { candidate ->
                edgePickTarget = null
                newSlotTarget = NewSlotTarget(target, candidate)
            },
            onDismiss = { edgePickTarget = null }
        )
    }
    newSlotTarget?.let { target ->
        NewEdgeSlotDialog(
            candidate = target.candidate,
            onConfirm = { start, end ->
                val c = target.candidate
                pendingEdgeInserts.add(
                    PendingEdgeInsert(c.edgeClass, c.node, start, end, ownerBlockId = target.block.id)
                )
                target.block.isIrregularNode = true
                target.block.selectedEdgeNode = c.node
                newSlotTarget = null
            },
            onDismiss = { newSlotTarget = null }
        )
    }
    slotEditTarget?.let { target ->
        SlotEditDialog(
            node = target.node,
            initialStart = target.start,
            initialEnd = target.end,
            onConfirm = { s, e ->
                // 同节点旧编辑项覆盖 (最新一次编辑为准)
                pendingEdgeEdits.removeAll { it.node == target.node }
                pendingEdgeEdits.add(EdgeSlotEdit(target.node, s, e))
                slotEditTarget = null
            },
            onDismiss = { slotEditTarget = null }
        )
    }

    if (showDiscardConfirm) {
        com.imsx3d.classy.ui.component.DiscardChangesDialog(
            onKeepEditing = { showDiscardConfirm = false },
            onDiscard = { showDiscardConfirm = false; onBack() }
        )
    }

    // Do not compose an editable, top-positioned placeholder while group rows are loading.
    // The first list measurement must already know the selected meeting block.
    if (editingCourse != null && !blocksLoaded) {
        SettingsScaffold(
            title = stringResource(R.string.edit_course),
            onBack = { requestBack() }
        ) {
            item {
                if (loadFailed) {
                    Column(Modifier.padding(16.dp)) {
                        Text(stringResource(R.string.course_load_failed))
                        TextButton(onClick = { loadFailed = false; loadAttempt++ }) {
                            Text(stringResource(R.string.update_retry))
                        }
                    }
                } else Text(stringResource(R.string.loading), modifier = Modifier.padding(16.dp))
            }
        }
        return
    }
    // rememberLazyListState restores the saved position on recreation. The initial index
    // applies only to a fresh entry; no post-layout scroll can interrupt the page transition.
    val targetBlock = findTargetBlockIndex(meetingBlocks, editingCourse)
    val editListState = androidx.compose.foundation.lazy.rememberLazyListState(
        initialFirstVisibleItemIndex = if (targetBlock >= 0)
            targetBlock + 5 + if (validationIssues.isNotEmpty()) 1 else 0
        else 0
    )

    // UI-7b: 页头统一成「我的」页那套 32sp 大标题 + 返回行（原来 M3 小标题顶栏）
    SettingsScaffold(
        title = stringResource(if (editingCourse != null) R.string.edit_course else R.string.create_course),
        onBack = { requestBack() },
        listState = editListState,
        verticalSpacing = 14.dp
    ) {
        item { Spacer(modifier = Modifier.height(2.dp)) }

        if (validationIssues.isNotEmpty()) {
            item {
                ValidationCard(issues = validationIssues)
            }
        }

        item {
            CardSection(
                title = stringResource(R.string.course_basic_info),
                subtitle = stringResource(R.string.course_basic_info_sub)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    androidx.compose.material3.TextField(
                        value = courseName,
                        onValueChange = { courseName = it },
                        label = { Text(stringResource(R.string.course_name_required)) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = fieldShape,
                        colors = fieldColors
                    )
                    // issue#26: 别名输入(可选) — 空 = 原名; 语义是"展示名", 不参与身份/匹配
                    androidx.compose.material3.TextField(
                        value = courseAlias,
                        onValueChange = { courseAlias = it },
                        label = { Text(stringResource(R.string.course_alias)) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = fieldShape,
                        colors = fieldColors
                    )
                    // 组色 — 前置课程级色源 (2026-09-15 用户令二次修正): 基础信息卡
                    // 只放整组组色编辑; 各时段卡保留自己的颜色行(见 ColorSection)
                    if (meetingBlocks.isNotEmpty()) {
                        GroupColorSection(
                            groupSourceColorHex = groupSourceColorHex,
                            onChangeGroupColor = {
                                if (!operations.finished && !saving && !deletion.busy && !groupColorAction.busy) {
                                    groupColorAction.clearFailure()
                                    showGroupColorPicker = true
                                }
                            }
                        )
                    }
                    // issue#22: teacher/room/note 仍下沉到每个 MeetingBlockDraft(同名多地点独立编辑)
                }
            }
        }

        item {
            CardSection(
                title = stringResource(R.string.week_range),
                subtitle = stringResource(R.string.week_range_sub)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    NumberField(
                        label = stringResource(R.string.start_week),
                        value = startWeek,
                        min = 1,
                        max = 30,
                        modifier = Modifier.weight(1f),
                        shape = fieldShape,
                        colors = fieldColors
                    ) { startWeek = it }
                    NumberField(
                        label = stringResource(R.string.end_week),
                        value = endWeek,
                        min = 1,
                        max = 30,
                        modifier = Modifier.weight(1f),
                        shape = fieldShape,
                        colors = fieldColors
                    ) { endWeek = it }
                }
                // 显式应用 — 不再隐式下发，由用户一键覆盖所有时段
                GlasenseButton(
                    text = stringResource(R.string.apply_to_all_slots),
                    onClick = {
                        meetingBlocks.forEach { b ->
                            b.startWeek = startWeek
                            b.endWeek = endWeek
                        }
                    }
                )
            }
        }

        // 上课时段 — 标题（blocks 懒加载以支持大量时段）
        item {
            Column(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(
                    text = stringResource(R.string.meeting_slots),
                    style = MaterialTheme.typography.titleMedium,
                    color = colors.onSurface
                )
                Text(
                    text = stringResource(R.string.meeting_slots_sub),
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.onSurfaceVariant
                )
            }
        }

        // 每个 block 独立懒加载，不再一次性全渲染
        itemsIndexed(meetingBlocks) { index, block ->
            val blockIssues = validationIssues.filter { it.blockId == block.id }.map { it.message }
            MeetingBlockEditor(
                title = stringResource(R.string.slot_n, index + 1),
                block = block,
                groupSourceColorHex = groupSourceColorHex,
                canRemove = meetingBlocks.size > 1,
                issues = blockIssues,
                fieldShape = fieldShape,
                fieldColors = fieldColors,
                maxStd = maxStd,
                timeJson = effectiveTimeJson,
                candidates = TimeTableUtils.edgeCandidates(effectiveTimeJson),
                onRemove = { meetingBlocks.remove(block) },
                onPickEdge = { edgePickTarget = block },
                onEditSlot = { node, s, e -> slotEditTarget = SlotEditTarget(node, s, e) },
                onDeselectEdge = { released ->
                    // 无他卡引用的 owned 暂存槽位回收 (§2.3 槽位复用)
                    pendingEdgeInserts.removeAll { ins ->
                        ins.ownerBlockId == block.id && ins.node == released &&
                            meetingBlocks.none { o ->
                                o.id != block.id && o.isIrregularNode && o.selectedEdgeNode == released
                            }
                    }
                }
            )
        }

        // 新增时段按钮
        item {
            GlasenseButton(
                text = stringResource(R.string.add_slot),
                onClick = {
                    // 新时段沿用上一张卡的老师/地点,减少重复输入;
                    // 时间、星期、周次仍采用新卡默认值,避免误复制上一卡的时段。
                    val previous = meetingBlocks.lastOrNull()
                    meetingBlocks.add(
                        MeetingBlockDraft(
                            id = nextBlockId,
                            days = mutableStateListOf(2),
                            startNode = 3,
                            step = 2,
                            startTime = "10:00",
                            endTime = "11:40",
                            startWeek = 1,
                            endWeek = 16,
                            weekType = 0,
                            room = previous?.roomState.orEmpty(),
                            teacher = previous?.teacherState.orEmpty()
                        )
                    )
                    nextBlockId += 1
                },
                leadingIcon = { Icon(Icons.Outlined.Add, contentDescription = null) }
            )
        }

        item {
            Button(
            colors = primaryFilledButtonColors(),
                onClick = { performSave(forceAfterConflict = false) },
                enabled = canSave,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(SleepyTheme.Buttons.ctaHeight),
                shape = SleepyTheme.Buttons.shape
            ) {
                Icon(Icons.Outlined.Check, contentDescription = null)
                Spacer(modifier = Modifier.width(8.dp))
                Text(stringResource(if (editingCourse != null) R.string.save_course else R.string.create_course_btn))
            }
        }

        if (editingCourse != null) {
            item {
                // [intentional custom] 官方 Button 无 error 语义变体(MD3 规范删除动作用
                // TextButton+error 文字色); 此处沿用 errorContainer 色块 = Sleepy 视觉语言。
                Button(
                    onClick = { showDeleteConfirm = true },
                    enabled = !operations.finished && !saving && !deletion.busy && !groupColorAction.busy,
                    modifier = Modifier.fillMaxWidth().height(SleepyTheme.Buttons.regularHeight),
                    shape = SleepyTheme.Buttons.shape,
                    colors = ButtonDefaults.buttonColors(containerColor = colors.errorContainer)
                ) {
                    Icon(Icons.Outlined.Delete, contentDescription = null, tint = colors.onErrorContainer)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(stringResource(R.string.delete_course), color = colors.onErrorContainer)
                }
            }
        }

        item { Spacer(modifier = Modifier.height(32.dp)) }
    }

    // issue#22: 顶层 ColorPickerDialog 已删 — 颜色按 block 独立弹窗(见 MeetingBlockEditor 内的 ColorSection)
}
