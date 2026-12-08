import { launchImageLibrary, launchCamera } from 'react-native-image-picker';
import { PermissionsAndroid, Platform } from 'react-native';

/** Pick a photo. Returns {uri, mirror} or null. mirror=true for a front-camera shot. */
export async function pickPhoto(
  source: 'gallery' | 'camera'
): Promise<{ uri: string; mirror: boolean } | null> {
  const opts = { mediaType: 'photo' as const, includeBase64: false };
  if (source === 'camera') {
    // The app declares android.permission.CAMERA (for the live camera), so image-picker requires
    // it to be granted before launchCamera — otherwise it fails silently. Request it here.
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) return null;
    }
    const r = await launchCamera({ ...opts, cameraType: 'front', saveToPhotos: false });
    const uri = r.assets?.[0]?.uri;
    return uri ? { uri, mirror: false } : null;
  }
  const r = await launchImageLibrary(opts);
  const uri = r.assets?.[0]?.uri;
  return uri ? { uri, mirror: false } : null;
}
