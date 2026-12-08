import { TurboModuleRegistry, type TurboModule } from 'react-native';

// The native TurboModule interface. Images and the faces detected in them stay on the native
// side; JS refers to them by numeric id. Image bytes and templates cross as base64 strings.
// The higher-level API in index.tsx wraps this.
export interface Spec extends TurboModule {
  /** "basic" or "pro": the SDK edition this module links. */
  edition(): Promise<string>;
  /** This app's application id (Android) or bundle identifier (iOS). */
  applicationId(): Promise<string>;

  /** Checks the license and loads the models. Returns the engine handle and edition. */
  create(license: string): Promise<{ handle: number; edition: string }>;
  close(handle: number): Promise<void>;

  /** Decodes an image file, applies EXIF orientation, scales to maxEdge. Returns id/width/height. */
  imageFromFile(
    path: string,
    maxEdge: number
  ): Promise<{ id: number; width: number; height: number }>;
  /** Decodes base64-encoded image bytes (JPEG, PNG, HEIC…), like imageFromFile. */
  imageFromBase64(
    base64: string,
    maxEdge: number
  ): Promise<{ id: number; width: number; height: number }>;
  imageDispose(id: number): Promise<void>;

  /** Crops a region (clamped), scales to size x size, returns base64 JPEG. */
  imageCrop(
    id: number,
    left: number,
    top: number,
    right: number,
    bottom: number,
    size: number,
    mirror: boolean,
    quality: number
  ): Promise<string>;

  /** Faces in the image, largest first: {left, top, right, bottom, confidence, sharpness}. */
  detect(handle: number, imageId: number): Promise<Array<Object>>;
  checkLiveness(handle: number, imageId: number, faceIndex: number): Promise<number>;
  /** The face template, base64-encoded. */
  extractTemplate(handle: number, imageId: number, faceIndex: number): Promise<string>;
  /** Face SDK Pro only: head pose, age, gender, mask, glasses, eye state and expression. */
  analyzeAttributes(handle: number, imageId: number, faceIndex: number): Promise<Object>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('Qsvface');
