import { getSdk, Thresholds, isPro } from './sdk';
import { FaceImage, Face, FaceTemplate } from './faceSdk';

/** The Face SDK steps for one photo, in order: detect, checkLiveness, extractTemplate and (Pro)
 *  analyzeAttributes. Each call is recorded in [log] so the screen can show it. */
export interface PhotoAnalysis {
  faces: Face[];
  liveness: number | null;
  template: FaceTemplate | null;
  log: string;
  isLive: boolean;
}

export async function analyzePhoto(path: string): Promise<PhotoAnalysis> {
  const qsv = await getSdk();
  const image = await FaceImage.fromFile(stripFile(path), Thresholds.maxImageEdge);
  try {
    const lines: string[] = [];
    const faces = await qsv.detect(image);
    lines.push(`detect(photo) → ${faces.length === 1 ? '1 face' : `${faces.length} faces`}`);
    if (faces.length !== 1) {
      lines.push('→ needs exactly one face; skipped liveness and template');
      return { faces, liveness: null, template: null, log: lines.join('\n'), isLive: false };
    }
    const face = faces[0]!;
    lines.push(`face.sharpness → ${face.sharpness.toFixed(0)} (0–100)`);
    const liveness = (await qsv.checkLiveness(image, face)).score;
    lines.push(`checkLiveness(photo, face) → score ${liveness.toFixed(2)}`);
    const template = await qsv.extractTemplate(image, face);
    lines.push('extractTemplate(photo, face) → template');
    if (isPro) {
      const a = await qsv.analyzeAttributes(image, face);
      const s = (v: number) => `${v >= 0 ? '+' : ''}${Math.round(v)}°`;
      const name = (x: string) => x[0]!.toUpperCase() + x.slice(1);
      lines.push(
        `analyzeAttributes(photo, face) → yaw ${s(a.yaw)}, pitch ${s(a.pitch)}, roll ${s(a.roll)}\n` +
          `Estimated age ${Math.round(a.ageYears)} · ${name(a.gender)}\n` +
          `${a.hasMask ? 'Mask' : 'No mask'} · ${a.hasGlasses ? 'Glasses' : 'No eyewear'}\n` +
          `Expression: ${name(a.emotion)}`
      );
    }
    const isLive = liveness >= Thresholds.liveness;
    lines.push(
      isLive
        ? `Liveness: LIVE (${liveness.toFixed(2)} ≥ ${Thresholds.liveness})`
        : `Liveness: SPOOF (${liveness.toFixed(2)} < ${Thresholds.liveness})`
    );
    return { faces, liveness, template, log: lines.join('\n'), isLive };
  } finally {
    await image.dispose();
  }
}

function stripFile(path: string): string {
  return path.startsWith('file://') ? path.slice(7) : path;
}
