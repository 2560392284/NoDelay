package com.imsx3d.classy.util

import android.content.Context
import android.net.Uri
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * 离线中文 OCR：识别图片里的文字，供导入页填入文本框后由用户校正。
 *
 * 用捆绑模型（text-recognition-chinese），不依赖 Google Play 服务；
 * 识别结果只返回纯文本，不猜测课表结构。
 */
object OcrTextRecognizer {

    suspend fun recognize(context: Context, uri: Uri): String = withContext(Dispatchers.IO) {
        val recognizer = TextRecognition.getClient(ChineseTextRecognizerOptions.Builder().build())
        try {
            val image = InputImage.fromFilePath(context, uri)
            Tasks.await(recognizer.process(image)).text
        } finally {
            recognizer.close()
        }
    }
}
