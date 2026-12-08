package ai.qazsmartvision.qsvface

import ai.qazsmartvision.facesdk.QsvFace
import android.graphics.Bitmap
import android.util.Base64
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

/**
 * Shared registry of QsvFace engines, keyed by the handle returned to JS. Both the TurboModule
 * and a VisionCamera frame processor plugin use it, so the live camera reuses the one engine
 * (and its loaded models) instead of creating a second.
 *
 * [process] runs the SDK on one upright frame and returns plain maps, so it can be called from a
 * frame processor without any React Native types. It is camera-agnostic: this module does not
 * depend on VisionCamera; the app provides the frame processor plugin that calls this.
 */
object QsvfaceEngine {
  private val engines = ConcurrentHashMap<Int, QsvFace>()
  private val nextId = AtomicInteger(1)

  fun register(engine: QsvFace): Int {
    val handle = nextId.getAndIncrement()
    engines[handle] = engine
    return handle
  }

  fun get(handle: Int): QsvFace? = engines[handle]

  fun close(handle: Int) {
    engines.remove(handle)?.close()
  }

  fun closeAll() {
    engines.values.forEach { it.close() }
    engines.clear()
  }

  /**
   * Detects faces in an upright [bitmap] and, when exactly one face is present, also returns its
   * liveness, sharpness, template (base64) and — in Face SDK Pro — attributes. The result is a
   * plain map suitable for a VisionCamera frame processor:
   *   { faces: [{left,top,right,bottom,confidence,sharpness}], live, liveness, sharpness,
   *     template, attributes? }
   */
  fun process(handle: Int, bitmap: Bitmap): Map<String, Any> {
    val qsv = get(handle) ?: throw IllegalStateException("This QsvFace was closed.")
    val faces = qsv.detect(bitmap)
    val faceList = faces.map { face ->
      val b = face.bounds()
      hashMapOf<String, Any>(
        "left" to b.left.toDouble(), "top" to b.top.toDouble(),
        "right" to b.right.toDouble(), "bottom" to b.bottom.toDouble(),
        "confidence" to face.confidence.toDouble(), "sharpness" to face.sharpness.toDouble(),
      )
    }
    val result = hashMapOf<String, Any>("faces" to faceList)
    if (faces.size == 1) {
      val face = faces[0]
      val liveness = qsv.checkLiveness(bitmap, face).score.toDouble()
      val template = qsv.extractTemplate(bitmap, face)
      result["liveness"] = liveness
      result["sharpness"] = face.sharpness.toDouble()
      result["template"] = Base64.encodeToString(template.toByteArray(), Base64.NO_WRAP)
      Edition.analyzeAttributesPlain(qsv, bitmap, face)?.let { result["attributes"] = it }
    }
    return result
  }
}
