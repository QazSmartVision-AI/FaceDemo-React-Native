package ai.qazsmartvision.qsvface

import ai.qazsmartvision.facesdk.Face
import ai.qazsmartvision.facesdk.FaceAttributes
import ai.qazsmartvision.facesdk.QsvFace
import android.graphics.Bitmap
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap

/** Face SDK Pro: adds face attributes. */
internal object Edition {
  const val NAME = "pro"

  fun analyzeAttributes(qsv: QsvFace, image: Bitmap, face: Face): WritableMap {
    val a = qsv.analyzeAttributes(image, face)
    val scores = Arguments.createArray()
    for (emotion in FaceAttributes.Emotion.values()) scores.pushDouble(a.emotionScore(emotion).toDouble())
    return Arguments.createMap().apply {
      putDouble("yaw", a.yaw.toDouble())
      putDouble("pitch", a.pitch.toDouble())
      putDouble("roll", a.roll.toDouble())
      putDouble("ageYears", a.ageYears.toDouble())
      putDouble("femaleScore", a.femaleScore.toDouble())
      putDouble("maskScore", a.maskScore.toDouble())
      putDouble("glassesScore", a.glassesScore.toDouble())
      putDouble("imageLeftEyeClosureScore", a.imageLeftEyeClosureScore.toDouble())
      putDouble("imageRightEyeClosureScore", a.imageRightEyeClosureScore.toDouble())
      putArray("emotionScores", scores)
    }
  }

  /** Plain-map attributes for the frame processor path. */
  fun analyzeAttributesPlain(qsv: QsvFace, image: Bitmap, face: Face): Map<String, Any> {
    val a = qsv.analyzeAttributes(image, face)
    return hashMapOf(
      "yaw" to a.yaw.toDouble(), "pitch" to a.pitch.toDouble(), "roll" to a.roll.toDouble(),
      "ageYears" to a.ageYears.toDouble(), "femaleScore" to a.femaleScore.toDouble(),
      "maskScore" to a.maskScore.toDouble(), "glassesScore" to a.glassesScore.toDouble(),
      "imageLeftEyeClosureScore" to a.imageLeftEyeClosureScore.toDouble(),
      "imageRightEyeClosureScore" to a.imageRightEyeClosureScore.toDouble(),
      "emotionScores" to FaceAttributes.Emotion.values().map { a.emotionScore(it).toDouble() },
    )
  }
}
