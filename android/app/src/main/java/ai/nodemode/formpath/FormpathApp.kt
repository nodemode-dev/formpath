package ai.nodemode.formpath

import android.app.Application

class FormpathApp : Application() {
    val engine: Engine by lazy { Engine(this) }
}
