// Face SDK for React Native: face detection, face sharpness, passive liveness and face
// templates for 1:1 and 1:N matching, on Android and iOS. Face SDK Pro adds face attributes.
// Everything runs on the device.
//
//   const qsv = await QsvFace.create(license);
//   const image = await FaceImage.fromFile(path);
//   const faces = await qsv.detect(image);              // largest face first
//   const liveness = await qsv.checkLiveness(image, faces[0]);
//   const template = await qsv.extractTemplate(image, faces[0]);
//   const score = FaceTemplate.verify(template, enrolled);
//   await image.dispose();
import { requireNativeComponent, type ViewProps } from 'react-native';
import { Buffer } from 'buffer';
import Native from './NativeQsvface';

/** Why an SDK call failed. Matches the native error codes. */
export type FaceErrorCode =
  | 'licenseInvalid'
  | 'licenseAppMismatch'
  | 'licenseExpired'
  | 'modelUnavailable'
  | 'invalidImage'
  | 'inferenceFailed'
  | 'invalidTemplate'
  | 'closed'
  | 'unsupported'
  | 'unknown';

/** An error from the Face SDK. */
export class FaceError extends Error {
  constructor(
    public readonly code: FaceErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'FaceError';
  }
}

const CODES: FaceErrorCode[] = [
  'licenseInvalid',
  'licenseAppMismatch',
  'licenseExpired',
  'modelUnavailable',
  'invalidImage',
  'inferenceFailed',
  'invalidTemplate',
  'closed',
  'unsupported',
  'unknown',
];

async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error: any) {
    const code = CODES.includes(error?.code) ? error.code : 'unknown';
    throw new FaceError(code as FaceErrorCode, error?.message ?? String(error));
  }
}

export type FaceSdkEdition = 'basic' | 'pro';

/** A face found by {@link QsvFace.detect}. Use it only with the image it was found in. */
export interface Face {
  /** Face box in image pixels. */
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  /** Detector confidence, 0..1. */
  readonly confidence: number;
  /** Face sharpness (OFIQ), 0..100, higher is sharper. Measures blur only. */
  readonly sharpness: number;
}

/** The result of {@link QsvFace.checkLiveness}. */
export interface LivenessResult {
  /** 0..1, higher is more likely a live person. */
  readonly score: number;
}

export type Gender = 'female' | 'male';
export type Emotion =
  | 'angry'
  | 'disgusted'
  | 'scared'
  | 'happy'
  | 'neutral'
  | 'sad'
  | 'surprised';

const EMOTIONS: Emotion[] = [
  'angry',
  'disgusted',
  'scared',
  'happy',
  'neutral',
  'sad',
  'surprised',
];

const PRESENCE = 0.5;
const EYE_CLOSURE = 0.05;

/** Face attributes from {@link QsvFace.analyzeAttributes} (Face SDK Pro). */
export class FaceAttributes {
  /** Head pose in degrees. yaw is positive turning toward the image's right, pitch looking up,
   *  roll tilted counterclockwise in the image. */
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
  /** Estimated age in years. */
  readonly ageYears: number;
  readonly femaleScore: number;
  readonly maskScore: number;
  readonly glassesScore: number;
  /** Eye closure scores. Left and right refer to the image, not the person. */
  readonly imageLeftEyeClosureScore: number;
  readonly imageRightEyeClosureScore: number;
  private readonly emotionScores: number[];

  /** @internal */
  constructor(m: any) {
    this.yaw = num(m.yaw);
    this.pitch = num(m.pitch);
    this.roll = num(m.roll);
    this.ageYears = num(m.ageYears);
    this.femaleScore = num(m.femaleScore);
    this.maskScore = num(m.maskScore);
    this.glassesScore = num(m.glassesScore);
    this.imageLeftEyeClosureScore = num(m.imageLeftEyeClosureScore);
    this.imageRightEyeClosureScore = num(m.imageRightEyeClosureScore);
    this.emotionScores = (m.emotionScores as number[]).map(num);
  }

  get gender(): Gender {
    return this.femaleScore >= PRESENCE ? 'female' : 'male';
  }
  get hasMask(): boolean {
    return this.maskScore >= PRESENCE;
  }
  get hasGlasses(): boolean {
    return this.glassesScore >= PRESENCE;
  }
  get isImageLeftEyeOpen(): boolean {
    return this.imageLeftEyeClosureScore < EYE_CLOSURE;
  }
  get isImageRightEyeOpen(): boolean {
    return this.imageRightEyeClosureScore < EYE_CLOSURE;
  }
  emotionScore(emotion: Emotion): number {
    return this.emotionScores[EMOTIONS.indexOf(emotion)] ?? 0;
  }
  /** The most likely expression. */
  get emotion(): Emotion {
    let best = 0;
    for (let i = 1; i < this.emotionScores.length; i++) {
      if (this.emotionScores[i]! > this.emotionScores[best]!) best = i;
    }
    return EMOTIONS[best]!;
  }
}

function num(v: any): number {
  return typeof v === 'number' ? v : Number(v);
}

/** An image prepared for the SDK. It lives on the native side, so call {@link dispose}. */
export class FaceImage {
  /** @internal */
  constructor(
    readonly id: number,
    readonly width: number,
    readonly height: number
  ) {}

  private disposed = false;

  /** Decodes an image file, applies EXIF orientation and scales its longest edge to maxEdge. */
  static async fromFile(path: string, maxEdge = 1600): Promise<FaceImage> {
    const r = await call(() => Native.imageFromFile(path, maxEdge));
    return new FaceImage(r.id, r.width, r.height);
  }

  /** Decodes base64-encoded image bytes (JPEG, PNG, HEIC…), like {@link fromFile}. */
  static async fromBase64(base64: string, maxEdge = 1600): Promise<FaceImage> {
    const r = await call(() => Native.imageFromBase64(base64, maxEdge));
    return new FaceImage(r.id, r.width, r.height);
  }

  /** Crops a square around a region, scaled to size px, as base64 JPEG. mirror flips it
   *  left-right, as a front camera preview shows it. */
  cropBase64(
    region: { left: number; top: number; right: number; bottom: number },
    { size = 320, mirror = false, quality = 90 } = {}
  ): Promise<string> {
    this.check();
    return call(() =>
      Native.imageCrop(
        this.id,
        region.left,
        region.top,
        region.right,
        region.bottom,
        size,
        mirror,
        quality
      )
    );
  }

  /** Crops a square around a region as a data: URI, ready for an <Image> source. */
  async cropUri(
    region: { left: number; top: number; right: number; bottom: number },
    opts = {}
  ): Promise<string> {
    return 'data:image/jpeg;base64,' + (await this.cropBase64(region, opts));
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    await call(() => Native.imageDispose(this.id));
  }

  /** @internal */
  check() {
    if (this.disposed) throw new FaceError('closed', 'This FaceImage was disposed.');
  }
}

/** The Face SDK. Create one instance and reuse it: creating it checks the license and loads the
 *  models (a few hundred milliseconds). Every call runs on a background thread. */
export class QsvFace {
  /** @internal */
  constructor(
    private readonly handle: number,
    readonly edition: FaceSdkEdition
  ) {}

  private closed = false;

  /** The native engine handle, for the VisionCamera frame processor plugin. */
  get nativeHandle(): number {
    return this.handle;
  }

  /** Checks the license and loads the models. Throws {@link FaceError} if it can't be used. */
  static async create(license: string): Promise<QsvFace> {
    const r = await call(() => Native.create(license));
    return new QsvFace(r.handle, r.edition === 'pro' ? 'pro' : 'basic');
  }

  /** The edition linked into this build of the app. */
  static async linkedEdition(): Promise<FaceSdkEdition> {
    return (await call(() => Native.edition())) === 'pro' ? 'pro' : 'basic';
  }

  /** This app's application id (Android) or bundle identifier (iOS): what a license covers. */
  static applicationId(): Promise<string> {
    return call(() => Native.applicationId());
  }

  /** Finds the faces in the image, largest first. */
  async detect(image: FaceImage): Promise<Face[]> {
    this.ensureOpen();
    image.check();
    const list = await call(() => Native.detect(this.handle, image.id));
    return list.map((f: any, i: number) => ({
      left: num(f.left),
      top: num(f.top),
      right: num(f.right),
      bottom: num(f.bottom),
      confidence: num(f.confidence),
      sharpness: num(f.sharpness),
      // The native side keeps the detected faces; a face is referenced by its index.
      __index: i,
    }));
  }

  /** Scores whether the face is a live person (0..1). Your app chooses the threshold. */
  async checkLiveness(image: FaceImage, face: FaceRef): Promise<LivenessResult> {
    this.ensureOpen();
    image.check();
    return { score: await call(() => Native.checkLiveness(this.handle, image.id, index(face))) };
  }

  /** Computes the face template that {@link FaceTemplate.verify} compares. */
  async extractTemplate(image: FaceImage, face: FaceRef): Promise<FaceTemplate> {
    this.ensureOpen();
    image.check();
    return FaceTemplate.fromBase64(
      await call(() => Native.extractTemplate(this.handle, image.id, index(face)))
    );
  }

  /** Face SDK Pro only: face attributes. Throws FaceError 'unsupported' in Face SDK. */
  async analyzeAttributes(image: FaceImage, face: FaceRef): Promise<FaceAttributes> {
    this.ensureOpen();
    image.check();
    return new FaceAttributes(
      await call(() => Native.analyzeAttributes(this.handle, image.id, index(face)))
    );
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    await call(() => Native.close(this.handle));
  }

  private ensureOpen() {
    if (this.closed) throw new FaceError('closed', 'This QsvFace was closed.');
  }
}

/** A detected face is used by its index in the detect() result. You may pass the index directly. */
export type FaceRef = Face | number;

function index(face: FaceRef): number {
  return typeof face === 'number' ? face : (face as any).__index ?? 0;
}

const TEMPLATE_SIZE = 512;
const MODEL_ID = 'qsv-recognize-512-v1';

/** A face template: compare two with {@link verify}. Store {@link base64} and load it with
 *  {@link fromBase64}. The format is the same on Android and iOS. */
export class FaceTemplate {
  private constructor(
    readonly base64: string,
    private readonly values: Float32Array
  ) {}

  /** Loads a serialized (base64) template. Throws FaceError 'invalidTemplate' if it is damaged
   *  or from another recognition model. */
  static fromBase64(base64: string): FaceTemplate {
    const bytes = Buffer.from(base64, 'base64');
    const invalid = () =>
      new FaceError(
        'invalidTemplate',
        'The template is damaged or was made by another recognition model.'
      );
    // "QSVT", version 1, model id, value count, values (little-endian).
    if (
      bytes.length < 14 ||
      bytes.readUInt32LE(0) !== 0x51535654 ||
      bytes.readUInt32LE(4) !== 1
    ) {
      throw invalid();
    }
    const idLen = bytes.readUInt16LE(8);
    const offset = 10 + idLen + 4;
    if (
      bytes.length !== offset + 4 * TEMPLATE_SIZE ||
      bytes.toString('utf8', 10, 10 + idLen) !== MODEL_ID ||
      bytes.readUInt32LE(10 + idLen) !== TEMPLATE_SIZE
    ) {
      throw invalid();
    }
    const values = new Float32Array(TEMPLATE_SIZE);
    for (let i = 0; i < TEMPLATE_SIZE; i++) {
      const v = bytes.readFloatLE(offset + 4 * i);
      if (!Number.isFinite(v)) throw invalid();
      values[i] = v;
    }
    return new FaceTemplate(base64, values);
  }

  /** Similarity of two templates, 0..1. Your app chooses the match threshold. */
  static verify(a: FaceTemplate, b: FaceTemplate): number {
    let dot = 0;
    for (let i = 0; i < TEMPLATE_SIZE; i++) dot += a.values[i]! * b.values[i]!;
    return 0.5 * Math.max(-1, Math.min(1, dot)) + 0.5;
  }
}


/** One face from the live camera (native QsvFaceCamera). Coordinates are in frame pixels
 *  ({@link QsvFaceEvent.frameWidth} x {@link QsvFaceEvent.frameHeight}). */
export interface LiveFace {
  left: number;
  top: number;
  right: number;
  bottom: number;
  sharpness: number;
  /** Present only when exactly one face is in frame. */
  liveness?: number;
  /** Base64 template, present only when exactly one face is in frame. */
  template?: string;
  /** A JPEG data: URI crop of the face (front camera: mirrored), present only for a single face. */
  crop?: string;
  /** Face SDK Pro only. */
  attributes?: FaceAttributes;
}

export interface QsvFaceEvent {
  faces: LiveFace[];
  frameWidth: number;
  frameHeight: number;
  /** True for the front camera (preview mirrored): flip x when drawing boxes. */
  mirrored: boolean;
}

type NativeFaceEvent = Omit<QsvFaceEvent, 'faces'> & {
  faces: (Omit<LiveFace, 'attributes'> & { attributes?: unknown })[];
};

interface NativeProps extends ViewProps {
  handle: number;
  lensFacing?: 'front' | 'back';
  active?: boolean;
  onFaces?: (event: { nativeEvent: NativeFaceEvent }) => void;
}

const NativeQsvFaceCamera = requireNativeComponent<NativeProps>('QsvFaceCamera');

export interface QsvFaceCameraProps extends ViewProps {
  /** The engine handle from a created QsvFace (see {@link QsvFace.nativeHandle}). */
  handle: number;
  lensFacing?: 'front' | 'back';
  active?: boolean;
  /** Called for every analyzed frame with the detected faces and scores. */
  onFaces?: (event: QsvFaceEvent) => void;
}

/** A native camera view that runs the Face SDK on each preview frame and reports faces in real
 *  time. The preview is rendered natively; draw boxes from {@link onFaces} and match templates
 *  with {@link FaceTemplate.verify}. Add the CAMERA permission and request it before mounting. */
export function QsvFaceCamera({ onFaces, ...props }: QsvFaceCameraProps) {
  return (
    <NativeQsvFaceCamera
      {...props}
      onFaces={onFaces ? ({ nativeEvent }) => onFaces({
        ...nativeEvent,
        faces: nativeEvent.faces.map(({ attributes, ...face }) => ({
          ...face,
          attributes: attributes == null ? undefined : new FaceAttributes(attributes),
        })),
      }) : undefined}
    />
  );
}
