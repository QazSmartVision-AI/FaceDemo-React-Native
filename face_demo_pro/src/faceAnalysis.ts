import { getSdk, isPro } from './sdk';
import { Config } from './config';
import { FaceImage, FaceAttributes, FaceTemplate, Face } from './faceSdk';

export type AnalysisStatus = 'ok' | 'noFace' | 'multipleFaces';

/** Detection, liveness, template and (Pro) attributes for one photo. */
export interface FaceAnalysis {
  status: AnalysisStatus;
  faceCount: number;
  faceCropUri?: string; // data: URI of the square face crop
  liveness?: number;
  sharpness?: number;
  template?: FaceTemplate;
  templateBase64?: string;
  attributes?: FaceAttributes;
  isLive: boolean;
  // The detected face box and the analyzed image size, for drawing an overlay on the preview.
  box?: { left: number; top: number; right: number; bottom: number };
  imageWidth?: number;
  imageHeight?: number;
}

/** A square around the face with margin, kept inside the image. */
export function square(face: Face, w: number, h: number) {
  let side = Math.max(face.right - face.left, face.bottom - face.top) * 1.6;
  side = Math.min(side, w, h);
  const cx = (face.left + face.right) / 2;
  const cy = (face.top + face.bottom) / 2;
  const left = Math.min(Math.max(cx - side / 2, 0), w - side);
  const top = Math.min(Math.max(cy - side / 2, 0), h - side);
  return { left, top, right: left + side, bottom: top + side };
}

export async function analyze(path: string, mirror = false): Promise<FaceAnalysis> {
  const qsv = await getSdk();
  const file = path.startsWith('file://') ? path.slice(7) : path;
  const image = await FaceImage.fromFile(file, Config.maxImageEdge);
  try {
    const faces = await qsv.detect(image);
    if (faces.length === 0) return { status: 'noFace', faceCount: 0, isLive: false };
    if (faces.length > 1) return { status: 'multipleFaces', faceCount: faces.length, isLive: false };
    const face = faces[0]!;
    const liveness = (await qsv.checkLiveness(image, face)).score;
    const template = await qsv.extractTemplate(image, face);
    const attributes = isPro ? await qsv.analyzeAttributes(image, face) : undefined;
    const cropUri = await image.cropUri(square(face, image.width, image.height), { mirror });
    return {
      status: 'ok',
      faceCount: 1,
      faceCropUri: cropUri,
      liveness,
      sharpness: face.sharpness,
      template,
      templateBase64: template.base64,
      attributes,
      isLive: liveness >= Config.livenessThreshold,
      box: { left: face.left, top: face.top, right: face.right, bottom: face.bottom },
      imageWidth: image.width,
      imageHeight: image.height,
    };
  } finally {
    await image.dispose();
  }
}
