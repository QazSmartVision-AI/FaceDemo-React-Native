package ai.qazsmartvision.qsvface

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.common.MapBuilder
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp

/** ViewManager for the native QsvFaceCamera view. Old-architecture bridge (requireNativeComponent). */
class QsvFaceCameraViewManager(private val reactContext: ReactApplicationContext) :
  SimpleViewManager<QsvFaceCameraView>() {

  override fun getName() = "QsvFaceCamera"

  override fun createViewInstance(context: ThemedReactContext) = QsvFaceCameraView(context)

  override fun onAfterUpdateTransaction(view: QsvFaceCameraView) {
    super.onAfterUpdateTransaction(view)
    view.start()
  }

  override fun onDropViewInstance(view: QsvFaceCameraView) {
    view.release()
    super.onDropViewInstance(view)
  }

  @ReactProp(name = "handle", defaultInt = 0)
  fun setHandle(view: QsvFaceCameraView, value: Int) = view.setHandle(value)

  @ReactProp(name = "lensFacing")
  fun setLensFacing(view: QsvFaceCameraView, value: String?) = view.setLensFacing(value ?: "front")

  @ReactProp(name = "active", defaultBoolean = true)
  fun setActive(view: QsvFaceCameraView, value: Boolean) = view.setActive(value)

  override fun getExportedCustomDirectEventTypeConstants(): Map<String, Any> =
    MapBuilder.of("onFaces", MapBuilder.of("registrationName", "onFaces"))
}
