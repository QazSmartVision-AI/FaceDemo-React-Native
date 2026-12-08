package ai.qazsmartvision.qsvface

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

class QsvfacePackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
    if (name == QsvfaceModule.NAME) QsvfaceModule(reactContext) else null

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    listOf(QsvFaceCameraViewManager(reactContext))

  override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
    mapOf(
      QsvfaceModule.NAME to ReactModuleInfo(
        QsvfaceModule.NAME, QsvfaceModule.NAME,
        false, false, false, true,
      )
    )
  }
}
