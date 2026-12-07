package com.imsx3d.classy.ui.screen.imports

import android.content.Context
import android.net.Uri
import com.imsx3d.classy.BuildConfig
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.FileUpload
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.TextField
import androidx.compose.material3.SheetState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import com.imsx3d.classy.ui.component.ImportReviewPage
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.imsx3d.classy.R
import com.imsx3d.classy.ui.component.settingsCard
import com.imsx3d.classy.ui.screen.schedule.ScheduleViewModel
import com.imsx3d.classy.ui.theme.SleepyTheme
import com.imsx3d.classy.ui.theme.primaryFilledButtonColors
import com.imsx3d.classy.ui.component.GlasenseSnackbarHost
import com.imsx3d.classy.ui.component.DialogActionButtons
import com.imsx3d.classy.util.TimeTableUtils
import kotlinx.coroutines.launch

/**
 * 添加课程弹窗 — 手动添加与课表/作息表导入的统一入口。
 *
 * 结构（自上而下）：
 *  - 标题栏 "添加课程"
 *  - 手动添加课程（进课程表单）
 *  - 图片识别（课表截图 / 文字截图两条离线识别路径）
 *  - 粘贴文本 / 从文件导入
 *  - 支持的导入类型（按需打开说明页）
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ImportSheet(
    sheetState: SheetState,
    onDismiss: () -> Unit,
    onImported: () -> Unit,
    onManualAdd: () -> Unit = {},
    viewModel: ScheduleViewModel = viewModel()
) {
    val state by viewModel.state.collectAsState()
    val colors = MaterialTheme.colorScheme
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val cannotReadFileMessage = stringResource(R.string.cannot_read_file)
    val readFailedFormat = stringResource(R.string.read_failed)
    val importSuccessMessage = stringResource(R.string.import_success)
    val defaultTableName = stringResource(R.string.default_table_name)

    var showTextEntry by rememberSaveable { mutableStateOf(false) }
    var showFormats by rememberSaveable { mutableStateOf(false) }
    var inputText by rememberSaveable { mutableStateOf("") }
    var detailFormat by remember { mutableStateOf<ImportFormat?>(null) }
    var isLoading by remember { mutableStateOf(false) }
    var isRecognizing by remember { mutableStateOf(false) }
    var isRecognizingTable by remember { mutableStateOf(false) }
    var tableProgress by remember { mutableStateOf(0 to 0) }
    var reviewCells by remember {
        mutableStateOf<List<com.imsx3d.classy.util.TableTimetableOcr.CellResult>?>(null)
    }
    var ocrError by remember { mutableStateOf<String?>(null) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var preview by remember { mutableStateOf<ImportPreview?>(null) }
    var reviewError by remember { mutableStateOf<String?>(null) }
    var pendingMode by remember { mutableStateOf<ImportApplyMode?>(null) }
    var confirmedTableName by remember { mutableStateOf("") }
    var confirmedStartDate by remember { mutableStateOf("") }
    var confirmedTimeJson by remember { mutableStateOf("") }
    // v1.0.56 T6: 第三 Tab「作息表」— 绑定选择; 确认导入时传给 applyImportPreview 落绑定
    var confirmedBindPeriodTableId by remember { mutableStateOf<Long?>(null) }
    // v1.0.56 T9: 纯作息导入 — 解析结果只有作息表没课程时, 走独立确认框(只建作息表)
    var purePeriodName by remember { mutableStateOf("") }
    val allPeriodTables by viewModel.allPeriodTables.collectAsState(initial = emptyList())
    var closing by remember { mutableStateOf(false) }
    var showImageChoice by rememberSaveable { mutableStateOf(false) }
    val snackbar = remember { androidx.compose.material3.SnackbarHostState() }

    fun clearExternalImport() {
        val token = com.imsx3d.classy.MainActivity.pendingImportToken
        com.imsx3d.classy.MainActivity.pendingImportToken = null
        com.imsx3d.classy.MainActivity.pendingImportText = null
        // Application scope survives dismissing the sheet immediately after confirmation.
        if (token != null) kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.IO).launch {
            try { com.imsx3d.classy.util.PendingImportStore.discard(context.applicationContext, token) }
            catch (e: Exception) { android.util.Log.w("Classy", "Unable to remove completed import draft", e) }
        }
    }
    fun closeThen(action: () -> Unit) {
        if (closing) return
        closing = true
        scope.launch {
            try {
                sheetState.hide()
                if (!sheetState.isVisible) {
                    onDismiss()
                    action()
                }
            } finally { closing = false }
        }
    }
    val importCompleted: () -> Unit = {
        clearExternalImport()
        // Keep the confirmed preview alive until the host exits; no flash back to source choices.
        closeThen {
            android.widget.Toast.makeText(context, importSuccessMessage, android.widget.Toast.LENGTH_SHORT).show()
            onImported()
        }
    }
    androidx.compose.runtime.LaunchedEffect(com.imsx3d.classy.MainActivity.pendingImportToken, com.imsx3d.classy.MainActivity.pendingImportText) {
        val token = com.imsx3d.classy.MainActivity.pendingImportToken
        val legacyText = com.imsx3d.classy.MainActivity.pendingImportText
        if (token != null || !legacyText.isNullOrBlank()) {
            isLoading = true
            try {
                val text = if (token != null) kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                    com.imsx3d.classy.util.PendingImportStore.read(context, token)
                } else legacyText.orEmpty()
                preview = buildImportPreview(text, state, context) { errorMsg = it }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                errorMsg = e.message ?: "无法读取导入文件，请重新选择"
            } finally { isLoading = false }
        }
    }

    // 仅 debug: 监听 SharedPreferences 里 "debug_import_text" key, 若非空则自动触发 paste 路径 buildImportPreview
    // 用于 adb 自动化验证 (不需要 UI 点击): run-as com.imsx3d.classy.debug sh -c 'cat > shared_prefs/debug_import.xml <<EOF ... EOF'
    if (BuildConfig.DEBUG) {
        LaunchedEffect(Unit) {
            val ctx = context.applicationContext
            val prefs = ctx.getSharedPreferences("debug_import", Context.MODE_PRIVATE)
            val text = prefs.getString("pending_text", null)
            if (!text.isNullOrBlank()) {
                prefs.edit().remove("pending_text").apply()
                isLoading = true
                try {
                    val p = buildImportPreview(text, state, context) { msg -> errorMsg = msg }
                    if (p != null) preview = p
                } finally {
                    isLoading = false
                }
            }
        }
    }

    val fieldColors = SleepyTheme.fieldColors()

    val imagePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            isRecognizing = true
            ocrError = null
            try {
                val text = com.imsx3d.classy.util.OcrTextRecognizer.recognize(context, uri)
                if (text.isBlank()) {
                    ocrError = context.getString(R.string.import_ocr_empty)
                } else {
                    // 只填文本，不直接解析：识别排版不可靠，让用户先校正再点预览。
                    inputText = if (inputText.isBlank()) text else inputText.trimEnd() + "\n" + text
                    showImageChoice = false
                    showTextEntry = true
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                ocrError = context.getString(R.string.import_ocr_failed)
            } finally {
                isRecognizing = false
            }
        }
    }

    val tablePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            isRecognizingTable = true
            ocrError = null
            tableProgress = 0 to 0
            try {
                val result = com.imsx3d.classy.util.TableTimetableOcr.extract(context, uri) { done, total ->
                    kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.Main) {
                        tableProgress = done to total
                    }
                }
                if (result.cells.isEmpty()) {
                    ocrError = context.getString(R.string.import_table_empty)
                } else {
                    // 不落到文本框：识别率只有六成，逐格对照原图校对比在大段文字里找错快得多。
                    reviewCells = result.cells
                    showImageChoice = false
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                // 找不到表格线时抛出的说明更具体，优先展示它
                ocrError = e.message?.takeIf { it.isNotBlank() }
                    ?: context.getString(R.string.import_table_failed)
            } finally {
                isRecognizingTable = false
            }
        }
    }

    val filePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        uri?.let {
            scope.launch {
                isLoading = true
                try {
                    val text = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                        context.contentResolver.openInputStream(it)?.use { input ->
                            com.imsx3d.classy.util.BoundedImportReader.read(input)
                        } ?: throw Exception(cannotReadFileMessage)
                    }
                    preview = buildImportPreview(text, state, context) { msg -> errorMsg = msg }
                    // 注意: 不要在这里 onDismiss() —— sheet 关掉后 preview state 会随之销毁, dialog 永远不弹。
                    // preview != null 时 ImportPreviewDialog 会在 sheet 之上显示; 用户点确认/取消后再清 state。
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (e: Exception) {
                    errorMsg = readFailedFormat.format(e.message)
                } finally {
                    isLoading = false
                }
            }
        }
    }

    ModalBottomSheet(
        onDismissRequest = { if (!isLoading && !closing) { clearExternalImport(); onDismiss() } },
        sheetState = sheetState,
        // Keep the top safe area outside the measured sheet. Material3 alpha28 consumes
        // top insets from the animated offset; padding them inside a tall scrollable sheet
        // feeds back into its height/Expanded anchor, making the surface creep upward
        // after its content has stopped moving. A fixed outer inset breaks that loop.
        modifier = Modifier.windowInsetsPadding(
            WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal)
        ),
        contentWindowInsets = { WindowInsets.safeDrawing.only(WindowInsetsSides.Bottom) },
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .testTag("import-source-choices")
                .padding(horizontal = 16.dp, vertical = 8.dp)
                .verticalScroll(rememberScrollState())
        ) {
            // 标题
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = stringResource(R.string.add_course_title),
                    style = MaterialTheme.typography.titleLarge,
                    color = colors.onSurface,
                    modifier = Modifier.weight(1f)
                )
            }

            // 行 1：手动添加课程（合并原「添加课程」入口）
            ImportMethodRow(
                icon = Icons.Outlined.Add,
                label = stringResource(R.string.add_course_manual),
                onClick = {
                    if (!isLoading && !closing) closeThen(onManualAdd)
                }
            )

            // 行 2：图片识别（课表截图 / 文字截图，独立于粘贴文本）
            ImportMethodRow(
                icon = Icons.Outlined.Image,
                label = stringResource(R.string.import_ocr),
                onClick = {
                    if (!isLoading && !closing) {
                        ocrError = null
                        showImageChoice = true
                    }
                }
            )

            ImportMethodRow(
                icon = Icons.Outlined.Description,
                label = stringResource(R.string.import_paste),
                trailing = Icons.Outlined.ChevronRight,
                onClick = { if (!isLoading && !closing) showTextEntry = true }
            )

            // 行 4：从文件导入
            ImportMethodRow(
                icon = Icons.Outlined.FileUpload,
                label = stringResource(R.string.import_file),
                onClick = {
                    // OpenDocument() 接受 MIME 数组, 让 picker 只显示 json / 文本文件
                    if (!isLoading && !closing) filePicker.launch(arrayOf("application/json", "text/plain", "text/csv", "text/html", "*/*"))
                }
            )

            Spacer(modifier = Modifier.height(4.dp))

            TextButton(
                onClick = { if (!isLoading && !closing) showFormats = true },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(stringResource(R.string.import_supported_formats))
            }

            Spacer(modifier = Modifier.height(12.dp))
        }

        // 错误反馈通道: 上面 errorMsg → snackbar.showSnackbar 依赖此 host,
        // 之前 sheet 内无 host → 导入失败提示被静默吞掉。默认 M3 配色, 与其余 5 处一致。
        // (原 BoxWithConstraints 包裹层已删: scope 内 maxWidth/maxHeight 从未被消费, lint UnusedBoxWithConstraintsScope)
        GlasenseSnackbarHost(
            hostState = snackbar,
            modifier = Modifier.align(Alignment.CenterHorizontally)
        )

    }

    // Source selection stays compact; keyboard input and long help are full-page tasks.
    // Keep this session alive beneath the task so cancelling a preview restores the input.
    // 校对页用全屏 Dialog 承载：不改变导入面板既有的布局层级，退出后原样回到粘贴面板。
    val reviewing = reviewCells
    if (reviewing != null) {
        androidx.compose.ui.window.Dialog(
            onDismissRequest = { reviewCells = null },
            properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false),
        ) {
            TimetableReviewScreen(
                initial = reviewing,
                onCancel = { reviewCells = null },
                onFinished = { edited ->
                    reviewCells = null
                    inputText = com.imsx3d.classy.util.TableTimetableOcr.toText(edited)
                    scope.launch {
                        isLoading = true
                        try {
                            buildImportPreview(inputText, state, context) { errorMsg = it }
                                ?.let { preview = it }
                        } finally {
                            isLoading = false
                        }
                    }
                },
            )
        }
    }

    if (showTextEntry) {
        ImportReviewPage(
            onDismissRequest = { showTextEntry = false },
            title = { Text(stringResource(R.string.import_paste)) },
            busy = isLoading || closing,
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextField(
                        value = inputText,
                        onValueChange = { inputText = it },
                        modifier = Modifier.fillMaxWidth().heightIn(min = 180.dp),
                        minLines = 6,
                        placeholder = { Text(stringResource(R.string.import_paste_hint)) },
                        enabled = !isLoading && !closing,
                        shape = SleepyTheme.fieldShape,
                        colors = fieldColors
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        scope.launch {
                            isLoading = true
                            try {
                                buildImportPreview(inputText, state, context) { errorMsg = it }
                                    ?.let { preview = it }
                            } finally { isLoading = false }
                        }
                    },
                    enabled = !isLoading && !closing && inputText.isNotBlank(),
                    modifier = Modifier.fillMaxWidth(),
                    colors = primaryFilledButtonColors()
                ) { Text(stringResource(if (isLoading) R.string.import_parsing else R.string.import_preview)) }
                TextButton(onClick = { showTextEntry = false }, enabled = !isLoading && !closing,
                    modifier = Modifier.fillMaxWidth()) { Text(stringResource(R.string.cancel)) }
            }
        )
    }

    if (showFormats) {
        ImportReviewPage(
            onDismissRequest = { showFormats = false },
            title = { Text(stringResource(R.string.import_supported_formats)) },
            text = {
            // 支持的导入类型
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .settingsCard(colors.surfaceContainer)
            ) {
                FormatRow(
                    name = stringResource(R.string.format_wakeup_share),
                    desc = stringResource(R.string.format_wakeup_desc),
                    onDetail = { detailFormat = ImportFormat.WAKEUP_SHARE }
                )
                FormatRow(
                    name = stringResource(R.string.format_wakeup_json),
                    desc = stringResource(R.string.format_json_desc),
                    onDetail = { detailFormat = ImportFormat.WAKEUP_JSON }
                )
                FormatRow(
                    name = stringResource(R.string.format_ics),
                    desc = stringResource(R.string.format_ics_desc),
                    onDetail = { detailFormat = ImportFormat.ICS }
                )
                FormatRow(
                    name = stringResource(R.string.format_csv),
                    desc = stringResource(R.string.format_csv_desc),
                    onDetail = { detailFormat = ImportFormat.CSV }
                )
                FormatRow(
                    name = stringResource(R.string.format_html),
                    desc = stringResource(R.string.format_html_desc),
                    onDetail = { detailFormat = ImportFormat.HTML }
                )
                FormatRow(
                    name = stringResource(R.string.format_plain),
                    desc = stringResource(R.string.format_plain_desc),
                    onDetail = { detailFormat = ImportFormat.PLAIN }
                )
                // UI-27b（用户 2026-09-27 令）：把"旧 sleepy 格式也能导入"摆进列表 ——
                // 读取端本来就兼容（`SleepyNativeFormat.MAGIC_REGEX` 是 `(?:sleepy|classy)`），
                // 但没有入口告诉用户，拿着旧 sleepy 导出的文本会以为不能用。
                // 与「纯文本」是**同一套格式**（只差首行的 magic 词），所以弹窗正文复用同一份规格
                // （PLAIN_LEGACY 只换标题），规格里已注明两种首行都识别。
                FormatRow(
                    name = stringResource(R.string.format_sleepy_plain),
                    desc = stringResource(R.string.format_sleepy_plain_desc),
                    onDetail = { detailFormat = ImportFormat.PLAIN_LEGACY }
                )
            }

            },
            confirmButton = {
                TextButton(onClick = { showFormats = false }, modifier = Modifier.fillMaxWidth()) {
                    Text(stringResource(R.string.back))
                }
            }
        )
    }

    // 图片识别独立入口：课表截图（表格逐格校对） / 文字截图（识别后先改错再解析）
    if (showImageChoice) {
        AlertDialog(
            onDismissRequest = {
                if (!isRecognizing && !isRecognizingTable) {
                    showImageChoice = false
                    ocrError = null
                }
            },
            title = { Text(stringResource(R.string.import_ocr)) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Button(
                        onClick = {
                            if (!isRecognizing && !isRecognizingTable) tablePicker.launch("image/*")
                        },
                        enabled = !isRecognizing && !isRecognizingTable,
                        modifier = Modifier.fillMaxWidth(),
                        colors = primaryFilledButtonColors()
                    ) { Text(stringResource(R.string.import_table_pick)) }
                    OutlinedButton(
                        onClick = {
                            if (!isRecognizing && !isRecognizingTable) imagePicker.launch("image/*")
                        },
                        enabled = !isRecognizing && !isRecognizingTable,
                        modifier = Modifier.fillMaxWidth()
                    ) { Text(stringResource(R.string.import_ocr_pick)) }
                    if (isRecognizing) {
                        Text(
                            text = stringResource(R.string.import_ocr_recognizing),
                            style = MaterialTheme.typography.bodySmall,
                            color = colors.onSurfaceVariant
                        )
                    }
                    if (isRecognizingTable) {
                        Text(
                            text = if (tableProgress.second > 0) {
                                stringResource(
                                    R.string.import_table_progress,
                                    tableProgress.first,
                                    tableProgress.second
                                )
                            } else {
                                stringResource(R.string.import_table_recognizing)
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = colors.onSurfaceVariant
                        )
                    }
                    if (ocrError != null) {
                        Text(
                            ocrError!!,
                            color = colors.error,
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
            },
            confirmButton = {},
            dismissButton = {
                TextButton(
                    onClick = { showImageChoice = false; ocrError = null },
                    enabled = !isRecognizing && !isRecognizingTable
                ) { Text(stringResource(R.string.cancel)) }
            }
        )
    }

    // 格式详情弹窗 ("支持格式"每行 ⓘ 点开)
    detailFormat?.let { fmt ->
        FormatDetailDialog(format = fmt, onDismiss = { detailFormat = null })
    }

    // 2026-09-18 用户: 报错必须统一弹窗(不再是 Snackbar 一闪即逝) — 文件导入场景
    // 无 WebView/dump 可导, 单确定按钮。成功/状态类提示仍走 snackbar 不动。
    if (errorMsg != null) {
        AlertDialog(
            onDismissRequest = { errorMsg = null },
            title = { Text(stringResource(R.string.jw_error_dialog_title)) },
            text = {
                Column {
                    Text(
                        text = errorMsg!!,
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 320.dp)
                            .verticalScroll(rememberScrollState())
                    )
                    Spacer(Modifier.height(8.dp))
                    DialogActionButtons(
                        confirmText = stringResource(R.string.jw_err_dismiss),
                        onConfirm = { errorMsg = null }
                    )
                }
            },
            confirmButton = {},
            dismissButton = {}
        )
    }


    // 预览对话框
    preview?.let { currentPreview ->
        // v1.0.56 T9: 纯作息导入(只有 P 区块/节次, 零课程) — 不进课程确认框,
        // 弹独立命名框(预填全局唯一名, 用户可改), 确认只建作息表不建空课表。
        val isPurePeriod = currentPreview.parseResult.courses.isEmpty() &&
            currentPreview.parseResult.periodTable != null
        if (isPurePeriod) {
            val pt = currentPreview.parseResult.periodTable!!
            androidx.compose.runtime.LaunchedEffect(currentPreview) {
                // 预填名 = 源名参与全局唯一名顺延(课程表∪作息表), 后缀 2/3 预览即可见
                val courseNames = viewModel.getAllTableNamesOnce()
                val periodNames = viewModel.getAllPeriodTableNamesOnce()
                purePeriodName = TimeTableUtils.suggestUniqueName(pt.name, courseNames, periodNames)
            }
            val candidate = purePeriodName.trim()
            val nameTaken = candidate.isNotBlank() && TimeTableUtils.isTableNameTaken(
                candidate,
                state.tables.map { it.name },
                allPeriodTables.map { it.name }
            )
            AlertDialog(
                onDismissRequest = { if (!isLoading) { preview = null; clearExternalImport() } },
                title = { Text(stringResource(R.string.period_table_import_title), color = colors.onSurface) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Text(
                            text = stringResource(R.string.period_table_import_body),
                            style = MaterialTheme.typography.bodyMedium,
                            color = colors.onSurfaceVariant
                        )
                        TextField(
                            value = purePeriodName,
                            onValueChange = { purePeriodName = it },
                            label = { Text(stringResource(R.string.period_table_name_label)) },
                            singleLine = true,
                            isError = nameTaken,
                            supportingText = if (nameTaken) {
                                { Text(stringResource(R.string.period_table_name_taken)) }
                            } else null,
                            modifier = Modifier.fillMaxWidth(),
                            shape = SleepyTheme.fieldShape,
                            colors = SleepyTheme.fieldColors()
                        )
                        Spacer(modifier = Modifier.height(12.dp))
                        // 2026-09-16 用户: 裸 TextButton 无边界无色块 — 统一色块按钮行
                        com.imsx3d.classy.ui.component.DialogActionButtons(
                            confirmText = stringResource(R.string.period_table_import_confirm),
                            onConfirm = {
                                if (isLoading) return@DialogActionButtons
                                isLoading = true
                                scope.launch {
                                    isLoading = true
                                    try {
                                        applyPurePeriodImport(
                                            name = candidate,
                                            parsed = pt,
                                            onImported = importCompleted,
                                            onError = { msg -> errorMsg = msg; pendingMode = null }
                                        )
                                    } finally {
                                        isLoading = false
                                    }
                                }
                            },
                            dismissText = stringResource(R.string.cancel),
                            onDismiss = { if (!isLoading) { preview = null; clearExternalImport() } },
                            confirmEnabled = !isLoading && candidate.isNotBlank() && !nameTaken
                        )
                    }
                },
                confirmButton = {},
                dismissButton = {}
            )
            return@let
        }
        ImportPreviewDialog(
            preview = currentPreview,
            busy = isLoading || closing,
            onDismiss = { if (!isLoading) { preview = null; clearExternalImport() } },
            onApply = { mode ->
                if (isLoading) return@ImportPreviewDialog
                val existingTable = state.currentTable
                confirmedStartDate = currentPreview.parseResult.startDate.ifBlank {
                    existingTable?.startDate ?: java.time.LocalDate.now().toString()
                }
                confirmedTableName = currentPreview.parseResult.tableName.ifBlank {
                    existingTable?.name ?: defaultTableName
                }
                // v7.10.16k 无损合并(用户 2026-09-03「哪个大用哪个, 最完整优先」):
                // 不再 ifBlank 单选 — 老表作息与导入作息逐节合并, 节次数取双方最大,
                // 并拓到导入课程实际到达的最大节。导入源 13 节绝不被老表 10 节压小。
                confirmedTimeJson = TimeTableUtils.mergeMostComplete(
                    currentJson = existingTable?.timeJson ?: "",
                    incomingJson = currentPreview.parseResult.timeJson,
                    requiredNodeCount = currentPreview.parseResult.nodesPerDay
                )
                reviewError = null
                confirmedBindPeriodTableId = null
                pendingMode = mode
            }
        )
    }

    if (preview != null && pendingMode != null) {
        // 追加模式: 追加到已存在的课表, 命名由目标课表自带, 不需要再问用户
        // 直接走 applyImportPreview, 跳过 ImportConfirmDialog
        val pending = pendingMode!!
        if (pending == ImportApplyMode.AppendNonConflict || pending == ImportApplyMode.AppendAll) {
            LaunchedEffect(Unit) {
                scope.launch {
                    isLoading = true
                    try {
                        applyImportPreview(
                            preview = preview!!,
                            mode = pending,
                            confirmedStartDateRaw = preview!!.parseResult.startDate.ifBlank {
                                state.currentTable?.startDate ?: java.time.LocalDate.now().toString()
                            },
                            confirmedTableName = state.currentTable?.name ?: "",
                            // v7.10.16k: 与确认框路径同一无损合并 — 老表∪导入, 节次取最大
                            confirmedTimeJson = TimeTableUtils.mergeMostComplete(
                                currentJson = state.currentTable?.timeJson ?: "",
                                incomingJson = preview!!.parseResult.timeJson,
                                requiredNodeCount = preview!!.parseResult.nodesPerDay
                            ),
                            context = context,
                            onImported = importCompleted,
                            onError = { msg -> errorMsg = msg; pendingMode = null }
                        )
                    } finally {
                        isLoading = false
                    }
                }
            }
        } else {
            ImportConfirmDialog(
                busy = isLoading,
                submitError = reviewError,
                startDate = confirmedStartDate,
                tableName = confirmedTableName,
                timeJson = confirmedTimeJson,
                // 仅"创建新课表"或"追加为新课表"需要命名; 覆盖课表用户已在用同一个, 不强制重命名
                showTableName = pending == ImportApplyMode.ImportAsNew || pending == ImportApplyMode.AppendAsNew,
                onTableNameChange = { confirmedTableName = it },
                onStartDateChange = { confirmedStartDate = it },
                onTimeJsonChange = { confirmedTimeJson = it },
                onDismiss = { if (!isLoading) pendingMode = null },
                // v1.0.56 T6: 第三 Tab「作息表」
                periodTableOptions = allPeriodTables.map {
                    com.imsx3d.classy.ui.component.PeriodTableOption(it.id, it.name, it.nodesPerDay)
                },
                selectedPeriodTableId = confirmedBindPeriodTableId,
                onSelectPeriodTable = { confirmedBindPeriodTableId = it },
                periodTableTimeJsonById = allPeriodTables.associate { it.id to it.timeJson },
                onConfirm = {
                    if (isLoading) return@ImportConfirmDialog
                    val mode = pendingMode ?: return@ImportConfirmDialog
                    val currentPreview = preview ?: return@ImportConfirmDialog
                    reviewError = null
                    isLoading = true
                    scope.launch {
                        isLoading = true
                        try {
                            // 「确认导入」= 唯一写库点, 点下即落库。
                            // 之后不再跳编辑课表页 — 那个页面有「保存」按钮, 会造成
                            // "没点保存数据也在"的假保存闸误导(用户以为还有反悔机会, 实际已提交)。
                            applyImportPreview(
                                preview = currentPreview,
                                mode = mode,
                                confirmedStartDateRaw = confirmedStartDate,
                                confirmedTableName = confirmedTableName,
                                confirmedTimeJson = confirmedTimeJson,
                                context = context,
                                onImported = importCompleted,
                                onError = { msg -> reviewError = msg },
                                bindPeriodTableId = confirmedBindPeriodTableId
                            )
                        } finally {
                            isLoading = false
                        }
                    }
                }
            )
        }
    }
}
