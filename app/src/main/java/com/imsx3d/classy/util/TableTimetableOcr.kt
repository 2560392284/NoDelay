package com.imsx3d.classy.util

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * 表格课表 OCR：把「行=节次、列=星期」的课表照片切成格子，逐格识别，
 * 再拼成纯文本解析器认识的「课程名 教师 地点 星期 节次 周次」格式。
 *
 * 为什么不直接整图识别：整图只能得到从上到下的线性文字，表格的行列关系会丢，
 * 而且纸质课表的小字（单字约 10px）在整图分辨率下认不出来。
 * 实测 1280x1910 的纸质课表：整图只认出左侧时间列；切成 8x12 格并放大 4 倍后，
 * 课程名、地点基本可读。
 *
 * 识别结果只当作草稿：错字靠用户在校对表里改，这里不做联网纠错。
 */
object TableTimetableOcr {

    /** 二值化阈值：纸面偏灰、表格线偏淡时 140 会漏掉右半张表的线。 */
    private const val BINARY_THRESHOLD = 170

    /** 解码时把长边压到这个值以内，避免手机原图（4000px 级）在切格时爆内存。 */
    private const val MAX_WIDTH = 1600

    /** 单格放大倍数：放大后单字高度约 40px，才进入 ML Kit 的舒适区。 */
    private const val CELL_SCALE = 5

    private const val MIN_CELL_SIZE = 12

    /** 识别前在格子四周补的白边（放大后的像素）。ML Kit 对紧贴边缘的文字识别率明显下降。 */
    private const val CELL_PADDING = 40

    /** 调试开关：排查识别率时打开，会打印每格的原始识别行（含课表内容，发版必须是 false）。 */
    private const val DEBUG_LOG = false

    data class Result(
        /** 拼好的纯文本，可直接喂给 ScheduleParser。 */
        val text: String,
        val rowCount: Int,
        val colCount: Int,
        val recognizedCells: Int,
        /** 逐格数据，供校对页展示「原图 + 识别字段」。 */
        val cells: List<CellResult>,
    )

    /**
     * 校对页的单格数据。
     * thumbnail 是放大后的格子照片（宽 420px），够在校对页铺满一屏宽度看清笔画。
     */
    data class CellResult(
        val row: Int,
        val col: Int,
        val name: String,
        val teacher: String,
        val room: String,
        val weeks: String,
        val thumbnail: Bitmap,
    )

    /** 校对页改完字段后重新拼文本：走同一套连堂合并，保证和直接识别时的口径一致。 */
    fun toText(cells: List<CellResult>): String = buildText(
        normalizeNames(
            cells.map {
                Cell(it.row, it.col, CellInfo(it.name, it.teacher, it.room, it.weeks), it.thumbnail)
            }
        )
    )

    private data class Cell(
        val row: Int,
        val col: Int,
        val info: CellInfo,
        val thumb: Bitmap,
    )

    private data class CellInfo(
        val name: String,
        val teacher: String,
        val room: String,
        val weeks: String,
    )

    /** 校对页缩略图目标宽度：够铺满 360dp 屏幕的预览区，又不至于占太多内存。 */
    private const val THUMB_WIDTH = 420

    private fun createThumbnail(src: Bitmap): Bitmap {
        if (src.width <= THUMB_WIDTH) return Bitmap.createBitmap(src)
        val h = (src.height.toLong() * THUMB_WIDTH / src.width).toInt().coerceAtLeast(1)
        return Bitmap.createScaledBitmap(src, THUMB_WIDTH, h, true)
    }

    suspend fun extract(
        context: Context,
        uri: Uri,
        onProgress: suspend (done: Int, total: Int) -> Unit = { _, _ -> },
    ): Result = withContext(Dispatchers.IO) {
        val bitmap = decodeBitmap(context, uri)
        try {
            val dark = toDarkMap(bitmap)
            val rows = detectHorizontalLines(dark, bitmap.width, bitmap.height)
            require(rows.size >= 3) { "没有找到课表横线，请换一张更清晰、正对拍摄的照片" }
            val cols = detectVerticalLines(dark, bitmap.width, bitmap.height, rows.first(), rows.last())
            require(cols.size >= 3) { "没有找到课表竖线，请换一张更清晰、正对拍摄的照片" }
            if (DEBUG_LOG) {
                android.util.Log.d("TableOcr", "rows=${rows.size} cols=${cols.size} rowsAt=$rows colsAt=$cols")
            }

            val recognizer = TextRecognition.getClient(ChineseTextRecognizerOptions.Builder().build())
            val cells = ArrayList<Cell>()
            try {
                val rowTotal = rows.size - 1
                val colTotal = cols.size - 1
                var done = 0
                for (r in 0 until rowTotal) {
                    for (c in 0 until colTotal) {
                        done++
                        onProgress(done, rowTotal * colTotal)
                        // 第 0 行是星期表头、第 0 列是节次时间，都不参与课程解析
                        if (r == 0 || c == 0) continue
                        val cellBitmap = cropCell(bitmap, rows, cols, r, c) ?: continue
                        val thumb = createThumbnail(cellBitmap)
                        val lines = try {
                            recognizeLines(recognizer, cellBitmap)
                        } finally {
                            cellBitmap.recycle()
                        }
                        if (lines.isEmpty()) {
                            thumb.recycle()
                            continue
                        }
                        if (DEBUG_LOG) android.util.Log.d("TableOcr", "r${r}c${c} raw=$lines")
                        val info = parseCell(lines)
                        if (info == null) {
                            thumb.recycle()
                            if (DEBUG_LOG) android.util.Log.d("TableOcr", "r${r}c${c} 解析失败")
                            continue
                        }
                        if (DEBUG_LOG) {
                            android.util.Log.d(
                                "TableOcr",
                                "r${r}c${c} => ${info.name} / ${info.teacher} / ${info.room} / ${info.weeks}"
                            )
                        }
                        cells += Cell(r, c, info, thumb)
                    }
                }
            } finally {
                recognizer.close()
            }

            val normalized = normalizeNames(cells)
            Result(
                text = buildText(normalized),
                rowCount = rows.size - 1,
                colCount = cols.size - 1,
                recognizedCells = normalized.size,
                cells = normalized.map {
                    CellResult(
                        row = it.row,
                        col = it.col,
                        name = it.info.name,
                        teacher = it.info.teacher,
                        room = it.info.room,
                        weeks = it.info.weeks,
                        thumbnail = it.thumb,
                    )
                },
            )
        } finally {
            bitmap.recycle()
        }
    }

    private fun decodeBitmap(context: Context, uri: Uri): Bitmap {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        context.contentResolver.openInputStream(uri)?.use {
            BitmapFactory.decodeStream(it, null, bounds)
        }
        var sample = 1
        while (bounds.outWidth / sample > MAX_WIDTH) sample *= 2
        val opts = BitmapFactory.Options().apply { inSampleSize = sample }
        return context.contentResolver.openInputStream(uri)?.use {
            BitmapFactory.decodeStream(it, null, opts)
        } ?: throw IllegalStateException("无法读取这张图片")
    }

    private fun toDarkMap(bmp: Bitmap): BooleanArray {
        val w = bmp.width
        val h = bmp.height
        val pixels = IntArray(w * h)
        bmp.getPixels(pixels, 0, w, 0, 0, w, h)
        val dark = BooleanArray(w * h)
        for (i in pixels.indices) {
            val p = pixels[i]
            val gray = ((p shr 16 and 0xFF) * 299 + (p shr 8 and 0xFF) * 587 + (p and 0xFF) * 114) / 1000
            dark[i] = gray < BINARY_THRESHOLD
        }
        return dark
    }

    private fun runs(mask: BooleanArray): List<IntRange> {
        val out = ArrayList<IntRange>()
        var start = -1
        for (i in mask.indices) {
            if (mask[i]) {
                if (start < 0) start = i
            } else if (start >= 0) {
                out += start until i
                start = -1
            }
        }
        if (start >= 0) out += start until mask.size
        return out
    }

    /** 连续暗像素段合并成一条线，取中点；gap 用来吞掉扫描噪声造成的一两个像素断裂。 */
    private fun mergeCenters(mask: BooleanArray, gap: Int = 6): List<Int> {
        val rs = runs(mask)
        if (rs.isEmpty()) return emptyList()
        val out = ArrayList<Int>()
        var s = rs.first().first
        var e = rs.first().last
        for (i in 1 until rs.size) {
            val r = rs[i]
            if (r.first - e <= gap) {
                e = r.last
            } else {
                out += (s + e) / 2
                s = r.first
                e = r.last
            }
        }
        out += (s + e) / 2
        return out
    }

    private fun detectHorizontalLines(dark: BooleanArray, w: Int, h: Int): List<Int> {
        val mask = BooleanArray(h)
        for (y in 0 until h) {
            var count = 0
            val base = y * w
            for (x in 0 until w) if (dark[base + x]) count++
            mask[y] = count > w * 0.45f
        }
        return mergeCenters(mask)
    }

    private fun detectVerticalLines(
        dark: BooleanArray,
        w: Int,
        h: Int,
        top: Int,
        bottom: Int,
    ): List<Int> {
        val bandHeight = (bottom - top).coerceAtLeast(1)
        val mask = BooleanArray(w)
        for (x in 0 until w) {
            var count = 0
            for (y in top..bottom) if (dark[y * w + x]) count++
            mask[x] = count > bandHeight * 0.55f
        }
        val detected = mergeCenters(mask).filter { it > 50 }.toMutableList()
        if (detected.size < 3) return detected

        // 拍照时纸面右侧常偏亮，竖线会漏检。按已检出线的中位间距向右递推补齐，
        // 补到超过「内容右边界」为止，否则最右两列会被整个丢掉。
        val steps = detected.zipWithNext { a, b -> b - a }.sorted()
        val step = steps[steps.size / 2].toFloat()
        var rightEdge = w - 1
        for (x in w - 1 downTo 0) {
            var count = 0
            for (y in top..bottom) if (dark[y * w + x]) count++
            if (count > bandHeight * 0.08f) {
                rightEdge = x
                break
            }
        }
        while (detected.last() + step * 0.6f < rightEdge) {
            detected += (detected.last() + step).toInt()
        }
        return detected
    }

    private fun cropCell(bmp: Bitmap, rows: List<Int>, cols: List<Int>, r: Int, c: Int): Bitmap? {
        // 只内缩 1px：横线本身有 2-3px 宽，之前缩 2px 会把格子第一行的字顶切掉，
        // 表现为课程名整行丢失、只剩教师名（真机实测：大学体育被认成「李张」）。
        val y0 = (rows[r] + 1).coerceIn(0, bmp.height - 1)
        val y1 = (rows[r + 1] - 1).coerceIn(y0 + 1, bmp.height)
        val x0 = (cols[c] + 1).coerceIn(0, bmp.width - 1)
        val x1 = (cols[c + 1] - 1).coerceIn(x0 + 1, bmp.width)
        if (x1 - x0 < MIN_CELL_SIZE || y1 - y0 < MIN_CELL_SIZE) return null
        val crop = Bitmap.createBitmap(bmp, x0, y0, x1 - x0, y1 - y0)
        val scaled = Bitmap.createScaledBitmap(crop, crop.width * CELL_SCALE, crop.height * CELL_SCALE, true)
        if (scaled !== crop) crop.recycle()
        return padWhite(scaled, CELL_PADDING)
    }

    /** 四周补白：格子是贴着表格线裁的，一个字都不留边，ML Kit 对贴边文字识别很差。 */
    private fun padWhite(src: Bitmap, pad: Int): Bitmap {
        val out = Bitmap.createBitmap(
            src.width + pad * 2,
            src.height + pad * 2,
            Bitmap.Config.ARGB_8888,
        )
        val canvas = android.graphics.Canvas(out)
        canvas.drawColor(android.graphics.Color.WHITE)
        canvas.drawBitmap(src, pad.toFloat(), pad.toFloat(), null)
        src.recycle()
        return out
    }

    private fun recognizeLines(recognizer: TextRecognizer, bmp: Bitmap): List<String> {
        val image = InputImage.fromBitmap(bmp, 0)
        val result = Tasks.await(recognizer.process(image))
        return result.textBlocks
            .flatMap { it.lines }
            .map { it.text.trim() }
            .filter { it.isNotEmpty() }
    }

    /** 兜底：括号被认残时抹掉残留的括号字符（内容已由 cutAtTeachNoise 截掉）。 */
    private val strayBracketRegex = Regex("""[\[［【\]］】()（）]""")

    private val weekRangeRegex = Regex("""(\d{1,2})\s*[-–—~]\s*(\d{1,2})""")
    private val weekHintRegex = Regex("""单周|双周|全周|全部|周次""")

    /**
     * 地点特征。只留「楼室栋馆厅号」这类几乎不会出现在课程名里的字。
     * 刻意排除「教」（健康教育）、「区」（中医内科会被认成「中区为科」）、「场」（市场）。
     */
    private val roomHintRegex = Regex("""楼|室|栋|馆|厅|号""")

    /**
     * 从「学时标注」的起点截断，而不是先清理再整行用。
     * ML Kit 把「讲课学时」认成过「计深学时」「讲课芋时」「讲ば学时」「課学时」等十几种变体，
     * 逐词穷举一定漏，所以这里只认「起点特征」：左括号，或「讲/实/理」开头，或「学时」二字。
     */
    private val teachCutRegex = Regex("""[\[［【(（]|讲\s*[課课深讯谋ば学]|实践学时|实验学时|理论学时|学\s*[时時叶芋肘]""")

    /** 从第一个噪声特征处直接把后半行砍掉，避免「讲课芋时」这类残片留在课程名末尾。 */
    private fun cutAtTeachNoise(raw: String): String {
        val match = teachCutRegex.find(raw) ?: return raw
        return raw.substring(0, match.range.first)
    }

    /**
     * 截断后行尾可能只剩半截噪声字，长度还够时削掉。
     * 注意不能含「学」「时」：「药理学」「中医内科学」的结尾就是「学」，误删会毁掉整门课名。
     */
    private val tailNoiseChars = "课課叶芋肘時"

    private fun trimTailNoise(s: String): String {
        var t = s
        while (t.length > 2 && t.last() in tailNoiseChars) {
            t = t.dropLast(1)
        }
        return t
    }

    /** 行首可能粘着表格线的残影或全角引号，一并剥掉。 */
    private val edgeJunk = charArrayOf('|', '「', '」', '·', '.', '，', ',', '、', '：', ':', ' ', '!', '！', '。')

    private fun cleanLine(raw: String): String = trimTailNoise(
        cutAtTeachNoise(raw)
            .replace(strayBracketRegex, "")
            .trim()
            .trim(*edgeJunk)
    )

    /**
     * 按特征而不是按行号分配字段：OCR 经常少认一行，死按顺序会整体错位。
     */
    private fun parseCell(lines: List<String>): CellInfo? {
        var weeks = ""
        var room = ""
        val rest = ArrayList<String>()
        for (raw in lines) {
            val line = cleanLine(raw)
            if (line.isEmpty()) continue
            val weekMatch = weekRangeRegex.find(line)
            when {
                weekMatch != null && (weekHintRegex.containsMatchIn(line) || line.length <= 12) -> {
                    if (weeks.isEmpty()) {
                        weeks = "${weekMatch.groupValues[1]}-${weekMatch.groupValues[2]}"
                    }
                }
                roomHintRegex.containsMatchIn(line) && room.isEmpty() -> room = line
                else -> rest += line
            }
        }
        val name = rest.firstOrNull()?.takeIf { it.length >= 2 } ?: return null
        val teacher = rest.drop(1).firstOrNull { it.length in 2..4 }.orEmpty()
        // 周次枚举校验：一学期不会超过 25 周，超出或倒序的一定是识别错，宁可留空让用户填
        if (weeks.isNotEmpty()) {
            val parts = weeks.split("-")
            val start = parts.getOrNull(0)?.toIntOrNull() ?: 0
            val end = parts.getOrNull(1)?.toIntOrNull() ?: 0
            if (start !in 1..25 || end !in 1..25 || start > end) weeks = ""
        }
        return CellInfo(name = name, teacher = teacher, room = room, weeks = weeks)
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

    /** 连堂课判定阈值：字符集合重合度。低于它说明是两门不同的课，不能合并。 */
    private const val SIMILAR_THRESHOLD = 0.45f

    /**
     * 课程名相似度：按「同位置字符相同」的个数除以较长串长度。
     * 不用字符集合重合度——「中医内科学」与「中区为科」的集合重合度只有 0.33，
     * 但按位置看前两个字就对上了，更符合形近字误识的实际形态。
     */
    private fun similarity(a: String, b: String): Float {
        if (a == b) return 1f
        if (a.isEmpty() || b.isEmpty()) return 0f
        val limit = minOf(a.length, b.length)
        var same = 0
        for (i in 0 until limit) if (a[i] == b[i]) same++
        return same.toFloat() / maxOf(a.length, b.length)
    }

    private fun similar(a: String, b: String): Boolean = similarity(a, b) >= SIMILAR_THRESHOLD

    /**
     * 判定相邻两格是否同一门连堂课。
     * 课程名像就算；课程名不像但教师和周次都完全一致，也算——
     * 「中医内科学」和「中区为科」名字相似度只有 0.4，但教师同为谢玲芳、周次同为 2-15，
     * 这是比字面更可靠的证据。
     */
    private fun isSameCourse(a: CellInfo, b: CellInfo): Boolean {
        if (similarity(a.name, b.name) >= SIMILAR_THRESHOLD) return true
        return a.teacher.isNotEmpty() && a.teacher == b.teacher &&
            a.weeks.isNotEmpty() && a.weeks == b.weeks
    }

    /**
     * 同列相邻格的课程名聚类统一。
     *
     * 一门连堂课在表格里会被切成上下两三格，每格识别结果都不同
     * （「中医内科学」在三格里被认成「中医内科学」「中区为科」「中医內科学」）。
     * 这里把相邻且相似的格子归为一组，统一成出现次数最多、同票时取最长的写法；
     * 教师名和地点同样按多数票统一，避免同一门课冒出三个不同的教师。
     */
    private fun normalizeNames(cells: List<Cell>): List<Cell> {
        val out = ArrayList<Cell>(cells.size)
        for ((_, list) in cells.groupBy { it.col }) {
            val sorted = list.sortedBy { it.row }
            var i = 0
            while (i < sorted.size) {
                var j = i
                while (j + 1 < sorted.size &&
                    sorted[j + 1].row == sorted[j].row + 1 &&
                    isSameCourse(sorted[j].info, sorted[j + 1].info)
                ) {
                    j++
                }
                val group = sorted.subList(i, j + 1)
                // 先取最长的写法（信息最完整），长度相同时再比「与全组平均最像」。
                // 只按平均相似度选会偏向短名：「中医內科」四字比「中医内科学」五字更容易拿高分。
                val names = group.map { it.info.name }
                val bestName = names.maxWithOrNull(
                    compareBy<String>(
                        { it.length },
                        { candidate -> names.sumOf { other -> similarity(candidate, other).toDouble() } },
                    )
                ) ?: sorted[i].info.name
                val bestTeacher = group.map { it.info.teacher }
                    .filter { it.isNotEmpty() }
                    .groupingBy { it }
                    .eachCount()
                    .entries
                    .maxWithOrNull(compareBy { it.value })
                    ?.key
                    .orEmpty()
                val bestRoom = group.map { it.info.room }
                    .filter { it.isNotEmpty() }
                    .groupingBy { it }
                    .eachCount()
                    .entries
                    .maxWithOrNull(compareBy { it.value })
                    ?.key
                    .orEmpty()
                for (k in i..j) {
                    out += sorted[k].copy(
                        info = sorted[k].info.copy(
                            name = bestName,
                            teacher = bestTeacher,
                            room = bestRoom,
                        )
                    )
                }
                i = j + 1
            }
        }
        return out
    }

    private fun buildText(cells: List<Cell>): String {
        val sb = StringBuilder()
        for ((col, list) in cells.groupBy { it.col }.toSortedMap()) {
            val sorted = list.sortedBy { it.row }
            var i = 0
            while (i < sorted.size) {
                val cur = sorted[i]
                var endRow = cur.row
                while (i + 1 < sorted.size &&
                    sorted[i + 1].row == endRow + 1 &&
                    similar(cur.info.name, sorted[i + 1].info.name)
                ) {
                    i++
                    endRow = sorted[i].row
                }
                sb.append(
                    listOf(
                        cur.info.name,
                        cur.info.teacher.ifBlank { "-" },
                        cur.info.room.ifBlank { "-" },
                        dayName(col),
                        if (endRow > cur.row) "${cur.row}-${endRow}" else "${cur.row}",
                        cur.info.weeks.ifBlank { "1-20" },
                    ).joinToString(" ")
                ).append('\n')
                i++
            }
        }
        return sb.toString().trim()
    }
}
