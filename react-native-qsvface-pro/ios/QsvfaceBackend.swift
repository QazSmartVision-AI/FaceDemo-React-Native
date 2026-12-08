import CoreGraphics
import Foundation
import ImageIO
import QSVFacePro
import UIKit

/// Does the Face SDK work for the TurboModule. Images and the faces detected in them stay here;
/// JS refers to them by id. Results are plain dictionaries/arrays the Obj-C++ layer resolves.
/// Errors are thrown as NSError whose domain is the FaceErrorCode name (for example
/// "licenseExpired"), which the Obj-C++ layer passes to promise reject.
/// Thread-safe registry of QsvFace engines, shared by the TurboModule and the VisionCamera
/// frame processor plugin, so the live camera reuses the one engine (and its loaded models).
final class QsvfaceEngineStore {
  static let shared = QsvfaceEngineStore()
  private var engines: [Int: QsvFace] = [:]
  private var nextId = 1
  private let lock = NSLock()

  func register(_ engine: QsvFace) -> Int {
    lock.lock(); defer { lock.unlock() }
    let handle = nextId; nextId += 1; engines[handle] = engine; return handle
  }
  func get(_ handle: Int) -> QsvFace? { lock.lock(); defer { lock.unlock() }; return engines[handle] }
  func close(_ handle: Int) { lock.lock(); defer { lock.unlock() }; engines.removeValue(forKey: handle)?.close() }
  func closeAll() { lock.lock(); defer { lock.unlock() }; engines.values.forEach { $0.close() }; engines.removeAll() }
}

@objc(QsvfaceBackend)
public class QsvfaceBackend: NSObject {
  private let queue = DispatchQueue(label: "ai.qazsmartvision.qsvface", qos: .userInitiated)
  private var nextId = 1
  private var images: [Int: ImageRecord] = [:]

  private final class ImageRecord {
    let cgImage: CGImage
    var prepared: FaceImage?
    var faces: [Face] = []
    init(_ cgImage: CGImage) { self.cgImage = cgImage }
  }

  /// "basic" (overridden to "pro" in the Pro module).
  @objc public var edition: String { "pro" }

  /// Runs [body] off the main thread and calls resolve/reject.
  private func run(_ resolve: @escaping (Any?) -> Void, _ reject: @escaping (String, String) -> Void,
                   _ body: @escaping () throws -> Any?) {
    queue.async {
      do {
        resolve(try body())
      } catch let error as FaceError {
        reject("\(error.code)", error.errorDescription ?? "\(error.code)")
      } catch let error as BridgeError {
        reject(error.code, error.message)
      } catch {
        reject("unknown", error.localizedDescription)
      }
    }
  }

  @objc(editionWithResolve:reject:)
  public func edition(_ resolve: @escaping (Any?) -> Void, reject: @escaping (String, String) -> Void) {
    resolve(edition)
  }

  @objc(applicationIdWithResolve:reject:)
  public func applicationId(_ resolve: @escaping (Any?) -> Void, reject: @escaping (String, String) -> Void) {
    resolve(Bundle.main.bundleIdentifier ?? "")
  }

  @objc(create:resolve:reject:)
  public func create(_ license: String, resolve: @escaping (Any?) -> Void,
                     reject: @escaping (String, String) -> Void) {
    run(resolve, reject) {
      let engine = try QsvFace(license: license)
      let handle = QsvfaceEngineStore.shared.register(engine)
      return ["handle": handle, "edition": self.edition]
    }
  }

  @objc(close:resolve:reject:)
  public func close(_ handle: Double, resolve: @escaping (Any?) -> Void,
                    reject: @escaping (String, String) -> Void) {
    run(resolve, reject) { QsvfaceEngineStore.shared.close(Int(handle)); return nil }
  }

  @objc(imageFromFile:maxEdge:resolve:reject:)
  public func imageFromFile(_ path: String, maxEdge: Double, resolve: @escaping (Any?) -> Void,
                            reject: @escaping (String, String) -> Void) {
    run(resolve, reject) {
      guard let image = UIImage(contentsOfFile: path) else {
        throw BridgeError("invalidImage", "The image could not be read.")
      }
      return self.add(try Images.upright(image, maxEdge: Int(maxEdge)))
    }
  }

  @objc(imageFromBase64:maxEdge:resolve:reject:)
  public func imageFromBase64(_ base64: String, maxEdge: Double, resolve: @escaping (Any?) -> Void,
                              reject: @escaping (String, String) -> Void) {
    run(resolve, reject) {
      guard let data = Data(base64Encoded: base64), let image = UIImage(data: data) else {
        throw BridgeError("invalidImage", "The image could not be decoded.")
      }
      return self.add(try Images.upright(image, maxEdge: Int(maxEdge)))
    }
  }

  @objc(imageDispose:resolve:reject:)
  public func imageDispose(_ id: Double, resolve: @escaping (Any?) -> Void,
                           reject: @escaping (String, String) -> Void) {
    run(resolve, reject) { self.images.removeValue(forKey: Int(id)); return nil }
  }

  @objc(imageCrop:left:top:right:bottom:size:mirror:quality:resolve:reject:)
  public func imageCrop(_ id: Double, left: Double, top: Double, right: Double, bottom: Double,
                        size: Double, mirror: Bool, quality: Double,
                        resolve: @escaping (Any?) -> Void, reject: @escaping (String, String) -> Void) {
    run(resolve, reject) {
      let record = try self.image(Int(id))
      let region = CGRect(x: left, y: top, width: right - left, height: bottom - top)
      let jpeg = try Images.crop(record.cgImage, region: region, size: Int(size), mirror: mirror,
                                 quality: Int(quality))
      return jpeg.base64EncodedString()
    }
  }

  @objc(detect:imageId:resolve:reject:)
  public func detect(_ handle: Double, imageId: Double, resolve: @escaping (Any?) -> Void,
                     reject: @escaping (String, String) -> Void) {
    run(resolve, reject) {
      let engine = try self.engine(Int(handle))
      let record = try self.image(Int(imageId))
      record.faces = try engine.detect(self.prepared(record))
      return record.faces.map { face -> [String: Any] in
        ["left": Double(face.bounds.minX), "top": Double(face.bounds.minY),
         "right": Double(face.bounds.maxX), "bottom": Double(face.bounds.maxY),
         "confidence": Double(face.confidence), "sharpness": Double(face.sharpness)]
      }
    }
  }

  @objc(checkLiveness:imageId:faceIndex:resolve:reject:)
  public func checkLiveness(_ handle: Double, imageId: Double, faceIndex: Double,
                            resolve: @escaping (Any?) -> Void, reject: @escaping (String, String) -> Void) {
    run(resolve, reject) {
      let (engine, image, face) = try self.faceCall(Int(handle), Int(imageId), Int(faceIndex))
      return Double(try engine.checkLiveness(image, face: face).score)
    }
  }

  @objc(extractTemplate:imageId:faceIndex:resolve:reject:)
  public func extractTemplate(_ handle: Double, imageId: Double, faceIndex: Double,
                              resolve: @escaping (Any?) -> Void, reject: @escaping (String, String) -> Void) {
    run(resolve, reject) {
      let (engine, image, face) = try self.faceCall(Int(handle), Int(imageId), Int(faceIndex))
      return try engine.extractTemplate(image, face: face).serialized().base64EncodedString()
    }
  }

  @objc(analyzeAttributes:imageId:faceIndex:resolve:reject:)
  public func analyzeAttributes(_ handle: Double, imageId: Double, faceIndex: Double,
                                resolve: @escaping (Any?) -> Void, reject: @escaping (String, String) -> Void) {
    run(resolve, reject) {
      guard let attributes = try self.attributes(Int(handle), Int(imageId), Int(faceIndex)) else {
        throw BridgeError("unsupported", "Face attributes need Face SDK Pro.")
      }
      return attributes
    }
  }

  public func attributes(_ handle: Int, _ imageId: Int, _ faceIndex: Int) throws -> [String: Any]? {
    let (engine, image, face) = try faceCall(handle, imageId, faceIndex)
    let a = try engine.analyzeAttributes(image, face: face)
    return [
      "yaw": Double(a.yaw), "pitch": Double(a.pitch), "roll": Double(a.roll),
      "ageYears": Double(a.ageYears), "femaleScore": Double(a.femaleScore),
      "maskScore": Double(a.maskScore), "glassesScore": Double(a.glassesScore),
      "imageLeftEyeClosureScore": Double(a.imageLeftEyeClosureScore),
      "imageRightEyeClosureScore": Double(a.imageRightEyeClosureScore),
      "emotionScores": FaceAttributes.Emotion.allCases.map { Double(a.emotionScore($0)) },
    ]
  }

  // Helpers used by this class and the Pro subclass.

  func newId() -> Int { defer { nextId += 1 }; return nextId }

  private func add(_ image: CGImage) -> [String: Int] {
    let id = newId()
    images[id] = ImageRecord(image)
    return ["id": id, "width": image.width, "height": image.height]
  }

  func engine(_ handle: Int) throws -> QsvFace {
    guard let engine = QsvfaceEngineStore.shared.get(handle) else {
      throw BridgeError("closed", "This QsvFace was closed.")
    }
    return engine
  }

  private func image(_ id: Int) throws -> ImageRecord {
    guard let record = images[id] else { throw BridgeError("closed", "This FaceImage was disposed.") }
    return record
  }

  private func prepared(_ record: ImageRecord) throws -> FaceImage {
    if let prepared = record.prepared { return prepared }
    let prepared = try FaceImage(record.cgImage)
    record.prepared = prepared
    return prepared
  }

  func faceCall(_ handle: Int, _ imageId: Int, _ faceIndex: Int) throws -> (QsvFace, FaceImage, Face) {
    let engine = try engine(handle)
    let record = try image(imageId)
    guard faceIndex >= 0, faceIndex < record.faces.count else {
      throw BridgeError("invalidImage", "The face was not detected in this image.")
    }
    return (engine, try prepared(record), record.faces[faceIndex])
  }
  /// Runs the SDK on one upright, unmirrored frame for the VisionCamera frame processor plugin.
  @objc public static func processFrame(_ handle: Int, cgImage: CGImage) -> [String: Any]? {
    guard let qsv = QsvfaceEngineStore.shared.get(handle) else { return nil }
    do {
      let image = try FaceImage(cgImage)
      let faces = try qsv.detect(image)
      var result: [String: Any] = ["faces": faces.map { face -> [String: Any] in
        ["left": Double(face.bounds.minX), "top": Double(face.bounds.minY),
         "right": Double(face.bounds.maxX), "bottom": Double(face.bounds.maxY),
         "confidence": Double(face.confidence), "sharpness": Double(face.sharpness)]
      }]
      if faces.count == 1, let face = faces.first {
        result["liveness"] = Double(try qsv.checkLiveness(image, face: face).score)
        result["sharpness"] = Double(face.sharpness)
        result["template"] = try qsv.extractTemplate(image, face: face).serialized().base64EncodedString()
        if let attrs = processAttributes(qsv, image, face) { result["attributes"] = attrs }
      }
      return result
    } catch {
      return nil
    }
  }

  /// Face SDK Pro: computes face attributes for the frame processor path.
  static func processAttributes(_ qsv: QsvFace, _ image: FaceImage, _ face: Face) -> [String: Any]? {
    guard let a = try? qsv.analyzeAttributes(image, face: face) else { return nil }
    return [
      "yaw": Double(a.yaw), "pitch": Double(a.pitch), "roll": Double(a.roll),
      "ageYears": Double(a.ageYears), "femaleScore": Double(a.femaleScore),
      "maskScore": Double(a.maskScore), "glassesScore": Double(a.glassesScore),
      "imageLeftEyeClosureScore": Double(a.imageLeftEyeClosureScore),
      "imageRightEyeClosureScore": Double(a.imageRightEyeClosureScore),
      "emotionScores": FaceAttributes.Emotion.allCases.map { Double(a.emotionScore($0)) },
    ]
  }
}

/// A bridge error, with the code named as in the JS FaceErrorCode.
struct BridgeError: Error {
  let code: String
  let message: String
  init(_ code: String, _ message: String) { self.code = code; self.message = message }
}

enum Images {
  static func upright(_ image: UIImage, maxEdge: Int) throws -> CGImage {
    let size = image.size
    let longest = max(size.width, size.height)
    guard longest > 0 else { throw BridgeError("invalidImage", "The image is empty.") }
    let scale = maxEdge > 0 && longest > CGFloat(maxEdge) ? CGFloat(maxEdge) / longest : 1
    let target = CGSize(width: max(1, (size.width * scale).rounded()),
                        height: max(1, (size.height * scale).rounded()))
    guard let context = context(Int(target.width), Int(target.height)) else {
      throw BridgeError("invalidImage", "The image could not be drawn.")
    }
    UIGraphicsPushContext(context)
    context.translateBy(x: 0, y: target.height)
    context.scaleBy(x: 1, y: -1)
    image.draw(in: CGRect(origin: .zero, size: target))
    UIGraphicsPopContext()
    guard let result = context.makeImage() else {
      throw BridgeError("invalidImage", "The image could not be drawn.")
    }
    return result
  }

  static func crop(_ image: CGImage, region: CGRect, size: Int, mirror: Bool, quality: Int) throws -> Data {
    let bounds = CGRect(x: 0, y: 0, width: image.width, height: image.height)
    let clamped = region.integral.intersection(bounds)
    guard !clamped.isEmpty, let cropped = image.cropping(to: clamped), let context = context(size, size) else {
      throw BridgeError("invalidImage", "The region is outside the image.")
    }
    context.interpolationQuality = .high
    if mirror { context.translateBy(x: CGFloat(size), y: 0); context.scaleBy(x: -1, y: 1) }
    context.draw(cropped, in: CGRect(x: 0, y: 0, width: size, height: size))
    guard let out = context.makeImage(),
          let data = UIImage(cgImage: out).jpegData(compressionQuality: CGFloat(quality) / 100) else {
      throw BridgeError("invalidImage", "The image could not be encoded.")
    }
    return data
  }

  private static func context(_ width: Int, _ height: Int) -> CGContext? {
    CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
              space: CGColorSpaceCreateDeviceRGB(),
              bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue
                | CGBitmapInfo.byteOrder32Little.rawValue)
  }
}
