package ai.qazsmartvision.qsvface

import ai.qazsmartvision.facesdk.Face
import ai.qazsmartvision.facesdk.FaceException
import ai.qazsmartvision.facesdk.QsvFace
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.os.Build
import android.util.Base64
import androidx.exifinterface.media.ExifInterface
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.nio.ByteBuffer
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * React Native TurboModule bridging the Face SDK (AAR). Images and the faces detected in them
 * stay on this side; JS refers to them by id. SDK calls run on one background thread.
 */
class QsvfaceModule(reactContext: ReactApplicationContext) :
  NativeQsvfaceSpec(reactContext) {

  private val worker: ExecutorService = Executors.newSingleThreadExecutor()
  private val nextId = AtomicInteger(1)
  private val images = HashMap<Int, ImageRecord>()

  private class ImageRecord(val bitmap: Bitmap) {
    var faces: List<Face> = emptyList()
  }

  private class CallError(val code: String, message: String) : Exception(message)

  override fun getName() = NAME

  override fun invalidate() {
    worker.execute {
      QsvfaceEngine.closeAll()
      images.values.forEach { it.bitmap.recycle() }
      images.clear()
    }
    worker.shutdown()
    super.invalidate()
  }

  /** Runs [body] on the worker and resolves/rejects [promise] with a Face SDK error code. */
  private fun run(promise: Promise, body: () -> Any?) {
    worker.execute {
      try {
        promise.resolve(body())
      } catch (error: FaceException) {
        promise.reject(codeName(error.code), error.message, error)
      } catch (error: CallError) {
        promise.reject(error.code, error.message, error)
      } catch (error: IOException) {
        promise.reject("invalidImage", error.message ?: "The image could not be read.", error)
      } catch (error: Exception) {
        promise.reject("unknown", error.message ?: error.toString(), error)
      }
    }
  }

  override fun edition(promise: Promise) = run(promise) { Edition.NAME }

  override fun applicationId(promise: Promise) = run(promise) { reactApplicationContext.packageName }

  override fun create(license: String, promise: Promise) = run(promise) {
    val qsv = QsvFace.create(reactApplicationContext, license)
    val handle = QsvfaceEngine.register(qsv)
    Arguments.createMap().apply {
      putInt("handle", handle)
      putString("edition", Edition.NAME)
    }
  }

  override fun close(handle: Double, promise: Promise) = run(promise) {
    QsvfaceEngine.close(handle.toInt())
    null
  }

  override fun imageFromFile(path: String, maxEdge: Double, promise: Promise) = run(promise) {
    add(Images.decode(File(path).readBytes(), maxEdge.toInt()))
  }

  override fun imageFromBase64(base64: String, maxEdge: Double, promise: Promise) = run(promise) {
    add(Images.decode(Base64.decode(base64, Base64.DEFAULT), maxEdge.toInt()))
  }

  override fun imageDispose(id: Double, promise: Promise) = run(promise) {
    images.remove(id.toInt())?.bitmap?.recycle()
    null
  }

  override fun imageCrop(
    id: Double, left: Double, top: Double, right: Double, bottom: Double,
    size: Double, mirror: Boolean, quality: Double, promise: Promise,
  ) = run(promise) {
    val bitmap = image(id.toInt()).bitmap
    val jpeg = Images.crop(bitmap, left.toFloat(), top.toFloat(), right.toFloat(), bottom.toFloat(),
      size.toInt(), mirror, quality.toInt())
    Base64.encodeToString(jpeg, Base64.NO_WRAP)
  }

  override fun detect(handle: Double, imageId: Double, promise: Promise) = run(promise) {
    val record = image(imageId.toInt())
    record.faces = engine(handle.toInt()).detect(record.bitmap)
    val array: WritableArray = Arguments.createArray()
    for (face in record.faces) {
      val box = face.bounds()
      array.pushMap(Arguments.createMap().apply {
        putDouble("left", box.left.toDouble())
        putDouble("top", box.top.toDouble())
        putDouble("right", box.right.toDouble())
        putDouble("bottom", box.bottom.toDouble())
        putDouble("confidence", face.confidence.toDouble())
        putDouble("sharpness", face.sharpness.toDouble())
      })
    }
    array
  }

  override fun checkLiveness(handle: Double, imageId: Double, faceIndex: Double, promise: Promise) =
    run(promise) {
      val record = image(imageId.toInt())
      engine(handle.toInt()).checkLiveness(record.bitmap, face(record, faceIndex.toInt())).score.toDouble()
    }

  override fun extractTemplate(handle: Double, imageId: Double, faceIndex: Double, promise: Promise) =
    run(promise) {
      val record = image(imageId.toInt())
      val template = engine(handle.toInt()).extractTemplate(record.bitmap, face(record, faceIndex.toInt()))
      Base64.encodeToString(template.toByteArray(), Base64.NO_WRAP)
    }

  override fun analyzeAttributes(handle: Double, imageId: Double, faceIndex: Double, promise: Promise) =
    run(promise) {
      val record = image(imageId.toInt())
      Edition.analyzeAttributes(engine(handle.toInt()), record.bitmap, face(record, faceIndex.toInt()))
        ?: throw CallError("unsupported", "Face attributes need Face SDK Pro.")
    }

  private fun add(bitmap: Bitmap): WritableMap {
    val id = nextId.getAndIncrement()
    images[id] = ImageRecord(bitmap)
    return Arguments.createMap().apply {
      putInt("id", id)
      putInt("width", bitmap.width)
      putInt("height", bitmap.height)
    }
  }

  private fun engine(handle: Int): QsvFace =
    QsvfaceEngine.get(handle) ?: throw CallError("closed", "This QsvFace was closed.")

  private fun image(id: Int): ImageRecord =
    images[id] ?: throw CallError("closed", "This FaceImage was disposed.")

  private fun face(record: ImageRecord, faceIndex: Int): Face =
    record.faces.getOrNull(faceIndex)
      ?: throw CallError("invalidImage", "The face was not detected in this image.")

  companion object {
    const val NAME = NativeQsvfaceSpec.NAME

    /** LICENSE_APP_MISMATCH -> licenseAppMismatch, matching the JS FaceErrorCode. */
    fun codeName(code: FaceException.Code): String {
      val parts = code.name.lowercase().split('_')
      return parts.first() + parts.drop(1).joinToString("") { it.replaceFirstChar(Char::uppercaseChar) }
    }
  }
}

internal object Images {
  /** Decodes an upright ARGB bitmap no larger than maxEdge on its longest side. */
  fun decode(bytes: ByteArray, maxEdge: Int): Bitmap {
    val decoded = if (Build.VERSION.SDK_INT >= 28) {
      val source = ImageDecoder.createSource(ByteBuffer.wrap(bytes))
      ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
        decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        val edge = max(info.size.width, info.size.height)
        if (maxEdge > 0 && edge > maxEdge) {
          val scale = maxEdge.toFloat() / edge
          decoder.setTargetSize(max(1, (info.size.width * scale).roundToInt()),
            max(1, (info.size.height * scale).roundToInt()))
        }
      }
    } else {
      decodeLegacy(bytes, maxEdge)
    }
    return if (decoded.config == Bitmap.Config.ARGB_8888) decoded
      else decoded.copy(Bitmap.Config.ARGB_8888, false).also { decoded.recycle() }
  }

  /** Android 7 to 8.1: BitmapFactory, then the EXIF orientation and the size limit. */
  private fun decodeLegacy(bytes: ByteArray, maxEdge: Int): Bitmap {
    val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)
    val edge = max(options.outWidth, options.outHeight)
    if (edge <= 0) throw IOException("The image could not be decoded.")
    options.inJustDecodeBounds = false
    while (maxEdge > 0 && edge / options.inSampleSize > maxEdge * 2) options.inSampleSize *= 2
    val image = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)
      ?: throw IOException("The image could not be decoded.")
    val orientation = ExifInterface(ByteArrayInputStream(bytes))
      .getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
    val transform = Matrix()
    when (orientation) {
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> transform.setScale(-1f, 1f)
      ExifInterface.ORIENTATION_ROTATE_180 -> transform.setRotate(180f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> transform.setScale(1f, -1f)
      ExifInterface.ORIENTATION_TRANSPOSE -> { transform.setRotate(90f); transform.postScale(-1f, 1f) }
      ExifInterface.ORIENTATION_ROTATE_90 -> transform.setRotate(90f)
      ExifInterface.ORIENTATION_TRANSVERSE -> { transform.setRotate(-90f); transform.postScale(-1f, 1f) }
      ExifInterface.ORIENTATION_ROTATE_270 -> transform.setRotate(-90f)
    }
    val longest = max(image.width, image.height)
    if (maxEdge in 1 until longest) {
      val scale = maxEdge.toFloat() / longest
      transform.postScale(scale, scale)
    }
    if (transform.isIdentity) return image
    val result = Bitmap.createBitmap(image, 0, 0, image.width, image.height, transform, true)
    if (result != image) image.recycle()
    return result
  }

  /** Crops a region (clamped), scales it to size x size, mirrors if asked, encodes JPEG. */
  fun crop(image: Bitmap, l: Float, t: Float, r: Float, b: Float, size: Int, mirror: Boolean,
           quality: Int): ByteArray {
    val left = l.roundToInt().coerceIn(0, image.width - 1)
    val top = t.roundToInt().coerceIn(0, image.height - 1)
    val right = r.roundToInt().coerceIn(left + 1, image.width)
    val bottom = b.roundToInt().coerceIn(top + 1, image.height)
    val transform = Matrix().apply {
      setScale((if (mirror) -size else size).toFloat() / (right - left), size.toFloat() / (bottom - top))
    }
    val crop = Bitmap.createBitmap(image, left, top, right - left, bottom - top, transform, true)
    val out = ByteArrayOutputStream()
    crop.compress(Bitmap.CompressFormat.JPEG, min(100, max(1, quality)), out)
    if (crop != image) crop.recycle()
    return out.toByteArray()
  }
}
