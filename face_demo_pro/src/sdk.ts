import { QsvFace } from './faceSdk';
import { licenseFor } from './licenses';

let instance: Promise<QsvFace> | null = null;
export let isPro = false;

/** Reads which SDK edition this app links. Call once at startup. */
export async function initEdition(): Promise<void> {
  isPro = (await QsvFace.linkedEdition()) === 'pro';
}

/** The shared SDK, created on first use with this app's license. */
export function getSdk(): Promise<QsvFace> {
  if (!instance) {
    instance = (async () => QsvFace.create(licenseFor(await QsvFace.applicationId())))().catch(
      (e) => {
        instance = null;
        throw e;
      }
    );
  }
  return instance;
}
