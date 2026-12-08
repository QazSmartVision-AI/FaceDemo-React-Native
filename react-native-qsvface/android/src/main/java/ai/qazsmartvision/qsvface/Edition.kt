package ai.qazsmartvision.qsvface

import ai.qazsmartvision.facesdk.Face
import ai.qazsmartvision.facesdk.QsvFace
import android.graphics.Bitmap
import com.facebook.react.bridge.WritableMap

/** Face SDK (basic edition): no face attributes. */
internal object Edition {
  const val NAME = "basic"

  @Suppress("UNUSED_PARAMETER")
  fun analyzeAttributes(qsv: QsvFace, image: Bitmap, face: Face): WritableMap? = null

  /** Plain-map attributes for the frame processor path. Null in the basic edition. */
  @Suppress("UNUSED_PARAMETER")
  fun analyzeAttributesPlain(qsv: QsvFace, image: Bitmap, face: Face): Map<String, Any>? = null
}
