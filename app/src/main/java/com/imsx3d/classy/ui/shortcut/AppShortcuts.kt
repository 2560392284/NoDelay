package com.imsx3d.classy.ui.shortcut

import android.content.Context
import android.content.Intent
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.graphics.drawable.IconCompat
import com.imsx3d.classy.MainActivity
import com.imsx3d.classy.R

/**
 * 长按应用图标的动态快捷方式。
 *
 * 用动态注册而不是 shortcuts.xml：静态快捷方式的 intent 不能带 extra，且
 * targetPackage 写死正式包名后，debug 包（com.nodelay.app.debug）会失效。
 * 三个入口都先落到 MainActivity（已导出），再由它启动应用内的待办页，
 * 避免 launcher 直接启动 exported=false 的 TodosActivity。
 */
object AppShortcuts {

    fun install(context: Context) {
        val newTodo = ShortcutInfoCompat.Builder(context, "new_todo")
            .setShortLabel(context.getString(R.string.shortcut_new_todo_short))
            .setLongLabel(context.getString(R.string.shortcut_new_todo_long))
            .setIcon(IconCompat.createWithResource(context, R.drawable.ic_notification_time))
            .setIntent(
                Intent(context, MainActivity::class.java)
                    .setAction(Intent.ACTION_VIEW)
                    .putExtra(MainActivity.EXTRA_OPEN_TODO_EDITOR, true)
            )
            .build()

        val todoList = ShortcutInfoCompat.Builder(context, "todo_list")
            .setShortLabel(context.getString(R.string.shortcut_todos_short))
            .setLongLabel(context.getString(R.string.shortcut_todos_long))
            .setIcon(IconCompat.createWithResource(context, R.drawable.ic_notifications))
            .setIntent(
                Intent(context, MainActivity::class.java)
                    .setAction(Intent.ACTION_VIEW)
                    .putExtra(MainActivity.EXTRA_OPEN_TODOS, true)
            )
            .build()

        val today = ShortcutInfoCompat.Builder(context, "today")
            .setShortLabel(context.getString(R.string.shortcut_today_short))
            .setLongLabel(context.getString(R.string.shortcut_today_long))
            .setIcon(IconCompat.createWithResource(context, R.drawable.ic_today))
            .setIntent(
                Intent(context, MainActivity::class.java)
                    .setAction(Intent.ACTION_VIEW)
                    .putExtra(MainActivity.EXTRA_OPEN_TAB, MainActivity.TAB_TODAY)
            )
            .build()

        ShortcutManagerCompat.setDynamicShortcuts(context, listOf(newTodo, todoList, today))
    }
}
