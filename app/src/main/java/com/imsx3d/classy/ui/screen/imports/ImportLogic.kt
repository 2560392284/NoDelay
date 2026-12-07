package com.imsx3d.classy.ui.screen.imports

import android.content.Context
import com.imsx3d.classy.R
import com.imsx3d.classy.SleepyApp
import com.imsx3d.classy.data.entity.CourseEntity
import com.imsx3d.classy.data.entity.PeriodTableEntity
import com.imsx3d.classy.data.entity.TimeTableEntity
import com.imsx3d.classy.data.parser.ScheduleParser
import com.imsx3d.classy.ui.screen.schedule.ScheduleState
import com.imsx3d.classy.util.BoundedImportReader
import com.imsx3d.classy.util.ConflictLayoutEngine
import com.imsx3d.classy.util.DateUtils
import com.imsx3d.classy.util.TimeTableUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

internal suspend fun buildImportPreview(
    text: String,
    state: ScheduleState,
    context: Context,
    onError: (String) -> Unit
): ImportPreview? {
    if (text.isBlank()) {
        onError(context.getString(R.string.import_content_empty))
        return null
    }
    // selectedTableId 缺失时也能导入 — 没有 tableId 就用 0L，apply 时按 ImportAsNew 自动建表。
    val tableId = state.selectedTableId ?: 0L
    if (text.toByteArray(Charsets.UTF_8).size > BoundedImportReader.MAX_BYTES) {
        onError("导入内容过大，请选择不超过 2 MB 的课表文件")
        return null
    }
    val result = withContext(Dispatchers.Default) {
        ScheduleParser.parse(text, tableId)
    }
    return result.fold(
        onSuccess = { parseResult ->
            val repo = SleepyApp.get().repository
            val existingTable = if (tableId == 0L) null else repo.getTable(tableId)
            val existingCourses = if (tableId == 0L) emptyList() else repo.getCourses(tableId)
            val conflicts = if (tableId == 0L) emptyList() else parseResult.courses.mapNotNull { incoming ->
                existingCourses.firstOrNull { existing -> coursesConflict(incoming, existing) }
                    ?.let { CourseConflict(incoming = incoming, existing = it) }
            }
            // issue#22: 同 groupId 多地点提示文案 — 按 (groupId) 聚合,
            // 有 ≥2 个非空不同地点时给一句提示,导入后会作为独立节次展示
            val multiLocWarnings = mutableListOf<String>()
            parseResult.courses.groupBy { it.groupId }.forEach { (gid, cs) ->
                if (gid.isBlank()) return@forEach
                val distinctRooms = cs.map { it.room.trim() }.distinct().filter { it.isNotEmpty() }
                if (distinctRooms.size >= 2) {
                    multiLocWarnings += context.getString(
                        R.string.import_multi_location_warning_detail,
                        cs.first().courseName,
                        distinctRooms.size
                    )
                }
            }
            ImportPreview(
                targetTableId = tableId,
                targetTableName = existingTable?.name ?: context.getString(R.string.manage_current_table),
                parseResult = parseResult,
                existingCourses = existingCourses,
                conflicts = conflicts,
                multiLocationWarnings = multiLocWarnings
            )
        },
        onFailure = { e ->
            onError(context.getString(R.string.import_failed, e.message))
            null
        }
    )
}

/**
 * v1.0.56 T9: 纯作息导入 — 只建一张作息表, 不建空课表。
 * 名字已由确认框查重; 落库前再走 suggestUniqueName 兜底(同屏并发导入等边缘)。
 */
internal suspend fun applyPurePeriodImport(
    name: String,
    parsed: ScheduleParser.ParsedPeriodTable,
    onImported: () -> Unit,
    onError: (String) -> Unit
) {
    val repo = SleepyApp.get().repository
    try {
        repo.atomicEdit {
        val courseNames = repo.getAllTables().map { it.name }
        val periodNames = repo.getAllPeriodTables().map { it.name }
        val unique = TimeTableUtils.suggestUniqueName(name, courseNames, periodNames)
        repo.insertPeriodTable(
            PeriodTableEntity(
                name = unique,
                nodesPerDay = parsed.nodesPerDay.coerceAtLeast(1),
                timeJson = parsed.timeJson
            )
        )
        }
        onImported()
    } catch (e: kotlinx.coroutines.CancellationException) {
        throw e
    } catch (e: Exception) {
        onError(e.message ?: "import failed")

    }
}

internal suspend fun applyImportPreview(
    preview: ImportPreview,
    mode: ImportApplyMode,
    confirmedStartDateRaw: String,
    confirmedTableName: String,
    confirmedTimeJson: String,
    context: Context,
    onImported: () -> Unit,
    onError: (String) -> Unit,
    // v1.0.56 T6: 第三 Tab「作息表」绑定 — 非 null 且 ImportAsNew 时, 新建课表直接绑该表
    bindPeriodTableId: Long? = null
) {
    val repo = SleepyApp.get().repository
    var imported = false
    val warnings = mutableListOf<String>()
    val reportWarning: (String) -> Unit = { warnings.add(it) }
    try {
        repo.atomicEdit {
    // 应用约定 startDate=周一；用户在确认框可能手填非周一日期，落库前归一（issue #5）
    val confirmedStartDate = DateUtils.normalizeStartDate(confirmedStartDateRaw)
    when (mode) {
        ImportApplyMode.ReplaceCurrent -> {
            val existing = repo.getTable(preview.targetTableId)
            if (existing != null) {
                repo.updateTable(
                    existing.copy(
                        name = confirmedTableName.trim().ifBlank { preview.parseResult.tableName },
                        startDate = confirmedStartDate,
                        timeJson = confirmedTimeJson,
                        nodesPerDay = if (preview.parseResult.nodesPerDay > 0) preview.parseResult.nodesPerDay else existing.nodesPerDay
                    )
                )
            }
            // sleepy-v1 (§3.4 契约一): 解析端权威 groupId → 绕过 assignGroupIds 再分配
            if (preview.parseResult.groupIdsAuthoritative) {
                repo.replaceCoursesKeepingGroups(preview.targetTableId, preview.parseResult.courses)
            } else {
                repo.replaceCourses(preview.targetTableId, preview.parseResult.courses)
            }
            // v7.10.12: 整表替换不过闸门(换的是整张表, 拦截太武断), 但超层时提示
            val badDays = ConflictLayoutEngine
                .daysExceedingTwoLanes(preview.parseResult.courses)
            if (badDays.isNotEmpty()) {
                reportWarning(context.getString(R.string.import_three_layers_kept, dayNames(badDays, context)))
            }
            imported = true
        }
        ImportApplyMode.ImportAsNew -> {
            val base = repo.getTable(preview.targetTableId)
            // issue#40 §6: 新格式带 P 区块 → 建 period_tables 并绑定(恢复共享关系);
            // 旧格式 periodTable=null → 不建(课表用自己兼容列, 不误共享)。
            // v1.0.56 T6: 用户在第三 Tab 显式选了作息表 → 绑定用户所选(优先于自动建表绑定);
            // v1.0.56 T10: 自动建表走全局唯一名顺延(撞名加后缀, 禁与既有课表/作息表同名)
            val importedPeriodTableId = bindPeriodTableId ?: preview.parseResult.periodTable?.let { pt ->
                val courseNames = repo.getAllTables().map { it.name }
                val periodNames = repo.getAllPeriodTables().map { it.name }
                repo.insertPeriodTable(
                    PeriodTableEntity(
                        name = TimeTableUtils.suggestUniqueName(pt.name, courseNames, periodNames),
                        nodesPerDay = pt.nodesPerDay,
                        timeJson = pt.timeJson
                    )
                )
            }
            val newTableId = repo.insertTable(
                TimeTableEntity(
                    name = uniqueImportedTableName(confirmedTableName, repo.getAllTables().map { it.name }, context),
                    startDate = confirmedStartDate,
                    maxWeek = if (preview.parseResult.maxWeek > 0) preview.parseResult.maxWeek else base?.maxWeek ?: 20,
                    timeJson = confirmedTimeJson,
                    color = base?.color ?: "#FF6750A4",
                    isDefault = false,
                    periodTableId = importedPeriodTableId
                )
            )
            // sleepy-v1: groupId 权威时保留分区(ImportAsNew 全量落新课表, 等价 replace 语义)
            if (preview.parseResult.groupIdsAuthoritative) {
                repo.insertCoursesKeepingGroups(preview.parseResult.courses.map { it.copy(id = 0, tableId = newTableId) })
            } else {
                repo.insertCourses(preview.parseResult.courses.map { it.copy(id = 0, tableId = newTableId) })
            }
            repo.setDefault(newTableId)
            // v7.10.12: 整表新建不过闸门, 超层时提示(同 ReplaceCurrent 策略)
            val badDaysNew = ConflictLayoutEngine
                .daysExceedingTwoLanes(preview.parseResult.courses)
            if (badDaysNew.isNotEmpty()) {
                reportWarning(context.getString(R.string.import_three_layers_kept, dayNames(badDaysNew, context)))
            }
            imported = true
        }
        ImportApplyMode.AppendNonConflict -> {
            val cleanCourses = preview.parseResult.courses.filterNot { incoming ->
                preview.existingCourses.any { existing -> coursesConflict(incoming, existing) }
            }
            if (cleanCourses.isEmpty()) {
                reportWarning(context.getString(R.string.import_all_conflict))
                return@atomicEdit
            }
            // v7.10.16x 三层闸门改相对判定(用户 2026-09-10 报"预览 8 门全不冲突,
            // 仅追加不冲突却 toast 全部冲突"): 旧 dropThreeLayerCourses 用
            // daysExceedingTwoLanes **绝对**判定 — 目标表本来就有超层天(此前追加过
            // 冲突课表)时, 那天上的无辜候选全剔, 误报全冲突。与 AppendAsNew
            // (v7.10.16j)同规: 只剔**让某天新超 2 层**的候选(因它而恶化才拦),
            // 原表已有超层不再连坐。
            val survivors = cleanCourses.filter { cand ->
                ConflictLayoutEngine.daysExceedingTwoLanes(preview.existingCourses + cand) ==
                    ConflictLayoutEngine.daysExceedingTwoLanes(preview.existingCourses)
            }
            if (survivors.isEmpty()) {
                reportWarning(context.getString(R.string.import_all_conflict))
                return@atomicEdit
            }
            if (survivors.size < cleanCourses.size) {
                val droppedDays = conflictDaysBetween(cleanCourses, survivors)
                reportWarning(context.getString(R.string.import_three_layers_dropped, dayNames(droppedDays, context)))
            }
            if (preview.parseResult.groupIdsAuthoritative) {
                repo.insertCoursesKeepingGroups(survivors.map { it.copy(id = 0, tableId = preview.targetTableId) })
            } else {
                repo.insertCourses(survivors.map { it.copy(id = 0, tableId = preview.targetTableId) })
            }
            // v7.10.16k 无损延伸: 老表作息∪导入作息, 并拓到导入课程实际到达的最大节。
            // 旧代码 timeJson 空白(粘贴文本常态)就整段跳过 → 课程入库了课表却不延伸 = 静默丢。
            val existingTable = repo.getTable(preview.targetTableId)
            if (existingTable != null) {
                val extended = TimeTableUtils.mergeMostComplete(
                    currentJson = existingTable.timeJson,
                    incomingJson = preview.parseResult.timeJson,
                    requiredNodeCount = preview.parseResult.nodesPerDay
                )
                if (extended != existingTable.timeJson) {
                    val newMaxNode = TimeTableUtils.parseTimeSlotRows(extended).maxOfOrNull { it.node } ?: existingTable.nodesPerDay
                    repo.updateTable(existingTable.copy(timeJson = extended, nodesPerDay = newMaxNode))
                }
            }
            imported = true
        }
        ImportApplyMode.AppendAsNew -> {
            // 当前课表 + 导入数据合并 → 新课表(用户命名)
            val base = repo.getTable(preview.targetTableId)
            val incoming = preview.parseResult
            // v7.10.16k: 时间表 = 用户确认框里的 confirmedTimeJson 优先(它本身就是
            // mergeMostComplete 的无损合并初值, 用户又可手拓); 万一为空白再兜底无损合并。
            // mergedRows 恒非空(mergeMostComplete 至少 1 行), nodesPerDay 恒取行数。
            val mergedTimeJson = confirmedTimeJson.ifBlank {
                TimeTableUtils.mergeMostComplete(
                    currentJson = base?.timeJson ?: "",
                    incomingJson = incoming.timeJson,
                    requiredNodeCount = incoming.nodesPerDay
                )
            }
            val mergedRows = TimeTableUtils.parseTimeSlotRows(mergedTimeJson)
            val newTableId = repo.insertTable(
                TimeTableEntity(
                    name = uniqueImportedTableName(confirmedTableName, repo.getAllTables().map { it.name }, context),
                    startDate = confirmedStartDate,
                    maxWeek = if (incoming.maxWeek > 0) incoming.maxWeek else base?.maxWeek ?: 20,
                    nodesPerDay = if (mergedRows.isNotEmpty()) mergedRows.size else base?.nodesPerDay ?: 12,
                    timeJson = mergedTimeJson,
                    color = base?.color ?: "#FF6750A4",
                    isDefault = false
                )
            )
            // 当前课表原课 + 导入课程合并导入新课表
            // v7.10.16i: 老课全量保留(dropThreeLayerCourses 只返回候选幸存者)。
            // v7.10.16j(用户 2026-09-03「新课表=纯老表复制」): 三层闸门改为**只拦新增冲突** —
            // 旧实现 trial=全部+候选, 原表某天已有 3 层(如先追加过冲突课表)时该天
            // 所有导入课连完全不重叠的也被全灭。改为: 候选违规判定只看**新增候选本身
            // 是否比原表多出新层**(before/after 对比, 与编辑课程校验同规)。
            val cleanIncoming = incoming.courses.filterNot { inc ->
                preview.existingCourses.any { existing -> coursesConflict(inc, existing) }
            }
            val oldCourses = base?.let { repo.getCourses(it.id) } ?: emptyList()
            val beforeDays = ConflictLayoutEngine.daysExceedingTwoLanes(oldCourses)
            val afterDays = ConflictLayoutEngine
                .daysExceedingTwoLanes(oldCourses + cleanIncoming)
            if (afterDays != beforeDays) {
                val droppedDays = afterDays - beforeDays
                reportWarning(context.getString(R.string.import_three_layers_kept, dayNames(droppedDays, context)))
            }
            // 全量合并入库: 老课 + 全部非重复导入课(仅提示, 不再剔除 — 闸门只拦编辑恶化,
            // 合并是新建课表, 用户明确要的就是并集)
            // AppendAsNew 合并新老课: 导入侧 groupId 权威时仅对导入课保组, 老课照原样保组
            if (preview.parseResult.groupIdsAuthoritative) {
                val keptOld = oldCourses.map { it.copy(id = 0, tableId = newTableId) }
                val keptIncoming = cleanIncoming.map { it.copy(id = 0, tableId = newTableId) }
                repo.insertCoursesKeepingGroups(keptOld + keptIncoming)
            } else {
                repo.insertCourses((oldCourses + cleanIncoming).map { it.copy(id = 0, tableId = newTableId) })
            }
            repo.setDefault(newTableId)
            imported = true
        }
        ImportApplyMode.AppendAll -> {
            // 连冲突课一起追加进当前课表 — 冲突/闸门全部放行, 仅提示(与整表新建同策略)。
            // 用户 2026-09-03: 该按钮的存在意义就是"冲突也要进来", 剔除即违背语义。
            val cleanCourses = preview.parseResult.courses
            if (cleanCourses.isEmpty()) {
                reportWarning(context.getString(R.string.import_content_empty))
                return@atomicEdit
            }
            val badDays = ConflictLayoutEngine
                .daysExceedingTwoLanes(preview.existingCourses + cleanCourses)
            if (badDays.isNotEmpty()) {
                reportWarning(context.getString(R.string.import_three_layers_kept, dayNames(badDays, context)))
            }
            if (preview.parseResult.groupIdsAuthoritative) {
                repo.insertCoursesKeepingGroups(cleanCourses.map { it.copy(id = 0, tableId = preview.targetTableId) })
            } else {
                repo.insertCourses(cleanCourses.map { it.copy(id = 0, tableId = preview.targetTableId) })
            }
            // v7.10.16k: 节次无损延伸 — 与 AppendNonConflict 同策略(不再要求导入带 timeJson)
            val existingTable = repo.getTable(preview.targetTableId)
            if (existingTable != null) {
                val extended = TimeTableUtils.mergeMostComplete(
                    currentJson = existingTable.timeJson,
                    incomingJson = preview.parseResult.timeJson,
                    requiredNodeCount = preview.parseResult.nodesPerDay
                )
                if (extended != existingTable.timeJson) {
                    val newMaxNode = TimeTableUtils.parseTimeSlotRows(extended).maxOfOrNull { it.node } ?: existingTable.nodesPerDay
                    repo.updateTable(existingTable.copy(timeJson = extended, nodesPerDay = newMaxNode))
                }
            }
            imported = true
        }
    }
        }
        warnings.forEach(onError)
        if (imported) onImported()
    } catch (e: kotlinx.coroutines.CancellationException) {
        throw e
    } catch (e: Exception) {
        onError(context.getString(R.string.import_failed, e.message))
    }
}

/**
 * [已废止 v7.10.16x] 旧三层冲突闸门(追加路径唯一调用方已改相对判定, 与
 * AppendAsNew v7.10.16j 同规) — 保留函数体便于回溯, 不再有调用方。
 * 旧策略"导入数据服从闸门(超层课不入库)"在绝对判定下会连坐原表已有超层天
 * 上的无辜候选, 即 2026-09-10 用户报的"预览全不冲突→追加报全冲突"根因。
 */
@Suppress("unused")
internal fun dropThreeLayerCourses(
    keepers: List<CourseEntity>,
    candidates: List<CourseEntity>
): List<CourseEntity> {
    val out = keepers.toMutableList()
    return candidates.filter { cand ->
        val trial = out + cand
        ConflictLayoutEngine.daysExceedingTwoLanes(trial).isEmpty().also { ok ->
            if (ok) out.add(cand)
        }
    }
}

/** 被剔除课所在的 day 集合(用于提示文案)。 */
internal fun conflictDaysBetween(
    before: List<CourseEntity>,
    after: List<CourseEntity>
): Set<Int> = (before.toSet() - after.toSet()).map { it.day }.toSet()

internal fun dayNames(days: Set<Int>, context: Context): String =
    days.sorted().joinToString(" / ") { DateUtils.localizedDay(it, context) }

internal fun coursesConflict(a: CourseEntity, b: CourseEntity): Boolean {
    if (a.day != b.day) return false
    if (a.endWeek < b.startWeek || b.endWeek < a.startWeek) return false
    val aStart = a.startNode
    val aEnd = a.startNode + a.step - 1
    val bStart = b.startNode
    val bEnd = b.startNode + b.step - 1
    return aStart <= bEnd && bStart <= aEnd
}

internal fun uniqueImportedTableName(base: String, existingNames: List<String>, context: Context): String {
    val default = context.getString(R.string.default_table_name)
    val effective = base.ifBlank { default }
    if (effective !in existingNames) return effective.ifBlank { "${default}1" }
    var index = 2
    while ("${effective}$index" in existingNames || "${effective}($index)" in existingNames) index++
    return "${effective}$index"
}
