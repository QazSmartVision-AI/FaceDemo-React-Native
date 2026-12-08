import { QsvFace, FaceSdkEdition } from './faceSdk';
import { licenseFor } from './licenses';

// One QsvFace shared by the whole app. Creating it checks the license and loads the models
// (a few hundred milliseconds), so create it once and reuse it.
export const Thresholds = {
  liveness: 0.5, // live when LivenessResult.score >= this
  match: 0.8, // same person when FaceTemplate.verify >= this
  maxImageEdge: 1600,
};

let instance: Promise<QsvFace> | null = null;
export let isPro = false;

/** Reads which SDK edition this app links. Call once at startup. */
export async function initEdition(): Promise<void> {
  isPro = (await QsvFace.linkedEdition()) === ('pro' as FaceSdkEdition);
}

/** Loads the models on first use, with this app's license. */
export function getSdk(): Promise<QsvFace> {
  if (!instance) {
    instance = (async () => QsvFace.create(licenseFor(await QsvFace.applicationId())))().catch(
      (e) => {
        instance = null; // try again next time
        throw e;
      }
    );
  }
  return instance;
}
