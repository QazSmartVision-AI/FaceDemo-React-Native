package ai.qazsmartvision.qsvface

import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.graphics.Matrix
import android.util.Base64
import android.util.Size
import android.widget.FrameLayout
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event
import java.util.concurrent.Executors

/**
 * A native camera view that runs the Face SDK on each preview frame and emits an "onFaces" event
 * to JS — the reference architecture, so detection is real-time with no photo capture or bridge
 * image round-trip. JS draws the boxes from the event geometry and does 1:N matching.
 *
 * Props: handle (the QsvFace engine handle from QsvFace.create), lensFacing ("front"/"back"),
 * active (bool). Event payload: { faces: [{left,top,right,bottom,liveness,sharpness,template}],
 * frameWidth, frameHeight, mirrored }.
 */
@SuppressLint("ViewConstructor")
class QsvFaceCameraView(private val context: ThemedReactContext) :
  FrameLayout(context), LifecycleOwner {

  private val previewView = PreviewView(context).apply {
    layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)
    scaleType = PreviewView.ScaleType.FILL_CENTER
  }
  private val registry = LifecycleRegistry(this)
  private val analysisExecutor = Executors.newSingleThreadExecutor()
  private var provider: ProcessCameraProvider? = null

  private var handle = 0
  private var useFront = true
  private var active = true
  @Volatile private var busy = false

  init {
    addView(previewView)
    registry.currentState = Lifecycle.State.CREATED
  }

  override val lifecycle: Lifecycle get() = registry

  // React Native only measures/lays out views in its shadow tree. The PreviewView we add here is
  // invisible to that layout pass, so without this it stays 0x0 — the preview Surface is never
  // created and CameraX times out configuring the capture session (a black preview). Re-run a
  // manual measure+layout whenever a layout is requested, as RN native views with native children
  // must do.
  private val measureAndLayout = Runnable {
    measure(
      MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
      MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY))
    layout(left, top, right, bottom)
  }

  override fun requestLayout() {
    super.requestLayout()
    post(measureAndLayout)
  }

  fun setHandle(value: Int) { handle = value; restart() }
  fun setLensFacing(value: String) { useFront = value != "back"; restart() }
  fun setActive(value: Boolean) { active = value; restart() }

  fun start() {
    registry.currentState = Lifecycle.State.RESUMED
    val future = ProcessCameraProvider.getInstance(context)
    future.addListener({
      provider = future.get()
      bind()
    }, ContextCompat.getMainExecutor(context))
  }

  fun release() {
    registry.currentState = Lifecycle.State.DESTROYED
    provider?.unbindAll()
    analysisExecutor.shutdown()
  }

  private fun restart() {
    if (provider != null && registry.currentState.isAtLeast(Lifecycle.State.CREATED)) bind()
  }

  private fun bind() {
    val provider = provider ?: return
    if (handle == 0) return
    provider.unbindAll()
    if (!active) return
    val selector = if (useFront) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
    val preview = Preview.Builder().build().also { it.setSurfaceProvider(previewView.surfaceProvider) }
    val analysis = ImageAnalysis.Builder()
      .setResolutionSelector(
        ResolutionSelector.Builder()
          .setResolutionStrategy(ResolutionStrategy(Size(720, 1280),
            ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER))
          .build())
      .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
      .build()
    val mirrored = useFront
    analysis.setAnalyzer(analysisExecutor) { image -> analyze(image, mirrored) }
    try {
      registry.currentState = Lifecycle.State.RESUMED
      provider.bindToLifecycle(this, selector, preview, analysis)
    } catch (_: Exception) {
    }
  }

  private fun analyze(image: ImageProxy, mirrored: Boolean) {
    if (busy || handle == 0) { image.close(); return }
    busy = true
    try {
      val rotation = image.imageInfo.rotationDegrees
      val bitmap = image.use { upright(it.toBitmap(), rotation) }
      val frameWidth = bitmap.width
      val frameHeight = bitmap.height
      val result = QsvfaceEngine.process(handle, bitmap)
      @Suppress("UNCHECKED_CAST")
      val faces = result["faces"] as? List<Map<String, Any>> ?: emptyList()
      // For the single-face "stop on match" result screen, capture a crop of the face (mirrored
      // to match the front-camera preview) before the frame is recycled.
      val crop = if (faces.size == 1) cropFaceJpeg(bitmap, faces[0], mirrored) else null
      bitmap.recycle()
      // process() returns the single-face scores at the top level; attach to the one face.
      val out = Arguments.createArray()
      for ((i, f) in faces.withIndex()) {
        val m: WritableMap = Arguments.createMap()
        m.putDouble("left", (f["left"] as Number).toDouble())
        m.putDouble("top", (f["top"] as Number).toDouble())
        m.putDouble("right", (f["right"] as Number).toDouble())
        m.putDouble("bottom", (f["bottom"] as Number).toDouble())
        m.putDouble("sharpness", (f["sharpness"] as Number).toDouble())
        if (i == 0 && faces.size == 1) {
          (result["liveness"] as? Number)?.let { m.putDouble("liveness", it.toDouble()) }
          (result["template"] as? String)?.let { m.putString("template", it) }
          (result["attributes"] as? Map<*, *>)?.let { m.putMap("attributes", toWritable(it)) }
          crop?.let { m.putString("crop", it) }
        }
        out.pushMap(m)
      }
      val event = Arguments.createMap()
      event.putArray("faces", out)
      event.putInt("frameWidth", frameWidth)
      event.putInt("frameHeight", frameHeight)
      event.putBoolean("mirrored", mirrored)
      // Bridgeless/New Architecture: dispatch through the EventDispatcher, not getJSModule.
      val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(context, id)
      dispatcher?.dispatchEvent(OnFacesEvent(UIManagerHelper.getSurfaceId(this), id, event))
    } catch (_: Exception) {
    } finally {
      busy = false
    }
  }

  private fun upright(raw: Bitmap, rotation: Int): Bitmap {
    if (rotation % 360 == 0) return raw
    val m = Matrix().apply { postRotate(rotation.toFloat()) }
    val r = Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, m, true)
    if (r != raw) raw.recycle()
    return r
  }

  /** A square JPEG crop (as a data: URI) around the face, flipped for the front-camera preview. */
  private fun cropFaceJpeg(src: Bitmap, f: Map<String, Any>, mirror: Boolean): String? = try {
    val left = (f["left"] as Number).toInt()
    val top = (f["top"] as Number).toInt()
    val right = (f["right"] as Number).toInt()
    val bottom = (f["bottom"] as Number).toInt()
    val cx = (left + right) / 2
    val cy = (top + bottom) / 2
    val half = (maxOf(right - left, bottom - top) * 0.7f).toInt().coerceAtLeast(1)
    val x = (cx - half).coerceIn(0, src.width - 1)
    val y = (cy - half).coerceIn(0, src.height - 1)
    val w = (half * 2).coerceAtMost(src.width - x)
    val h = (half * 2).coerceAtMost(src.height - y)
    if (w <= 0 || h <= 0) null else {
      val m = Matrix().apply { if (mirror) preScale(-1f, 1f) }
      val crop = Bitmap.createBitmap(src, x, y, w, h, m, true)
      val out = java.io.ByteArrayOutputStream()
      crop.compress(Bitmap.CompressFormat.JPEG, 85, out)
      crop.recycle()
      "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
    }
  } catch (_: Exception) { null }

  private fun toWritable(map: Map<*, *>): WritableMap {
    val w = Arguments.createMap()
    for ((k, v) in map) {
      val key = k.toString()
      when (v) {
        is Number -> w.putDouble(key, v.toDouble())
        is Boolean -> w.putBoolean(key, v)
        is String -> w.putString(key, v)
        is List<*> -> {
          val arr = Arguments.createArray()
          v.forEach { if (it is Number) arr.pushDouble(it.toDouble()) }
          w.putArray(key, arr)
        }
      }
    }
    return w
  }
}

/** The "onFaces" event, dispatched through the New Architecture EventDispatcher. */
private class OnFacesEvent(surfaceId: Int, viewId: Int, private val payload: WritableMap) :
  Event<OnFacesEvent>(surfaceId, viewId) {
  override fun getEventName() = "onFaces"
  override fun getEventData(): WritableMap = payload
}
