<div align="center">

<img src="https://raw.githubusercontent.com/QazSmartVision-AI/FaceDemo-Android/3873f947be69381008c5ede9001c272928a2fc51/docs/qazsmartvision-logo.png" alt="QazSmartVision.ai" width="360">

# Face SDK — React Native samples

**Face detection, face sharpness, passive liveness and face recognition for React Native, on Android and iOS.**<br>
**Face SDK Pro** adds face attribute analysis. Everything runs on the device, with no network connection.

![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=white)
![Android 7.0+](https://img.shields.io/badge/Android-7.0%2B%20(API%2024)-3DDC84?logo=android&logoColor=white)
![iOS 16+](https://img.shields.io/badge/iOS-16%2B-000000?logo=apple&logoColor=white)
![On-device](https://img.shields.io/badge/runs-100%25%20on--device-success)

[SDK highlights](#sdk-highlights) · [Sample apps](#sample-apps) · [SDK editions](#sdk-editions) · [Build and run](#build-and-run) · [Using the SDK](#using-the-sdk-in-your-app) · [Licenses](#licenses)

</div>

## SDK highlights

- 🎯 **High accuracy.** Dedicated models for detection, landmarks, liveness and recognition.
  Passive liveness works from a single image, so users don't have to blink or turn their head,
  and it catches screen attacks, such as a face shown on an **iPhone screen**.
- ⚡ **Fast.** Models load once, in a few hundred milliseconds. After that, each call runs in
  real time on the phone.
- 📦 **Small footprint.** All of Face SDK's models together are less than **30 MB**. Face SDK Pro
  adds the face attribute models.
- 🔒 **Private and offline.** Images and face templates never leave the device. There's no
  server to run and no network connection to depend on.
- 🧩 **One TypeScript API for both platforms.** The `react-native-qsvface` and
  `react-native-qsvface-pro` modules wrap the native SDK (AAR on Android, XCFramework on iOS).
  Templates made on one platform match templates made on the other.

## Sample apps

This repository contains two React Native native modules, one per SDK edition, each with the
prebuilt SDK inside it, and four sample apps: Quickstart and Face Demo, each in a **Basic** and
a **Pro** version.

```text
FaceDemo-React-Native/
├── react-native-qsvface/       Face SDK module: the TS API, Android AAR, iOS XCFramework
├── react-native-qsvface-pro/   Face SDK Pro module: the same TS API, plus face attributes
├── quickstart/                 Quickstart (uses react-native-qsvface)
├── quickstart_pro/             Quickstart Pro (uses react-native-qsvface-pro)
├── face_demo/                  Face Demo (uses react-native-qsvface)
└── face_demo_pro/              Face Demo Pro (uses react-native-qsvface-pro)
```

Both modules have the same TypeScript API, so a Basic app and its Pro version share the same
code. Only `src/faceSdk.ts`, which re-exports the module, differs.

- **Quickstart:** walks through the SDK calls for 1:1 verification and 1:N identification.
  Every screen lists each call and its result. **Start here to learn the API.**
- **Face Demo:** a product-style app. Enroll faces from the camera or the gallery, identify from
  a photo or the live camera, and browse or delete enrolled faces.
  **Use it to try the SDK the way an end user would.**

The Face Demo live camera has two modes. **Stop on match** (the default) stops as soon as a
live, enrolled person is recognized and shows the camera face next to the enrolled photo, with
the match score, liveness and sharpness. **Real-time** keeps identifying every frame. Each frame
is identified on its own, so a person is recognized from the first frame that matches.

The Pro apps also show face attributes.

## SDK editions

| | Face SDK (Basic) | Face SDK Pro |
| --- | :---: | :---: |
| Face detection with bounding boxes | ✓ | ✓ |
| Face sharpness score (OFIQ, 0–100) | ✓ | ✓ |
| Passive liveness (anti-spoofing) score | ✓ | ✓ |
| Face templates and 1:1 verification | ✓ | ✓ |
| Face attributes: head pose, age, gender, mask, glasses, eye state, expression | — | ✓ |
| Native module | `react-native-qsvface` | `react-native-qsvface-pro` |

There is no separate call for 1:N identification. Compare a template with each stored template
using `FaceTemplate.verify`, then keep the highest scores. Both sample apps show how.

## Requirements

- Node 18+ and the React Native toolchain (0.88)
- Android: a device with Android 7.0 (API 24) or later, ARM (`arm64-v8a` or `armeabi-v7a`).
  Face Demo needs Android 8.0 (API 26) or later (the live camera library's minimum).
- iOS: Xcode 15 or later, CocoaPods, and an iPhone or iPad with iOS 16 or later

> [!NOTE]
> The SDK is built for ARM devices only, so the samples don't run in the Android emulator (x86)
> or the iOS Simulator. If you need those builds, [contact us](#licenses) and we can provide
> them.

## Build and run

Each app is a standalone React Native project that depends on one of the two modules. From an
app's folder:

```sh
cd face_demo                    # or quickstart, quickstart_pro, face_demo_pro
npm install
npm run android                 # Android device
```

For **iOS**, install the pods and run from Xcode or the CLI:

```sh
cd ios && pod install && cd ..
npm run ios                     # or open ios/*.xcworkspace in Xcode
```

In Xcode, set your **Development Team** and a **Bundle Identifier** of your own (such as
`ai.qazsmartvision.facedemo.acme`) under Signing & Capabilities; the iOS sample licenses cover
these identifiers with any suffix.

| App folder | Edition | Android application ID | iOS bundle identifier |
| --- | --- | --- | --- |
| `quickstart` | Face SDK | `ai.qazsmartvision.quickstart` | `ai.qazsmartvision.quickstart` |
| `quickstart_pro` | Face SDK Pro | `ai.qazsmartvision.quickstart.pro` | `ai.qazsmartvision.quickstart.pro` |
| `face_demo` | Face SDK | `ai.qazsmartvision.facedemo` | `ai.qazsmartvision.facedemo` |
| `face_demo_pro` | Face SDK Pro | `ai.qazsmartvision.facedemo.pro` | `ai.qazsmartvision.facedemo.pro` |

## Using the SDK in your app

### 1. Add the module

Add the module for your edition to `package.json` and install:

```json
"dependencies": {
  "react-native-qsvface-pro": "file:../react-native-qsvface-pro",
  "buffer": "^6.0.3"
}
```

Use `react-native-qsvface` for Face SDK, or `react-native-qsvface-pro` for Face SDK Pro.

**Android.** Add the module's bundled SDK Maven repo to your app's `android/build.gradle`, and
limit the build to ARM:

```gradle
allprojects {
  repositories {
    maven { url uri("${rootDir}/../node_modules/react-native-qsvface-pro/android/libs/maven") }
  }
}
// in android/app/build.gradle defaultConfig:
ndk { abiFilters "arm64-v8a", "armeabi-v7a" }
```

**iOS.** Set the deployment target to iOS 16, run `pod install`, and add this to your `Podfile`
`post_install` so every pod targets iOS 16:

```ruby
installer.pods_project.targets.each do |t|
  t.build_configurations.each { |c| c.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '16.0' }
end
```

### 2. Call the SDK

Create one `QsvFace` and reuse it. Creating it checks the license and loads the models (a few
hundred milliseconds). Every call runs on a background thread.

```ts
import { QsvFace, FaceImage, FaceTemplate } from 'react-native-qsvface-pro';

const qsv = await QsvFace.create(license);          // throws FaceError

const image = await FaceImage.fromFile(path);        // applies EXIF orientation
const faces = await qsv.detect(image);               // largest face first
const face = faces[0];
const sharpness = face.sharpness;                    // 0..100, higher is sharper

const { score } = await qsv.checkLiveness(image, face);
const live = score >= 0.5;                            // your threshold

const template = await qsv.extractTemplate(image, face);
const match = FaceTemplate.verify(template, enrolled);
const samePerson = match >= 0.80;                     // your threshold

// Face SDK Pro only
const a = await qsv.analyzeAttributes(image, face);
const age = Math.round(a.ageYears);

await image.dispose();                               // images live on the native side
```

- **Images.** `FaceImage.fromFile` / `fromBase64` decode a photo and apply its orientation.
  Call `dispose()` when done. `cropBase64` / `cropUri` return a square face crop.
- **Scores.** The SDK returns scores; your app chooses the thresholds. The samples use 0.5 for
  liveness and 0.80 for a match.
- **Sharpness.** `face.sharpness` is 0 to 100, higher is sharper. It measures blur only.
- **Storing templates.** Save `template.base64` and load it with `FaceTemplate.fromBase64`. Face
  Demo stores enrolled faces this way. The format is the same as the native Android and iOS SDKs.
- **Edition at runtime.** `await QsvFace.linkedEdition()` returns `'basic'` or `'pro'`.

## Licenses

The SDK needs a license to run. Pass it to `QsvFace.create` as a string that starts with
`QSVL1.`. Each license covers one SDK edition, one platform, and your app's application ID
(Android) or bundle identifier (iOS). The sample apps include development licenses.

> [!IMPORTANT]
> **To get a license for your app, contact us.** Include your app's application ID or bundle
> identifier, the platforms, and the edition you need.
>
> - Email: [info@qazsmartvision.com](mailto:info@qazsmartvision.com)
> - WhatsApp: [+1 (840) 213-0884](https://wa.me/18402130884)

The license is checked on the device, without a network call. If it fails, `QsvFace.create`
throws a `FaceError` whose `code` is one of `licenseInvalid`, `licenseAppMismatch` or
`licenseExpired`.

### Licenses in the samples

Each app reads its license from `src/licenses.ts`, by platform and by its application ID or
bundle identifier. The included development licenses expire on December 31, 2027. To use your own
license, replace it there.

## Live camera

Both Face Demo apps use [react-native-vision-camera](https://github.com/mrousavy/react-native-vision-camera).
The live screen captures a frame on a short loop and runs it through the same SDK pipeline
(detect → liveness → template → store search), identifying each frame on its own.

A VisionCamera **frame processor** (a worklet handing raw frames to the SDK natively) would be
faster, but it requires `react-native-worklets-core`, which isn't compatible with this React
Native version here — its native library fails to load at runtime (a C++ ABI mismatch), and
VisionCamera 4.6 pins the 1.x line. When a worklets-core / VisionCamera combination that supports
this RN version is available, the live screen can move to a frame processor. The native
scaffolding for that (a shared engine registry in each module, `QsvfaceEngine` on Android and
`QsvfaceEngineStore` on iOS, plus a ready `processFrame` entry) is already in place.

The module itself is camera-agnostic, so Quickstart doesn't pull in the camera.
