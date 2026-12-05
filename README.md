# 别拖了 / NoDelay

Android 课表应用，基于 [Classy](https://github.com/IMSX3D/Classy)（GPL-3.0）二次开发，Classy 又基于 [sleepy](https://github.com/lingion/sleepy)（GPL-3.0）。

## 功能

- 课表：网格 / 周视图 / 今日视图，支持学期周次、单双周、临时调课
- 导入：349 所学校教务、ICS / CSV / 文本 / WakeUp
- 桌面小组件：今日、两日、本周
- 提醒：课前提醒与每日摘要
- 主题：浅色 / 深色、动态取色、自定义背景
- 本地优先：课表保存在设备上，日常查看离线可用

## 目录

- 仓库根目录：Android 应用源码（Kotlin + Jetpack Compose），GPL-3.0
- `legacy-web/`：旧版 Web / PWA，Apache-2.0，不再维护，不属于 Android 应用

## 构建

前置：JDK 17+（本项目用 JDK 21 验证）、Android SDK Platform 37、Build Tools 37。

```powershell
.\gradlew.bat :app:assembleDebug
adb install -r app\build\outputs\apk\debug\app-arm64-v8a-debug.apk
```

`local.properties` 写 `sdk.dir=D:/dev/Android/Sdk`，该文件不入库。

正式发布需要配置自己的签名；当前仓库没有提交任何密钥。

## 许可证与源码

- Android 应用：GNU GPL v3.0，见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)
- 旧 Web 版：Apache-2.0，见 [legacy-web/LICENSE](legacy-web/LICENSE)
- 对应源码：<https://github.com/2560392284/NoDelay>

Classy 与 sleepy 的版权归各自作者所有；本项目的修改同样以 GPL-3.0 授权。
