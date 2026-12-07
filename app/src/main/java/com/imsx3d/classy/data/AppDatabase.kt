package com.imsx3d.classy.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import com.imsx3d.classy.data.dao.CourseDao
import com.imsx3d.classy.data.dao.CountdownDao
import com.imsx3d.classy.data.dao.ExamDao
import com.imsx3d.classy.data.dao.ImportDraftDao
import com.imsx3d.classy.data.dao.PeriodTableDao
import com.imsx3d.classy.data.dao.PomodoroDao
import com.imsx3d.classy.data.dao.TimeTableDao
import com.imsx3d.classy.data.dao.TodoDao
import com.imsx3d.classy.data.entity.CourseEntity
import com.imsx3d.classy.data.entity.CountdownEntity
import com.imsx3d.classy.data.entity.ExamEntity
import com.imsx3d.classy.data.entity.ImportDraftEntity
import com.imsx3d.classy.data.entity.PeriodTableEntity
import com.imsx3d.classy.data.entity.PomodoroSessionEntity
import com.imsx3d.classy.data.entity.TimeTableEntity
import com.imsx3d.classy.data.entity.TodoEntity

@Database(
    entities = [
        CourseEntity::class,
        TimeTableEntity::class,
        PeriodTableEntity::class,
        ImportDraftEntity::class,
        CountdownEntity::class,
        ExamEntity::class,
        TodoEntity::class,
        PomodoroSessionEntity::class,
    ],
    version = 15,
    exportSchema = true
)
abstract class AppDatabase : RoomDatabase() {

    abstract fun courseDao(): CourseDao
    abstract fun timeTableDao(): TimeTableDao
    abstract fun periodTableDao(): PeriodTableDao
    abstract fun importDraftDao(): ImportDraftDao
    abstract fun countdownDao(): CountdownDao
    abstract fun examDao(): ExamDao
    abstract fun todoDao(): TodoDao
    abstract fun pomodoroDao(): PomodoroDao

    companion object {
        private const val DB_NAME = "sleepy.db"

        @Volatile
        private var instance: AppDatabase? = null

        fun get(context: Context): AppDatabase {
            return instance ?: synchronized(this) {
                instance ?: Room.databaseBuilder(
                    context.applicationContext,
                    AppDatabase::class.java,
                    DB_NAME
                )
                    .addMigrations(*ALL_MIGRATIONS)
                    // 严禁 fallbackToDestructiveMigration — 任意版本升会清空用户课表
                    // 任何 schema 改动必须先在 Migrations.kt 登记, 再升 version
                    .build()
                    .also { instance = it }
            }
        }
    }
}
